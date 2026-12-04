
import { sanityClient } from './sanityClient'
import {
  CreateProcessingRecordInput,
  UpdateProcessingRecordInput,
  MarkProcessingCompletedInput,
  MarkProcessingFailedInput
} from "./types/sanityTypes"

// helper function to get Project by messageID (i.e. email ID)
  export async function getProjectByMessageId(
    sourceMessageId: string
  ) {
    return await sanityClient.fetch(
      `*[
        _type == "project" &&
        graphMessageId == $sourceMessageId
      ][0]`,
      { sourceMessageId }
    )
  }

// helper function to get record by messageID (i.e. email ID)
  export async function getProcessingRecordByMessageId(
    sourceMessageId: string
  ) {
    return await sanityClient.fetch(
      `*[
        _type == "agentProcessingRecord" &&
        graphMessageId == $sourceMessageId
      ][0]`,
      { sourceMessageId }
    )
  }

export async function createProcessingRecord(
  input: CreateProcessingRecordInput
) {
  const now = new Date().toISOString()
  const recordInput = {
    _type: 'agentProcessingRecord',
    graphMessageId: input.sourceMessageId,
    processingStage: 'receivedWebhook',
    webhookReceivedAt: now,
    processingStartedAt: now,
  }

  try {
    const existing = await getProcessingRecordByMessageId(
      input.sourceMessageId
    )

    if (existing) {
      return existing
    }
    
    const record = await sanityClient.create(recordInput)
    return record
  } catch (error) {
    console.error('Failed to create new processing record', error)
  }
}

export async function updateProcessingRecord(
  input: UpdateProcessingRecordInput
) {
  try {
    const record =
      await getProcessingRecordByMessageId(
        input.sourceMessageId
      )

    if (!record) {
      console.error(
        `Processing record not found for ${input.sourceMessageId}`
      )
      return
    }

    const result = await sanityClient
      .patch(record._id)
      .set({
        processingStage: input.processingStage,
        llmResponse: JSON.stringify(input.llmResponse, null, 2)
      })
      .commit()
    return result

  } catch (error) {
    console.error('Failed to update processing record', error)
  }
}

export async function markProcessingFailed(
  input: MarkProcessingFailedInput
) {
  try {
    const record =
      await getProcessingRecordByMessageId(
        input.sourceMessageId
      )

    if (!record) {
      console.error(
        `Processing record not found for ${input.sourceMessageId}`
      )
      return
    }

    const result = await sanityClient
      .patch(record._id)
      .set({
        lastErrorMessage: input.error,
      })
      .commit()
    return result

  } catch (error) {
    console.error('Failed to update processing record', error)
  }
}


export async function markProcessingCompleted(
  input: MarkProcessingCompletedInput
) {
  const now = new Date().toISOString()

  try {
    const record =
      await getProcessingRecordByMessageId(
        input.sourceMessageId
      )

    if (!record) {
      console.error(
        `Processing record not found for ${input.sourceMessageId}`
      )
      return
    }

    const result = await sanityClient
      .patch(record._id)
      .set({
        processingStage: 'projectCreated',
        processingCompletedAt: now
      })
      .commit() 
    return result

  } catch (error) {
    console.error('Failed to update processing record', error)
  }
}
