import { createProjectInSanity } from '@/lib/sanity-io'
import { llmOutput } from './types/llmTypes'
import * as gType from './types/graphTypes'
import * as record from './processing-record'
import { SaveProjectResult } from '@/lib/types/sanityTypes'

export async function saveToSanity(emailData: gType.FetchedEmailResult, llmData: llmOutput)
  : Promise<SaveProjectResult> {
  
  const { messageId, message, imageAssetIds } = emailData
  let asDraft = process.env.DRAFT_BY_DEFAULT === 'true'

  const hasExistingSolution = Boolean(llmData.relatedSolution?.id);

  // Force draft mode if LLM suggested a new solution or machine brand
  // (or if no existing solution matched) so an admin can add them in Studio first
  if (
    !hasExistingSolution ||
    Boolean(llmData.newSolution?.title) ||
    Boolean(llmData.newMachineBrand?.name)
  ) {
    asDraft = true;
  }

  // create the project in Sanity
  const result = await createProjectInSanity({
    sourceMessageId: emailData.messageId,
    title: llmData.title,
    summary: llmData.summary,
    publishDate: emailData.message.receivedDateTime,
    imageAssetIds: imageAssetIds,
    heroImageId: llmData.heroImageId,
    imageAlts: llmData.imageAlts,
    relatedSolution: llmData.relatedSolution?.id ? [llmData.relatedSolution.id] : [],
    relatedMachineBrand: llmData.relatedMachineBrand?.id ? [llmData.relatedMachineBrand.id] : [],
    asDraft,
  })

  await record.markProcessingCompleted({
    sourceMessageId: messageId,
  })

  return {
    documentId: result.documentId,
    title: llmData.title,
    asDraft,
    needsAdminReview:
      Boolean(llmData.newSolution?.title) || Boolean(llmData.newMachineBrand?.name),
    newSolutionName: llmData.newSolution?.title,
    newMachineBrandName: llmData.newMachineBrand?.name,
  };
}

