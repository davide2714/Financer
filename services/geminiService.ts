import { GoogleGenAI, Type } from "@google/genai";
import { Category, Transaction } from "../types";

// --- SECURITY CONFIGURATION ---
const getClientSideKey = (): string | undefined => {
  // @ts-ignore
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_KEY) {
    // @ts-ignore
    return import.meta.env.VITE_API_KEY;
  }
  return undefined;
};

// --- USAGE TRACKING SYSTEM ---
const TRACKING_KEY = 'financer_api_usage';

const COST_TABLE = {
  TRANSACTION: 0.0001,
  RECEIPT: 0.0025,
  CHAT: 0.0015,
  INSIGHTS: 0.0050
};

const trackApiCost = (cost: number) => {
  try {
    const now = new Date();
    // Use ISO string YYYY-MM-DD for accurate daily comparison
    const todayStr = now.toISOString().split('T')[0];
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    const saved = localStorage.getItem(TRACKING_KEY);
    // Initialize with support for daily stats
    let data = saved ? JSON.parse(saved) : { 
        month: currentMonth, 
        cost: 0, 
        count: 0, 
        dailyCount: 0, 
        lastDate: todayStr 
    };

    // Month Reset Logic
    if (data.month !== currentMonth) {
      data.month = currentMonth;
      data.cost = 0;
      data.count = 0;
    }

    // Daily Reset Logic
    if (data.lastDate !== todayStr) {
        data.dailyCount = 0;
        data.lastDate = todayStr;
    }

    data.cost += cost;
    data.count += 1;
    data.dailyCount = (data.dailyCount || 0) + 1; // Increment daily
    
    localStorage.setItem(TRACKING_KEY, JSON.stringify(data));
  } catch (e) {
    console.error("Failed to track API usage", e);
  }
};

/**
 * Helper to clean JSON strings from Markdown code blocks
 * IMPROVED: Extracts content from ```json block if present
 */
