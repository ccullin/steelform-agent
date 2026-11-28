/**
 * TypeScript interfaces for Sanity document types
 * These interfaces align with the actual schema definitions used in the project
 */

// Interface for the CreateProjectInput used in sanity.ts
export interface IncomingImage {
  filename: string
  contentType: string
  buffer: Buffer
  alt?: string
}

export interface CreateProjectInput {
  sourceMessageId: string
  title: string
  summary: string
  publishDate?: string
  images: IncomingImage[] // Up to 3 images
  solutionIds?: string[]
  industryIds?: string[]
  equipmentTypeIds?: string[]
  asDraft?: boolean
}

// Interface for the Gemini processor response structure
export interface GeminiProjectData {
  title: string
  summary: string
  solutions: Array<{ id: string; name?: string }>
  industries: Array<{ id: string; name?: string }>
  equipmentTypes: Array<{ id: string; name?: string }>
  newEquipmentTypes: Array<{ name: string; description?: string }>
}

// Interface for the project document structure in Sanity
export interface ProjectType {
  _id: string
  _type: 'project'
  sourceMessageId: string
  title: string
  slug: {
    _type: 'slug'
    current: string
  }
  publishDate: string
  heroImage: ImageWithAltType
  gallery: ImageWithAltType[]
  summary: string
  solutions: Array<{
    _key: string
    _type: 'reference'
    _ref: string
  }>
  industries: Array<{
    _key: string
    _type: 'reference'
    _ref: string
  }>
  equipmentTypes: Array<{
    _key: string
    _type: 'reference'
    _ref: string
  }>
}

// Interface for the imageWithAlt schema type used in projects
export interface ImageWithAltType {
  _type: 'imageWithAlt'
  asset: {
    _type: 'reference'
    _ref: string
  }
  alt: string
}

// Interface for solution documents (used in taxonomy queries)
export interface SolutionType {
  _id: string
  _type: 'solution'
  name: string
  solutionType: 'child' | 'parent'
}

// Interface for industry documents (used in taxonomy queries)  
export interface IndustryType {
  _id: string
  _type: 'industry'
  name: string
}

// Interface for equipment type documents (used in taxonomy queries)
export interface EquipmentType {
  _id: string
  _type: 'equipmentType'
  name: string
}