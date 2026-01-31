
import { GoogleGenAI } from "@google/genai";

export const config = {
  runtime: 'edge', // Usa Edge Runtime per performance migliori e minore latenza
};

export default async function handler(req) {
  // 1. Security & Method Check
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  try {
    // 2. Load API Key securely from Server Environment
    const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_API_KEY;

    if (!apiKey) {
      return new Response(JSON.stringify({ 
        error: 'Configuration Error: No API Key found on server. Please set GEMINI_API_KEY in Vercel.' 
      }), { status: 500 });
    }

    // 3. Parse Request
    const { model, contents, config } = await req.json();

    // 4. Initialize Gemini Server-Side
    const ai = new GoogleGenAI({ apiKey });
    
    // 5. Generate Content
    // We use generateContent for all requests (Text, Chat, Vision)
    const response = await ai.models.generateContent({
      model: model || 'gemini-flash-lite-latest',
      contents,
      config
    });

    // 6. Return Data
    return new Response(JSON.stringify(response), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error("Serverless Function Error:", error);
    return new Response(JSON.stringify({ 
      error: 'AI Processing Failed', 
      details: error.message 
    }), { status: 500 });
  }
}
