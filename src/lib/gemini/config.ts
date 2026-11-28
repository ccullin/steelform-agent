import { GoogleGenerativeAI } from '@google/generative-ai'

// Validate environment variables
const geminiApiKey = process.env.GEMINI_API_KEY

if (!geminiApiKey) {
  throw new Error('GEMINI_API_KEY is required but not set in environment variables')
}

// Initialize the Gemini client
export const genAI = new GoogleGenerativeAI(geminiApiKey)

// Default model configuration
export const DEFAULT_MODEL = 'models/gemini-3.8-flash'