import { GoogleGenAI, Type, Modality } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface Expense {
  id: string;
  userId: string;
  accountId: string;
  amount: number;
  amountUSD?: number; // Base currency for consistent conversion
  category: string;
  name: string;
  date: string;
  spaceId: string;
  billingCycle?: 'monthly' | 'yearly';
  nextBillingDate?: string;
  dueDate?: string;
  status?: 'paid' | 'unpaid';
  source?: 'salary' | 'freelance';
  targetAmount?: number;
  currentSaved?: number;
  eventName?: string;
  note?: string;
  chatHistory?: { role: 'user' | 'model', parts: { text: string }[] }[];
  suggestion?: string;
}

export const generateTTS = async (text: string) => {
  try {
    const model = "gemini-3.1-flash-tts-preview";
    const response = await ai.models.generateContent({
      model,
      contents: [{ parts: [{ text: `Please read this financial insight clearly and professionally in a stable, high-quality male voice: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { 
              voiceName: 'Puck' 
            },
          },
        },
      },
    });

    const audioPart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
    if (!audioPart || !audioPart.inlineData) {
      throw new Error("No audio data returned from Gemini");
    }
    return audioPart.inlineData.data;
  } catch (e) {
    console.error("Critical Error in generateTTS:", e);
    return null;
  }
};

export const categorizeExpense = async (text: string) => {
  try {
    const model = "gemini-3-flash-preview";
    const response = await ai.models.generateContent({
      model,
      contents: `Categorize this expense: "${text}". 
      Return a JSON object with "category" (a short, descriptive category name, e.g., food, transport, shopping, bills, entertainment, drinks, health, etc.) and "amount" (number, if found in text).`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            category: { 
              type: Type.STRING,
              description: "A short category name. Use standard ones like food, transport, shopping, bills, entertainment if they fit, otherwise create a new one."
            },
            amount: { type: Type.NUMBER }
          },
          required: ["category"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  } catch (e: any) {
    console.error("Error categorizing expense:", e);
    const isRateLimit = e?.message?.includes('429') || e?.status === 429 || e?.message?.includes('RESOURCE_EXHAUSTED');
    if (isRateLimit) {
      return { category: 'other', amount: 0 };
    }
    return { category: 'other' };
  }
};

export const getAIInsights = async (expenses: Expense[], language: 'en', balanceInfo?: { current: number, initial: number, mode: string, savingsTarget?: number }) => {
  try {
    const model = "gemini-3-flash-preview";
    const prompt = `Act as a minimalist financial assistant. Analyze these transactions and provide exactly 2 brief observations and 1 short recommendation in conversational English.
    
    Data: ${JSON.stringify(expenses)}
    State: ${balanceInfo ? `Current: ${balanceInfo.current}, Budget: ${balanceInfo.initial}, Goal: ${balanceInfo.savingsTarget || 'None'}` : 'Basic'}
    
    CRITICAL: 
    - TOTAL length must be around 3 sentences.
    - Be extremely concise. 
    - Focus only on the most important trend (e.g., "You've spent 40% of your budget, mostly on food.").
    - Tone: Human, direct, and fast to read.
    
    Return JSON:
    "insights": (array of 2 very short strings)
    "recommendations": (array of 1 very short string)`;

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            insights: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendations: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["insights", "recommendations"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  } catch (e: any) {
    console.error("Error fetching AI insights:", e);
    const isRateLimit = e?.message?.includes('429') || e?.status === 429 || e?.message?.includes('RESOURCE_EXHAUSTED');
    if (isRateLimit) {
      const msg = 'Rate limit exceeded. Please try again later.';
      return { insights: [msg], recommendations: [msg] };
    }
    return { insights: [], recommendations: [] };
  }
};

export const scanReceipt = async (base64Image: string) => {
  try {
    const model = "gemini-3-flash-preview";
    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          { text: "Extract the total amount, a short, descriptive category name, and a merchant/item name from this receipt. Return JSON." },
          { inlineData: { mimeType: "image/jpeg", data: base64Image } }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            amount: { type: Type.NUMBER },
            category: { 
              type: Type.STRING,
              description: "A short category name (e.g., food, transport, shopping, bills, entertainment, health, etc.)"
            },
            name: { 
              type: Type.STRING,
              description: "The name of the merchant or the main item purchased."
            }
          },
          required: ["amount", "category", "name"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  } catch (e: any) {
    console.error("Error scanning receipt:", e);
    const isRateLimit = e?.message?.includes('429') || e?.status === 429 || e?.message?.includes('RESOURCE_EXHAUSTED');
    if (isRateLimit) {
      return null;
    }
    return null;
  }
};

export const analyzeVoice = async (base64Audio: string, mimeType: string) => {
  console.log("Analyzing voice with mimeType:", mimeType);
  try {
    const model = "gemini-3-flash-preview";
    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          { text: "Analyze this audio of a user describing one or more expenses or balance updates. The user is speaking in English. Extract the information into a JSON array of objects. Each object should have: type ('expense' or 'balance_update'), amount (number), name (string, e.g., 'Coffee', 'Salary'), category (string, one of: 'food', 'transport', 'shopping', 'bills', 'entertainment', 'other'), date (ISO format), currency (string), description (string). If it's a balance update, the name should be 'Income' or similar. If the user mentions multiple items or invoices, split them and save each separately. Do not merge them. Return ONLY the JSON array. Example: [{\"type\": \"expense\", \"amount\": 50, \"name\": \"Lunch\", \"category\": \"food\", \"date\": \"2024-03-29T12:00:00Z\", \"currency\": \"SAR\", \"description\": \"Lunch with friends\"}]" },
          { inlineData: { mimeType, data: base64Audio } }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING, enum: ["expense", "balance_update"] },
              amount: { type: Type.NUMBER },
              name: { type: Type.STRING },
              category: { type: Type.STRING },
              date: { type: Type.STRING },
              currency: { type: Type.STRING },
              description: { type: Type.STRING }
            },
            required: ["type", "amount", "name", "category"]
          }
        }
      }
    });

    const text = response.text || "[]";
    console.log("AI Voice Analysis result:", text);
    return JSON.parse(text);
  } catch (e: any) {
    console.error("Failed to parse AI voice analysis response:", e);
    const isRateLimit = e?.message?.includes('429') || e?.status === 429 || e?.message?.includes('RESOURCE_EXHAUSTED');
    if (isRateLimit) {
      return null;
    }
    return null;
  }
};

export const generateAIImage = async (prompt: string): Promise<string | null> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            text: `Create a professional, high-quality, finances-themed or lifestyle-themed artistic image based on this post content: "${prompt}". The style should be modern, minimalist, and visually appealing for a financial community app. No text in the image.`,
          },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "16:9" // let's try 16:9 or just remove it.
        }
      }
    });

    console.log("Image response received:", JSON.stringify(response));
    if (response && response.candidates && response.candidates[0] && response.candidates[0].content && response.candidates[0].content.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
    }
    return null;
  } catch (error) {
    console.error("AI Image Generation Error:", error);
    return null;
  }
};
