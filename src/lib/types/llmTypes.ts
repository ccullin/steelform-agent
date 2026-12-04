/**
 * TypeScript interfaces for Sanity document types
 * These interfaces align with the actual schema definitions used in the project
 */

// Interface for the Gemini processor response structure
export interface llmOutput {
  title: string
  summary: string
  heroImageId: string
  imageAlts: GeminiImageAlt[]
  relatedSolution: { id: string; name?: string } | null
  relatedMachineBrand: { id: string; name?: string } | null
  newSolution: { title: string } | null
  newMachineBrand: { name: string } | null
}

// LLM reference to Sanity image asset
export interface GeminiImageAlt {
  assetId: string;
  alt: string;
} 


