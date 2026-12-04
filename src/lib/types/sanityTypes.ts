import { IncomingImage } from "./graphTypes"
import { llmOutput, GeminiImageAlt } from "./llmTypes"

export interface CreateProjectInput {
  sourceMessageId: string
  title: string
  summary: string
  publishDate?: string
  imageAssetIds: string[]
  heroImageId: string
  imageAlts: GeminiImageAlt[]
  relatedSolution: string[]
  relatedMachineBrand?: string[]
  asDraft?: boolean
}

// minimal solution type for linting.  Full defition in steelform-website
export interface SolutionType {
  _id: string
  title: string
}

// minimal machine brand for linting.  Full defition in steelform-website
export interface MachineBrandType {
  _id: string
  name: string
}

// Processing Record interaction types
export type ProcessingStageType =
  | 'receivedWebhook'
  | 'emailRetrieved'
  | 'llmComplete'
  | 'projectCreated'

// export type ProcessingStatusType =
//   | 'pending'
//   | 'running'
//   | 'completed'
//   | 'failed'

export interface CreateProcessingRecordInput{
  sourceMessageId: string
}

export interface UpdateProcessingRecordInput{
  sourceMessageId: string
  processingStage: ProcessingStageType
  llmReponse?: llmOutput
  // processingStatus: ProcessingStatusType
}

export interface MarkProcessingFailedInput{
  sourceMessageId: string
  error: string
}

export interface MarkProcessingCompletedInput{
  sourceMessageId: string
}