import { createProjectInSanity } from '@/lib/sanity-io'
import { llmOutput } from './types/llmTypes'
import * as gType from './types/graphTypes'
import * as record from './processing-record'

export async function saveToSanity(emailData: gType.FetchedEmailResult, llmData: llmOutput) {
  const { messageId, message, imageAssetIds } = emailData
  const asDraft = process.env.DRAFT_BY_DEFAULT !== 'false'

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
  return(true)
}

