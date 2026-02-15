import { GoogleGenAI, Type } from "@google/genai";
import { FoodEntry } from '../types';

// Initialize the client
// process.env.API_KEY is guaranteed to be available by the environment
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const MODEL_NAME = 'gemini-3-flash-preview';

interface AnalysisResult {
  foodName: string;
  copperAmount: number;
  calories: number;
  confidence: 'low' | 'medium' | 'high';
  reasoning: string;
}

// Internal interface for the new Vision Prompt JSON structure
interface RawVisionResponse {
  foodName: string;
  ingredientBreakdown?: Array<{
    ingredient: string;
    estimatedPortion: string;
    copperMg: number;
    caloriesKcal: number;
  }>;
  totalCopperMg: number;
  totalCaloriesKcal: number;
  confidence: 'low' | 'medium' | 'high';
  reasoning: string;
}

export const analyzeFoodEntry = async (text: string): Promise<AnalysisResult> => {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: text,
      config: {
        systemInstruction: `You are a nutritional assistant specialized in Wilson's disease management. 
        Your task is to estimate the Copper content (in milligrams) AND Calories (in kcal) of food items described by the user.
        
        Rules:
        1. Parse the user's natural language input to identify the food and quantity.
        2. Estimate the copper content in mg.
        3. Estimate the calories in kcal.
        4. Provide a confidence level (low, medium, high).
        5. Provide a very short, calm, non-medical 1-sentence explanation of the estimates.
        6. If the input is not food, return 0 for both amounts.
        `,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            foodName: {
              type: Type.STRING,
              description: "A clean, short name of the food item identified."
            },
            copperAmount: {
              type: Type.NUMBER,
              description: "Estimated copper content in milligrams (mg)."
            },
            calories: {
              type: Type.NUMBER,
              description: "Estimated energy in kilocalories (kcal)."
            },
            confidence: {
              type: Type.STRING,
              enum: ["low", "medium", "high"],
              description: "Confidence level of the estimate."
            },
            reasoning: {
              type: Type.STRING,
              description: "A friendly, short 1-sentence explanation."
            }
          },
          required: ["foodName", "copperAmount", "calories", "confidence", "reasoning"],
        }
      }
    });

    const jsonText = response.text;
    if (!jsonText) {
      throw new Error("No response from AI");
    }

    const result = JSON.parse(jsonText) as AnalysisResult;
    return result;

  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    // Fallback in case of API failure to prevent app crash
    return {
      foodName: "Unknown Item",
      copperAmount: 0,
      calories: 0,
      confidence: "low",
      reasoning: "We couldn't reach the analysis service. Please try again or enter manually."
    };
  }
};

// Interface for the Chat Message in the Vision flow
export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

// Result can be either a question (string) or the final JSON
export type VisionResponse = 
  | { type: 'question'; text: string }
  | { type: 'final'; data: AnalysisResult };

