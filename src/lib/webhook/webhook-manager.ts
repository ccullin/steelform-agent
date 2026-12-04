import { sanityClient } from '@/lib/sanityClient';
import { getGraphAccessToken } from '@/lib/fetchEmailFromGraph';

const SUBSCRIPTION_DOC_ID = 'graph-webhook-subscription';
const GRAPH_SUBSCRIPTIONS_URL = 'https://graph.microsoft.com/v1.0/subscriptions';

// 48 hours from now in ISO 8601 format
function getNextExpiration(hours = 48): string {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

export async function createWebhookSubscription() {
  const accessToken = await getGraphAccessToken();
  const mailbox = process.env.MS_TARGET_MAILBOX!;
  const notificationUrl = process.env.GRAPH_WEBHOOK_URL!;
  const clientState = process.env.GRAPH_WEBHOOK_SECRET!;

  const res = await fetch(GRAPH_SUBSCRIPTIONS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      changeType: 'created',
      notificationUrl,
      resource: `users/${mailbox}/mailFolders/Inbox/messages`,
      expirationDateTime: getNextExpiration(48),
      clientState,
    }),
  });

  if (!res.ok) {
    throw new Error(`Failed to create subscription (${res.status}): ${await res.text()}`);
  }

  const sub = await res.json();

  await sanityClient.createOrReplace({
    _id: SUBSCRIPTION_DOC_ID,
    _type: 'webhookSubscription',
    subscriptionId: sub.id,
    resource: sub.resource,
    notificationUrl: sub.notificationUrl,
    expirationDateTime: sub.expirationDateTime,
    lastRenewedAt: new Date().toISOString(),
  });

  return sub;
}

export async function ensureActiveWebhookSubscription() {
  const existing = await sanityClient.fetch<{ subscriptionId?: string } | null>(
    `*[_id == $id][0]{ subscriptionId }`,
    { id: SUBSCRIPTION_DOC_ID }
  );

  if (!existing?.subscriptionId) {
    return createWebhookSubscription();
  }

  const accessToken = await getGraphAccessToken();
  const res = await fetch(`${GRAPH_SUBSCRIPTIONS_URL}/${existing.subscriptionId}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      expirationDateTime: getNextExpiration(48),
    }),
  });

  // If the subscription already expired (404), recreate it automatically
  if (res.status === 404) {
    return createWebhookSubscription();
  }

  if (!res.ok) {
    throw new Error(`Failed to renew subscription (${res.status}): ${await res.text()}`);
  }

  const updated = await res.json();

  await sanityClient
    .patch(SUBSCRIPTION_DOC_ID)
    .set({
      expirationDateTime: updated.expirationDateTime,
      lastRenewedAt: new Date().toISOString(),
    })
    .commit();

  return updated;
}
