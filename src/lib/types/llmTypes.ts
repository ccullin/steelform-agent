/**
 * TypeScript interfaces for Sanity document types
 * These interfaces align with the actual schema definitions used in the project
 */

// Interface for the Gemini processor response structure
export interface GeminiProjectData {
  title: string
  summary: string
  heroImageIndex: number
  imageAltText: string[]
  relatedSolution: Array<{ id: string; name?: string }>
  relatedMachineBrand: Array<{ id: string; name?: string }>
  newMachineBrand: Array<{ brandName: string }>
}
