import React, { useState, useRef, useEffect } from 'react';
import { Send, Image as ImageIcon, Loader2, Bot, User, Sparkles, Trash2, AlertTriangle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Message, Transaction, Category } from '../types';
import { chatWithData, analyzeReceiptImage } from '../services/geminiService';

interface CopilotAIProps {
  transactions: Transaction[];
  categories: Category[];
  onAddTransaction: (t: Transaction) => void;
  // Lifted State Props
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  isProcessing: boolean;
  setIsProcessing: (loading: boolean) => void;
  onClearChat: () => void;
}

const CopilotAI: React.FC<CopilotAIProps> = ({ 
  transactions, 
  categories, 
  onAddTransaction,
  messages,
  setMessages,
  isProcessing,
  setIsProcessing,
  onClearChat
}) => {
  const [input, setInput] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isProcessing]);

  const handleSend = async () => {
    if (!input.trim() || isProcessing) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsProcessing(true);

    // AI Processing
    try {
      const responseText = await chatWithData(input, transactions, categories);

      const botMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        content: responseText,
        timestamp: Date.now()
      };

      setMessages(prev => [...prev, botMsg]);
    } catch (error: any) {
      console.error(error);
      const errorMsg: Message = {
        id: Date.now().toString(),
        role: 'model',
        content: `Error: ${error.message || "Unknown error occurred"}.`,
        timestamp: Date.now()
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    
    // Add a system message
    setMessages(prev => [...prev, {
      id: Date.now().toString(),
      role: 'model',
      content: "Scanning receipt... please wait.",
      timestamp: Date.now()
    }]);

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = (reader.result as string).replace('data:', '').replace(/^.+,/, '');
      
      const result = await analyzeReceiptImage(base64String);
      
      if (result && result.merchant && result.amount) {
        // Attempt to auto-categorize
        const categoryId = categories[0].id; // Default fallback
        
        const newTxn: Transaction = {
          id: Date.now().toString(),
          merchant: result.merchant,
          amount: result.amount,
          date: result.date || new Date().toISOString().split('T')[0],
          categoryId: categoryId,
          isRecurring: false,
          notes: "Added via Receipt Scan"
        };
        
        onAddTransaction(newTxn);

        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          role: 'model',
          content: `✅ Successfully scanned receipt from **${result.merchant}** for **€${result.amount}**. Added to transactions.`,
          timestamp: Date.now()
        }]);
      } else {
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          role: 'model',
          content: "Sorry, I couldn't read the receipt clearly. Please try again.",
          timestamp: Date.now()
        }]);
      }
      setIsScanning(false);
    };
    reader.readAsDataURL(file);
    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Styles for Markdown components
  const MarkdownComponents = {
    strong: ({children}: any) => <strong className="font-bold text-white shadow-sm">{children}</strong>,
    h1: ({children}: any) => <h1 className="text-lg font-bold text-white mt-2 mb-1">{children}</h1>,
    h2: ({children}: any) => <h2 className="text-base font-bold text-white mt-2 mb-1">{children}</h2>,
    h3: ({children}: any) => <h3 className="text-sm font-bold text-white mt-1 mb-1">{children}</h3>,
    ul: ({children}: any) => <ul className="list-disc pl-4 space-y-1 mb-2 mt-1">{children}</ul>,
    ol: ({children}: any) => <ol className="list-decimal pl-4 space-y-1 mb-2 mt-1">{children}</ol>,
    li: ({children}: any) => <li className="pl-1">{children}</li>,
    p: ({children}: any) => <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>,
    code: ({children}: any) => <code className="bg-black/30 px-1 py-0.5 rounded text-xs font-mono">{children}</code>
  };

  return (
    <div className="flex flex-col h-full bg-background p-6">
      <div className="flex-1 max-w-4xl mx-auto w-full flex flex-col bg-surface border border-white/5 rounded-2xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-4 border-b border-white/5 bg-white/5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
              <Sparkles className="text-white" size={20} />
            </div>
            <div>
              <h2 className="font-bold text-white">Financer AI</h2>
              <p className="text-xs text-muted">Powered by Gemini Flash</p>
            </div>
          </div>
          <button 
            onClick={onClearChat}
            className="p-2 text-muted hover:text-danger hover:bg-white/10 rounded-lg transition-colors flex items-center gap-2"
            title="Clear Chat History"
          >
            <Trash2 size={18} />
            <span className="text-xs font-medium hidden sm:inline">Clear Chat</span>
          </button>
        </div>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {messages.map((msg) => {
            const isError = msg.content.startsWith('Error:');
            return (
              <div
                key={msg.id}
                className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    msg.role === 'user' 
                        ? 'bg-secondary text-white' 
                        : (isError ? 'bg-danger text-white' : 'bg-primary text-background')
                  }`}
                >
                  {msg.role === 'user' ? <User size={16} /> : (isError ? <AlertTriangle size={16}/> : <Bot size={16} />)}
                </div>
                <div
                  className={`max-w-[80%] rounded-2xl p-4 ${
                    msg.role === 'user'
                      ? 'bg-secondary/10 text-white rounded-tr-none'
                      : (isError ? 'bg-danger/10 border border-danger/20 text-danger-50 rounded-tl-none' : 'bg-white/5 text-muted rounded-tl-none')
                  }`}
                >
                  <div className="text-sm">
                      {msg.role === 'user' ? (
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                      ) : (
                          isError ? (
                              <p className="whitespace-pre-wrap leading-relaxed font-mono text-xs">{msg.content}</p>
                          ) : (
                              <ReactMarkdown components={MarkdownComponents}>
                                  {msg.content}
                              </ReactMarkdown>
                          )
                      )}
                  </div>
                </div>
              </div>
            );
          })}
          {isProcessing && (
            <div className="flex gap-4">
              <div className="w-8 h-8 rounded-full bg-primary text-background flex items-center justify-center shrink-0">
                <Bot size={16} />
              </div>
              <div className="bg-white/5 p-4 rounded-2xl rounded-tl-none flex items-center gap-2">
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 border-t border-white/5 bg-background/50 backdrop-blur-sm">
          <div className="relative flex items-center gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isScanning || isProcessing}
              className="p-3 text-muted hover:text-white hover:bg-white/10 rounded-xl transition-colors disabled:opacity-50"
              title="Scan Receipt"
            >
              {isScanning ? <Loader2 className="animate-spin" size={20} /> : <ImageIcon size={20} />}
            </button>
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept="image/*"
              onChange={handleFileUpload}
            />
            
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your finances..."
              className="flex-1 bg-surface border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-primary/50 transition-colors"
              disabled={isProcessing}
            />
            
            <button
              onClick={handleSend}
              disabled={!input.trim() || isProcessing}
              className="p-3 bg-primary text-background rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send size={20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CopilotAI;