const cleanJsonString = (str: string): string => {
  if (!str) return "{}";
  
  // Try to find a JSON code block first
  const jsonBlock = str.match(/```json\s*([\s\S]*?)\s*```/i);
  if (jsonBlock) return jsonBlock[1].trim();

  // Try generic code block
  const codeBlock = str.match(/```\s*([\s\S]*?)\s*```/i);
  if (codeBlock) return codeBlock[1].trim();

  // Fallback: remove markers if no block structure
  return str.replace(/```json\n?|```\n?/g, "").replace(/```/g, "").trim();
};

/**
 * CORE SECURE GENERATOR
 * Handles the logic of choosing between Client-Side SDK (Dev) and Server-Side Proxy (Prod)
 */
async function secureGenerateContent(params: {
  model: string;
  contents: any;
  config?: any;
}) {
  const clientKey = getClientSideKey();

  // STRATEGY A: Client-Side (Faster for Local Dev, requires VITE_API_KEY)
  if (clientKey) {
    console.debug("🔒 Using Client-Side Key (Dev Mode)");
    const ai = new GoogleGenAI({ apiKey: clientKey });
    const response = await ai.models.generateContent({
      model: params.model,
      contents: params.contents,
      config: params.config
    });
    return response;
  }

  // STRATEGY B: Server-Side Proxy (Secure for Production, no key exposed)
  console.debug("🛡️ Using Secure Server Proxy");
  
  const response = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });

  // Check for HTML response (common when running locally without proxy/API route)
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("text/html")) {
    throw new Error("Local Proxy Error: The app tried to call '/api/ai' but received HTML. If running locally, please add 'VITE_API_KEY' to your .env file.");
  }

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(err.error || `Server Proxy Error: ${response.status} - Check Vercel Logs`);
  }

  // The server returns the full SDK response object (or compatible JSON)
  return await response.json();
}

// 1. Intelligent Parsing & Categorization
export const analyzeTransaction = async (
  rawDescription: string,
  amount: number,
  categories: Category[]
): Promise<{ merchantName: string; categoryId: string; isIncome?: boolean } | null> => {
  try {
    const categoryList = categories.map((c) => c.name).join(", ");
    
    const prompt = `
      Analyze this bank transaction.
      Raw Description: "${rawDescription}"
      Amount: ${amount}
      
      Tasks:
      1. Extract a clean, short Merchant/Service Name.
      2. Categorize into one of: [${categoryList}].
      3. Determine type: INCOME or EXPENSE.

      Output strictly valid JSON:
      {
        "merchant": "Clean Name",
        "category": "Category Name",
        "type": "INCOME" or "EXPENSE"
      }
    `;

    // Note: Using 'gemini-1.5-flash' as fallback if 'flash-lite' alias is not supported by REST API
    const response = await secureGenerateContent({
      model: "gemini-flash-lite-latest",
      contents: prompt,
      config: {
        temperature: 0.1,
      },
    });
    
    trackApiCost(COST_TABLE.TRANSACTION);

    // FIX: Handle both SDK object (getter) and serialized JSON object (plain prop)
    const text = response.text || response?.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!text) return null;

    // FIX: Clean markdown before parsing
    const cleanText = cleanJsonString(text);
    const result = JSON.parse(cleanText);
    
    let matchedCategory = categories.find(
      c => c.name.toLowerCase() === result.category.toLowerCase()
    );

    const isIncomePrediction = result.type === 'INCOME';
    
    if (isIncomePrediction && (!matchedCategory || matchedCategory.name !== 'Income')) {
       const incomeCat = categories.find(c => c.name === 'Income') || categories.find(c => c.id === '8');
       if (incomeCat) matchedCategory = incomeCat;
    }

    return {
      categoryId: matchedCategory ? matchedCategory.id : (categories[0]?.id || ""),
      merchantName: result.merchant || rawDescription,
      isIncome: isIncomePrediction
    };

  } catch (error) {
    console.error("Error analyzing transaction:", error);
    // Return null so local fallback can take over
    return null;
  }
};

// 2. Receipt Analysis
export const analyzeReceiptImage = async (base64Image: string): Promise<Partial<Transaction> | null> => {
  try {
    const response = await secureGenerateContent({
      model: "gemini-3-pro-preview",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: base64Image,
            },
          },
          {
            text: "Analyze this receipt. Extract the merchant name, total amount, and date. Return JSON.",
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            merchant: { type: Type.STRING },
            amount: { type: Type.NUMBER },
            date: { type: Type.STRING, description: "ISO 8601 format YYYY-MM-DD" },
          },
        },
      },
    });
    
    trackApiCost(COST_TABLE.RECEIPT);

    const jsonText = response.text || response?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (jsonText) {
      const cleanText = cleanJsonString(jsonText);
      return JSON.parse(cleanText);
    }
    return null;

  } catch (error) {
    console.error("Error analyzing receipt:", error);
    return null;
  }
};

// 3. Chat Assistant
export const chatWithData = async (
  query: string,
  transactions: Transaction[],
  categories: Category[]
): Promise<string> => {
  try {
    const recentTxns = transactions.slice(0, 50).map(t => 
      `${t.date}: ${t.merchant} - $${t.amount} (${categories.find(c => c.id === t.categoryId)?.name || 'Unknown'})`
    ).join("\n");

    const systemPrompt = `
      You are Financer, a helpful personal finance AI assistant.
      Current Date: ${new Date().toISOString().split('T')[0]}
      
      Transactions Data:
      ${recentTxns}
    `;

    const response = await secureGenerateContent({
      model: "gemini-3-pro-preview",
      contents: [
        { role: 'user', parts: [{ text: query }] }
      ],
      config: {
        systemInstruction: systemPrompt,
      },
    });

    trackApiCost(COST_TABLE.CHAT);

    return (response.text || response?.candidates?.[0]?.content?.parts?.[0]?.text) || "I couldn't generate a response.";

  } catch (error: any) {
    console.error("Error in chat:", error);
    // Propagate the specific error message to the chat UI
    return `Error: ${error.message || "Unknown error occurred"}. Please check your API Key on Vercel.`;
  }
};

// 4. Strategic Spending Insights
export const generateSpendingInsights = async (
  transactions: Transaction[],
  categories: Category[],
  startDate: string,
  endDate: string
): Promise<string> => {
  try {
    const relevantTxns = transactions.filter(t => t.date >= startDate && t.date <= endDate);
    if (relevantTxns.length === 0) return "No transactions found in this period.";

    const txnList = relevantTxns.map(t => {
      const catName = categories.find(c => c.id === t.categoryId)?.name || 'Unknown';
      if (catName === 'Income') return null;
      return `${t.date} | ${t.merchant} | $${t.amount} | ${catName}`;
    }).filter(t => t !== null).join("\n");

    const prompt = `
      Act as a strict but helpful financial coach. 
      Analyze the following expense transactions from ${startDate} to ${endDate}.
      Data: ${txnList}
      
      Provide actionable tips and identify leaks. Markdown format.
    `;

    const response = await secureGenerateContent({
      model: "gemini-3-pro-preview",
      contents: prompt,
      config: { temperature: 0.3 },
    });

    trackApiCost(COST_TABLE.INSIGHTS);

    return (response.text || response?.candidates?.[0]?.content?.parts?.[0]?.text) || "Could not generate insights.";

  } catch (error: any) {
    console.error("Error generating insights:", error);
    // Return the actual error so the UI can show it (e.g., "500: API Key Missing")
    return `Error: ${error.message || "Failed to connect to AI Service"}`;
  }
};