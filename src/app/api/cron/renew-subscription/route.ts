// src/app/api/cron/renew-subscription/route.ts
import { NextResponse } from 'next/server';
import { ensureActiveWebhookSubscription } from '@/lib/webhook/webhook-manager';

export const maxDuration = 60;

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (
    process.env.CRON_SECRET &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const subscription = await ensureActiveWebhookSubscription();
    return NextResponse.json({
      ok: true,
      subscriptionId: subscription.id,
      expirationDateTime: subscription.expirationDateTime,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[cron] Failed to ensure Graph webhook subscription:', message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
