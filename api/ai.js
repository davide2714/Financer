
export const config = {
  runtime: 'edge',
};

export default async function handler(req) {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  try {
    // 1. Load API Key
    const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY || process.env.VITE_API_KEY;

    if (!apiKey) {
      return new Response(JSON.stringify({ 
        error: 'Configuration Error: No API Key found. Set API_KEY in Vercel Environment Variables.' 
      }), { status: 500 });
    }

    // 2. Parse Request
    const { model, contents, config } = await req.json();

    // 3. Normalize 'contents' for REST API
    // SDK accepts strings/objects, REST strictly wants { parts: [...] } structure
    let formattedContents = contents;
    
    if (typeof contents === 'string') {
        formattedContents = [{ role: 'user', parts: [{ text: contents }] }];
    } else if (Array.isArray(contents)) {
        formattedContents = contents.map(c => {
             if (typeof c === 'string') return { role: 'user', parts: [{ text: c }] };
             // If missing 'parts' but has 'text', wrap it
             if (!c.parts && c.text) return { role: 'user', parts: [{ text: c.text }] };
             return c;
        });
    } else if (typeof contents === 'object' && !contents.parts) {
        // Fallback for simple objects
        formattedContents = [{ role: 'user', parts: [{ text: JSON.stringify(contents) }] }];
    } else if (typeof contents === 'object' && contents.parts) {
        // Single Content object -> wrap in array
        formattedContents = [contents];
    }

    // 4. Normalize 'config' -> generationConfig & systemInstruction
    const generationConfig = { ...config };
    let systemInstruction = undefined;
    
    // Extract systemInstruction to top-level for REST
    if (generationConfig.systemInstruction) {
        systemInstruction = {
            parts: [{ text: generationConfig.systemInstruction }]
        };
        delete generationConfig.systemInstruction;
    }

    // 5. Raw Fetch to Google API
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: formattedContents,
        generationConfig,
        ...(systemInstruction && { systemInstruction })
      })
    });

    const data = await response.json();

    // 6. Handle Google API Errors
    if (!response.ok) {
        // Extract readable error from Google response
        const googleError = data.error?.message || `Google API Error: ${response.status}`;
        throw new Error(googleError);
    }

    // 7. Success
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error("AI Proxy Error:", error);
    return new Response(JSON.stringify({ 
      error: error.message || 'Unknown Server Error'
    }), { status: 500 });
  }
}