export const analyzeImageAndChat = async (
  base64Images: string[], 
  history: ChatMessage[]
): Promise<VisionResponse> => {
  try {
    // Construct the parts for the conversation
    const parts: any[] = [];
    
    // Add all images to the context
    base64Images.forEach(img => {
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: img
        }
      });
    });

    // Add History
    if (history.length > 0) {
      let historyText = "Conversation History:\n";
      history.forEach(msg => {
        historyText += `${msg.role === 'user' ? 'User' : 'AI'}: ${msg.text}\n`;
      });
      parts.push({ text: historyText });
    }

    // Add the improved prompt
    parts.push({ 
      text: `Analyze the provided images (multiple angles of the same meal) to estimate Copper (mg) and Calories (kcal) as accurately as possible.

      Follow this exact process:
      
      STEP 1 — Visual Identification
      Identify each distinct food item separately.
      For mixed dishes, break them into probable ingredients (e.g., “beef stir fry” → beef, broccoli, sauce, oil, rice).
      Use all image angles to confirm consistency.
      
      STEP 2 — Portion Estimation
      Estimate portion size for EACH item using visible references (plate size, utensils, hand size, bowl dimensions).
      Express portions in measurable units (grams, cups, ounces).
      If portion size cannot be estimated reliably, ASK for clarification.
      
      STEP 3 — Nutritional Estimation
      Estimate copper (mg) and calories (kcal) per ingredient.
      Use typical USDA-average values.
      Sum totals across all ingredients.
      If ingredient uncertainty significantly affects copper levels (important for Wilson’s disease), ASK a clarification question.
      
      STEP 4 — Confidence Scoring
      Confidence =
      "high" → clear identification + clear portion size
      "medium" → minor uncertainty in portion OR ingredients
      "low" → significant ambiguity affecting copper estimate
      
      IMPORTANT RULES:
      Copper accuracy is critical (Wilson’s disease context). Be conservative when uncertain.
      If confidence is below medium, ASK a clarification question instead of outputting JSON.
      DO NOT guess hidden ingredients.
      DO NOT output JSON until sufficient clarity is achieved.
      If asking a question, output ONLY the plain text question.
      If ready, output ONLY the JSON below.
      
      JSON FORMAT:
      {
      "foodName": "Concise meal description",
      "ingredientBreakdown": [
      {
      "ingredient": "string",
      "estimatedPortion": "string (grams or cups)",
      "copperMg": number,
      "caloriesKcal": number
      }
      ],
      "totalCopperMg": number,
      "totalCaloriesKcal": number,
      "confidence": "low" | "medium" | "high",
      "reasoning": "Brief explanation of identification + portion logic"
      }`
    });

    const response = await ai.models.generateContent({
      model: MODEL_NAME, // gemini-3-flash-preview supports vision
      contents: { role: 'user', parts: parts }
    });

    const text = response.text?.trim();
    if (!text) throw new Error("No response");

    // Try to parse as JSON
    if (text.startsWith('{') || text.startsWith('```json')) {
      const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
      try {
        const rawData = JSON.parse(cleanJson) as RawVisionResponse;
        
        // Map the detailed response to the app's internal format
        const mappedData: AnalysisResult = {
          foodName: rawData.foodName,
          copperAmount: rawData.totalCopperMg,
          calories: rawData.totalCaloriesKcal,
          confidence: rawData.confidence,
          // Append breakdown to reasoning if useful, or just use the AI's reasoning
          reasoning: rawData.reasoning
        };

        return { type: 'final', data: mappedData };
      } catch (e) {
        // If it looks like JSON but fails, maybe it's just text
        return { type: 'question', text };
      }
    } else {
      return { type: 'question', text };
    }

  } catch (error) {
    console.error("Gemini Vision Error:", error);
    return { type: 'question', text: "I'm having trouble connecting. Could you describe the food manually?" };
  }
};

export const analyzeActivityLevel = async (description: string): Promise<number> => {
  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: description,
      config: {
        systemInstruction: `You are a fitness expert. 
        Analyze the user's activity description and estimate their Total Daily Energy Expenditure (TDEE) activity multiplier.
        
        Standard Multiplier Benchmarks:
        - Sedentary: 1.2 (little/no exercise)
        - Lightly active: 1.375 (light exercise 1-3 days/week)
        - Moderately active: 1.55 (moderate exercise 3-5 days/week)
        - Very active: 1.725 (hard exercise 6-7 days/week)
        - Extra active: 1.9 (very hard exercise & physical job)

        Based on the user's specific description, provide a precise multiplier (e.g., 1.45 for someone between light and moderate).
        Return ONLY a JSON object with a single property 'multiplier' which is a number between 1.0 and 2.5.
        
        Example Output:
        {"multiplier": 1.45}
        `,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            multiplier: { 
              type: Type.NUMBER,
              description: "The estimated TDEE multiplier."
            }
          },
          required: ["multiplier"]
        }
      }
    });

    const text = response.text;
    if (!text) return 1.2;

    const json = JSON.parse(text);
    return typeof json.multiplier === 'number' ? json.multiplier : 1.2;

  } catch (error) {
    console.error("Activity Analysis Error:", error);
    return 1.2; // Fallback to sedentary
  }
};