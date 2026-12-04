import { llmOutput, GeminiImageAlt } from "./llmTypes"

export interface SaveProjectInput {
  sourceMessageId: string
  title: string
  summary: string
  publishDate?: string
  imageAssetIds: string[]
  heroImageId: string
  imageAlts: GeminiImageAlt[]
  relatedSolution: string[]
  relatedMachineBrand?: string[]
  asDraft: boolean
}

export interface SaveProjectResult {
  documentId: string;
  title: string;
  asDraft: boolean;
  needsAdminReview: boolean;
  newSolutionName?: string;
  newMachineBrandName?: string;
}

// minimal solution type for linting.  Full defition in steelform-website
export interface SolutionType {
  _id: string
  title: string
}

// minimal machine brand for linting.  Full defition in steelform-website
export interface MachineBrandType {
  _id: string
  brandName: string
}

// Processing Record interaction types
export type ProcessingStageType =
  | 'receivedWebhook'
  | 'emailRetrieved'
  | 'llmComplete'
  | 'projectCreated'
  | 'adminNotifyComplete'


export interface CreateProcessingRecordInput{
  sourceMessageId: string
}

export interface UpdateProcessingRecordInput{
  sourceMessageId: string
  processingStage: ProcessingStageType
  llmResponse?: llmOutput
  adminNotifyRequired?: boolean
}

export interface MarkProcessingFailedInput{
  sourceMessageId: string
  error: string
}

export interface MarkProcessingCompletedInput{
  sourceMessageId: string
}