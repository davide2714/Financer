import { GoogleGenAI, Type } from "@google/genai";
import { Category, Transaction } from "../types";

// Helper to get safe API key or throw
const getApiKey = (): string => {
  // 1. Try Vite standard (VITE_API_KEY) - Most common for Vercel/Vite deployments
  // @ts-ignore
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_KEY) {
    // @ts-ignore
    return import.meta.env.VITE_API_KEY;
  }
  
  // 2. Try Create React App standard (REACT_APP_API_KEY)
  if (typeof process !== 'undefined' && process.env && process.env.REACT_APP_API_KEY) {
    return process.env.REACT_APP_API_KEY;
  }

  // 3. Fallback to plain API_KEY (Node.js or custom config - rarely works in browser)
  if (typeof process !== 'undefined' && process.env && process.env.API_KEY) {
    return process.env.API_KEY;
  }

  console.warn("No API Key found. Please set VITE_API_KEY in your environment variables on Vercel.");
  return "";
};

// --- USAGE TRACKING SYSTEM ---
const TRACKING_KEY = 'financer_api_usage';

// Estimated costs per operation type (USD/EUR agnostic)
// Based on approximate Gemini pricing per 1k characters/images
const COST_TABLE = {
  TRANSACTION: 0.0001, // Flash Lite/Flash is very cheap
  RECEIPT: 0.0025,     // Vision input + Pro model
  CHAT: 0.0015,        // Pro model context
  INSIGHTS: 0.0050     // Long context analysis
};

const trackApiCost = (cost: number) => {
  try {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    const saved = localStorage.getItem(TRACKING_KEY);
    let data = saved ? JSON.parse(saved) : { month: currentMonth, cost: 0, count: 0 };

    // Reset if month changed
    if (data.month !== currentMonth) {
      data = { month: currentMonth, cost: 0, count: 0 };
    }

    data.cost += cost;
    data.count += 1;
    
    localStorage.setItem(TRACKING_KEY, JSON.stringify(data));
  } catch (e) {
    console.error("Failed to track API usage", e);
  }
};

interface AIAnalysisResult {
  merchantName: string;
  categoryId: string;
  isIncome?: boolean;
}

// 1. Intelligent Parsing & Categorization
export const analyzeTransaction = async (
  rawDescription: string,
  amount: number,
  categories: Category[]
): Promise<AIAnalysisResult | null> => {
  const apiKey = getApiKey();
  if (!apiKey) return null;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const categoryList = categories.map((c) => c.name).join(", ");
    
    const prompt = `
      Analyze this bank transaction.
      Raw Description: "${rawDescription}"
      Amount: ${amount}
      
      Tasks:
      1. Extract a clean, short Merchant/Service Name (remove "POS", "VISA", dates, city names, random digits).
      2. Categorize into one of: [${categoryList}].
      3. Determine if this is likely INCOME (Salary, Refund, Deposit) or EXPENSE (Purchase, Bill).

      Output JSON:
      {
        "merchant": "Clean Name",
        "category": "Category Name",
        "type": "INCOME" or "EXPENSE"
      }
    `;

    const response = await ai.models.generateContent({
      model: "gemini-flash-lite-latest",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        thinkingConfig: { thinkingBudget: 0 },
        temperature: 0.1,
      },
    });
    
    // Track Cost
    trackApiCost(COST_TABLE.TRANSACTION);

    const text = response.text?.trim();
    if (!text) return null;

    const result = JSON.parse(text);
    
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
    return null;
  }
};

export const suggestCategory = async (raw: string, cats: Category[]) => {
    const res = await analyzeTransaction(raw, 0, cats);
    return res;
};

// 2. Receipt Analysis using gemini-3-pro-preview (Multimodal)
export const analyzeReceiptImage = async (base64Image: string): Promise<Partial<Transaction> | null> => {
  const apiKey = getApiKey();
  if (!apiKey) return null;

  try {
    const ai = new GoogleGenAI({ apiKey });
    
    const response = await ai.models.generateContent({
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
    
    // Track Cost
    trackApiCost(COST_TABLE.RECEIPT);

    const jsonText = response.text;
    if (jsonText) {
      return JSON.parse(jsonText);
    }
    return null;

  } catch (error) {
    console.error("Error analyzing receipt:", error);
    return null;
  }
};

// 3. Chat Assistant using gemini-3-pro-preview
export const chatWithData = async (
  query: string,
  transactions: Transaction[],
  categories: Category[]
): Promise<string> => {
  const apiKey = getApiKey();
  if (!apiKey) return "Error: API Key missing.";

  try {
    const ai = new GoogleGenAI({ apiKey });
    
    const recentTxns = transactions.slice(0, 50).map(t => 
      `${t.date}: ${t.merchant} - $${t.amount} (${categories.find(c => c.id === t.categoryId)?.name || 'Unknown'})`
    ).join("\n");

    const systemPrompt = `
      You are Financer, a helpful personal finance AI assistant.
      You have access to the user's recent transactions (last 50).
      Answer questions about spending habits, trends, or specific transactions.
      Be concise, helpful, and friendly.
      Current Date: ${new Date().toISOString().split('T')[0]}
      
      Transactions Data:
      ${recentTxns}
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: [
        { role: 'user', parts: [{ text: query }] }
      ],
      config: {
        systemInstruction: systemPrompt,
      },
    });

    // Track Cost
    trackApiCost(COST_TABLE.CHAT);

    return response.text || "I couldn't generate a response.";

  } catch (error) {
    console.error("Error in chat:", error);
    return "Sorry, I encountered an error analyzing your data.";
  }
};

// 4. Strategic Spending Insights
export const generateSpendingInsights = async (
  transactions: Transaction[],
  categories: Category[],
  startDate: string,
  endDate: string
): Promise<string> => {
  const apiKey = getApiKey();
  if (!apiKey) return "Error: API Key missing.";

  try {
    const ai = new GoogleGenAI({ apiKey });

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
      
      Transactions Format: Date | Merchant | Amount | Category
      
      Data:
      ${txnList}

      YOUR TASK:
      1. Identify patterns of behavior (e.g., "Eating out every day", "Too many subscriptions", "Expensive impulse buys").
      2. Point out specific merchants or categories where money is being leaked.
      3. Provide 3 concrete, actionable tips to reduce spending in the next period.
      4. Suggest a realistic "Challenge" for the user (e.g., "No coffee shop visits for 5 days").

      Format the output in clear Markdown with headers, bullet points, and bold text for emphasis.
      Keep the tone professional yet motivating.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: prompt,
      config: {
        temperature: 0.3, 
      },
    });

    // Track Cost
    trackApiCost(COST_TABLE.INSIGHTS);

    return response.text || "Could not generate insights.";

  } catch (error) {
    console.error("Error generating insights:", error);
    return "Error generating insights. Please try again later.";
  }
};
