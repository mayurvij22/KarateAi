import { GoogleGenerativeAI } from "@google/generative-ai";
import { config } from "../config.js";
import logger from "../logger.js";

const genAI = new GoogleGenerativeAI(config.geminiApiKey);

export async function generateKarateTest(apiDescription) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

    const result = await model.generateContent(apiDescription);
    const text = await result.response.text();

    logger.info("✅ Received response from Gemini API");
    return text;
  } catch (error) {
    logger.error("❌ Error calling Gemini API:", error);
    throw new Error("Failed to generate Karate test cases");
  }
}
