import { IncomingImage } from "./graphTypes"

export interface CreateProjectInput {
  sourceMessageId: string
  title: string
  summary: string
  publishDate?: string
  images: IncomingImage[]
  heroImageIndex: number
  imageAltText: string[]
  relatedSolution: string[]
  relatedMachineBrand?: string[]
  asDraft?: boolean
}