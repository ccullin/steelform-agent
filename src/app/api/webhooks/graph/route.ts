// src/app/api/webhooks/graph/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { start } from 'workflow/api';
import { processWorkflow } from '@/workflows/process-workflow';

export const maxDuration = 15; // Route only validates and enqueues the workflow

export async function GET(req: NextRequest) {
  const validationToken = req.nextUrl.searchParams.get('validationToken');
  if (validationToken) {
    return new NextResponse(validationToken, {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  // 1. Handle Microsoft Graph subscription validation handshake
  const { searchParams } = new URL(request.url);
  const validationToken = searchParams.get('validationToken');
  if (validationToken) {
    return new Response(validationToken, {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  // 2. Safely parse JSON payload
  let body: { value?: Array<{ clientState?: string }> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  // 3. Strictly enforce clientState secret and payload shape (fail-closed)
  const expectedSecret = process.env.GRAPH_WEBHOOK_SECRET;
  if (
    !expectedSecret ||
    !Array.isArray(body?.value) ||
    body.value.length === 0 ||
    !body.value.every((item) => item.clientState === expectedSecret)
  ) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // 4. Enqueue durable background workflow and return 202 immediately
  await start(processWorkflow, [body]);

  return new NextResponse(null, { status: 202 });
}
