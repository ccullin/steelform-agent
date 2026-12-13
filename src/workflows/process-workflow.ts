// src/workflows/processGraphEmail.ts
import { fetchEmailFromGraph } from '@/lib/fetchEmailFromGraph'
import { processEmailWithGemini } from '@/lib/gemini/processEmailWithGemini'
import { saveToSanity } from '@/lib/save-to-sanity'
import { NotifyAdminInput } from '@/lib/types/workflowTypes'
import * as gType from '@/lib/types/graphTypes'
import { llmOutput } from '@/lib/types/llmTypes'
import { notifyAdminViaGraph } from '@/lib/notifyAdmin'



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

// Step 4: notify admin if LLM suggested a new solution or machine brand
export async function stepNotifyAdmin(input: NotifyAdminInput): Promise<void> {
  "use step";
  await notifyAdminViaGraph(input);
}

// Main orchestrator workflow
export async function processWorkflow(payload: gType.GraphNotificationPayload) {
  "use workflow";

  const notifications = payload.value ?? [];

  for (const notification of notifications) {
    // Step 1 - fetch email (should return null if already processed in Sanity)
    const emailData = await stepFetchEmail(notification);
    if (!emailData) {
      continue; // Skip to next notification instead of aborting the whole batch
    }

    // Step 2 - analyze email content with Gemini
    const llmContent = await stepAnalyzeWithLlm(emailData);

    // Step 3 - save Project document to Sanity (ideally using deterministic _id)
    const saveResult = await stepSaveSanity(emailData, llmContent);

    // Step 4 - Notify Admin only when review is actually needed
    if (saveResult.needsAdminReview) {
      await stepNotifyAdmin({
        needsAdminReview: saveResult.needsAdminReview,
        documentId: saveResult.documentId,
        title: saveResult.title,
        sourceMessageId: emailData.messageId,
        newSolutionName: saveResult.newSolutionName,
        newMachineBrandName: saveResult.newMachineBrandName,
      });
    }
  }
}
