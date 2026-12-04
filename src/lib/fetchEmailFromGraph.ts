
import * as record from '@/lib/processing-record'
import { getProjectByMessageId, uploadImagesToSanity } from '@/lib/sanity-io'
import * as GraphType from '@/lib/types/graphTypes'

export async function getGraphAccessToken(): Promise<string> {
  const tenantId = process.env.MS_TENANT_ID!
  const tokenUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`

  const params = new URLSearchParams({
    client_id: process.env.MS_CLIENT_ID!,
    client_secret: process.env.MS_CLIENT_SECRET!,
    scope: 'https://graph.microsoft.com/.default',
    grant_type: 'client_credentials',
  })

  const res = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  })

  if (!res.ok) {
    throw new Error(`Entra token request failed (${res.status}): ${await res.text()}`)
  }

  const data = (await res.json()) as { access_token: string }
  return data.access_token
}

async function fetchImageAttachments(
  token: string,
  mailbox: string,
  messageId: string
): Promise<GraphType.IncomingImage[]> {
  const url = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(mailbox)}/messages/${encodeURIComponent(messageId)}/attachments`

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  })

  if (!res.ok) {
    throw new Error(`Graph attachments fetch failed (${res.status}): ${await res.text()}`)
  }

  const data = (await res.json()) as { value?: GraphType.GraphAttachment[] }
  const attachments = data.value ?? []

  const images: GraphType.IncomingImage[] = []

  for (const att of attachments) {
    if (images.length >= 5) break
    const isFileAttachment = att['@odata.type'] === '#microsoft.graph.fileAttachment'
    const mime = (att.contentType || '').toLowerCase()

    // Skip inline signature pixels/icons unless needed, keep standard image types
    if (!isFileAttachment || !mime.startsWith('image/') || !att.contentBytes) {
      continue
    }

    // Store as binary so the same image object can be
    // reused for Gemini, Sanity uploads, image processing,thumbnails, etc.
    const buffer = Buffer.from(att.contentBytes, 'base64')

    // Filter out tiny tracking/logo artifacts under 10KB if desired
    if (buffer.length < 10_000 && att.isInline) {
      continue
    }

    images.push({
      filename: att.name || `photo-${images.length + 1}.jpg`,
      contentType: mime,
      buffer,
    })
  }

  return images
}

export async function fetchEmailFromGraph(notification: GraphType.GraphNotificationItem)
  : Promise<GraphType.FetchedEmailResult | null>{
  
  const mailbox = process.env.MS_TARGET_MAILBOX!

  const token = await getGraphAccessToken()

  const messageId = notification.resourceData?.id || notification.resource?.split('/').filter(Boolean).pop()
  if (!messageId)
    throw new Error(`Invalid message ID`)

  const projectAlreadyExists = await getProjectByMessageId(messageId)
  if (projectAlreadyExists) {
    console.log(`Sanity project document already exists for message ID ${messageId}`)
    console.log(`...skipping processing`)
    throw new Error(`Sanity project document already exists for message ID ${messageId}`)
  }

  await record.createProcessingRecord({ sourceMessageId: messageId })

  const msgRes = await fetch(
    `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(mailbox)}/messages/${encodeURIComponent(messageId)}?$select=id,subject,receivedDateTime,body`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  )

  if (!msgRes.ok) {
    throw new Error(`Graph message fetch failed (${msgRes.status}): ${await msgRes.text()}`)
  }

  const message = (await msgRes.json()) as GraphType.GraphMessage
  const images = await fetchImageAttachments(token, mailbox, messageId)

  const imageAssetIds = await uploadImagesToSanity(images, messageId);

  await record.updateProcessingRecord({
    sourceMessageId: messageId,
    processingStage: 'emailRetrieved',
  })

  return ({ messageId, message, imageAssetIds })
}
