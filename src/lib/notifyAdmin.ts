// src/lib/notifyAdmin.ts
import { NotifyAdminInput } from '@/lib/types/workflowTypes';
import { getGraphAccessToken } from '@/lib/fetchEmailFromGraph';
import * as record from '@/lib/processing-record';

export async function notifyAdminViaGraph(
  input: NotifyAdminInput,
): Promise<void> {

  if (!input.needsAdminReview) {
    console.log('No admin review needed, skipping notification.');
  } else {

    const recipient = process.env.ADMIN_NOTIFICATION_EMAIL
    const studioBaseUrl = process.env.SANITY_STUDIO_URL
    const accessToken = await getGraphAccessToken();
    const senderMailbox = process.env.MS_TARGET_MAILBOX || 'agent@steelformengineering.com.au'

    // Strip 'drafts.' prefix when constructing a Sanity Studio Intent/Structure link
    const cleanDocId = input.documentId.replace(/^drafts\./, '');
    const studioLink = studioBaseUrl
      ? `${studioBaseUrl.replace(/\/$/, '')}/intent/edit/id=${cleanDocId};type=project`
      : null;

    const htmlBody = `
      <div style="font-family: sans-serif; line-height: 1.5; color: #111;">
        <h2>New Project Draft Requires Taxonomy Review</h2>
        <p><strong>Project Title:</strong> ${input.title}</p>
        <p><strong>Sanity Document ID:</strong> <code>${input.documentId}</code> (Saved as Draft)</p>
        ${studioLink
        ? `<p><a href="${studioLink}" style="display:inline-block;padding:10px 16px;background:#0f172a;color:#fff;text-decoration:none;border-radius:6px;">Open Project in Sanity Studio</a></p>`
        : ''
      }
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0;" />
        <h3>Recommended Taxonomy Additions</h3>
        <ul>
          <li><strong>Suggested New Solution:</strong> ${input.newSolutionName ?? '<em>None (existing solution matched)</em>'}</li>
          <li><strong>Suggested New Machine Brand:</strong> ${input.newMachineBrandName ?? '<em>None</em>'}</li>
        </ul>
        <p style="font-size:12px;color:#6b7280;">Source Graph Message ID: ${input.sourceMessageId}</p>
      </div>
    `;

    const response = await fetch(
      `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(senderMailbox)}/sendMail`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            subject: `[Steelform Agent] Taxonomy Review Needed: ${input.title}`,
            body: {
              contentType: 'HTML',
              content: htmlBody,
            },
            toRecipients: [
              {
                emailAddress: {
                  address: recipient,
                },
              },
            ],
          },
          saveToSentItems: false,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to send admin notification email (${response.status}): ${errorText}`);
    }
  }
    
  await record.updateProcessingRecord({
    sourceMessageId: input.sourceMessageId,
    processingStage: 'adminNotifyComplete',
    adminNotifyRequired: input.needsAdminReview
  })
}
