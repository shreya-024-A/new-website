import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: (import.meta as any).env.VITE_GEMINI_API_KEY || "" });

export interface CertificateAnalysis {
  category: string;
  points: number;
  extractedText: string;
  extractedName: string;
  isNameMatch: boolean;
  confidence: number;
  description: string;
}

export async function analyzeCertificate(
  base64Data: string,
  studentName: string
): Promise<CertificateAnalysis> {
  const model = "gemini-3-flash-preview";
  
  // Extract mime type and base64 content
  // Format: data:image/png;base64,iVBOR...
  const mimeTypeMatch = base64Data.match(/^data:([^;]+);base64,/);
  const mimeType = mimeTypeMatch ? mimeTypeMatch[1] : "image/png";
  const base64Content = base64Data.split(",")[1] || base64Data;

  const prompt = `
    Analyze this certificate for a student named "${studentName}".
    Extract the following information:
    1. The name of the person on the certificate.
    2. The category of the activity (e.g., NSS, NCC, Workshop, Sports, Arts, Technical, etc.).
    3. Suggested activity points (usually between 5 and 50 based on the intensity and duration).
    4. A brief description of what the certificate is for.
    5. Whether the name on the certificate matches the student's name "${studentName}".
    
    Return the result in JSON format.
  `;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Content,
            },
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            extractedName: { type: Type.STRING },
            category: { type: Type.STRING },
            points: { type: Type.NUMBER },
            description: { type: Type.STRING },
            isNameMatch: { type: Type.BOOLEAN },
            extractedText: { type: Type.STRING, description: "Full text from the certificate" },
            confidence: { type: Type.NUMBER, description: "Confidence score from 0 to 1" },
          },
          required: ["extractedName", "category", "points", "description", "isNameMatch", "extractedText", "confidence"],
        },
      },
    });

    if (!response.text) {
      throw new Error("The AI model did not return any text. This usually happens if the image is unclear or the API key is restricted.");
    }

    try {
      // Clean the response text in case there's any markdown wrapping
      let cleanJson = response.text.trim();
      if (cleanJson.startsWith("```json")) {
        cleanJson = cleanJson.replace(/^```json/, "").replace(/```$/, "").trim();
      } else if (cleanJson.startsWith("```")) {
        cleanJson = cleanJson.replace(/^```/, "").replace(/```$/, "").trim();
      }
      
      return JSON.parse(cleanJson);
    } catch (parseError) {
      console.error("JSON Parse Error. Raw response:", response.text);
      throw new Error("The AI returned an invalid response format. Please try uploading the certificate again.");
    }
  } catch (error: any) {
    console.error("Gemini Analysis Error:", error);
    
    // Handle specific API errors
    if (error.message?.includes("API key not valid")) {
      throw new Error("Your Gemini API Key is invalid. Please check your Vercel environment variables.");
    }
    if (error.message?.includes("model not found") || error.message?.includes("404")) {
      throw new Error("The AI model is currently unavailable. Please try again in a few minutes.");
    }
    if (error.message?.includes("safety") || error.message?.includes("blocked")) {
      throw new Error("The AI blocked this image for safety reasons. Please ensure the certificate is clearly visible and contains no sensitive personal data other than your name.");
    }
    
    throw new Error(error.message || "AI Analysis failed due to a connection error. Please check your internet and try again.");
  }
}
