// src/workflows/processGraphEmail.ts
import { fetchEmailFromGraph } from '@/lib/fetchEmailFromGraph'
import { processEmailWithGemini } from '@/lib/gemini/processEmailWithGemini'
import { saveToSanity } from '@/lib/save-to-sanity'
import * as gType from '@/lib/types/graphTypes'
import { llmOutput } from '@/lib/types/llmTypes'


// Step 1: Fetch email & attachments (cached automatically once it succeeds)
async function stepFetchEmail(notification: gType.GraphNotificationItem): Promise<gType.FetchedEmailResult | null> {
  "use step";
  return await fetchEmailFromGraph(notification);
}

// Step 2: Call Gemini (if this throws a 503, ONLY this step retries!)
async function stepAnalyzeWithLlm(emailData: gType.FetchedEmailResult): Promise<llmOutput> {
  "use step";
  return await processEmailWithGemini(emailData);
}

// Step 3: Create Sanity document (only runs after Step 2 succeeds)
async function stepSaveSanity(emailData: gType.FetchedEmailResult, llmContent: llmOutput) {
  "use step";
  return await saveToSanity(emailData, llmContent);
}

// Main orchestrator workflow
export async function processWorkflow(payload: gType.GraphNotificationPayload) {
  "use workflow";

  const notifications = payload.value ?? [];

  for (const notification of notifications) {
    
    // Step 1 - fetch email and image attachments
    const emailData = await stepFetchEmail(notification)
    if (!emailData) {
      return; // Handle missing email safely
    }
    
    // Step 2 - analyze email content with Gemini
    const llmContent = await stepAnalyzeWithLlm(emailData)
    
    // Step 3 - put together Project document and save to Sanity
    await stepSaveSanity(emailData, llmContent)
  }
}
