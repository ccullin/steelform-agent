// stc/app/api/webhooks/graph api

import { NextRequest, NextResponse } from 'next/server'
import { start } from 'workflow/api';
import { processWorkflow } from '@/workflows/process-workflow';

export const maxDuration = 60

export async function GET(req: NextRequest) {
  const validationToken = req.nextUrl.searchParams.get('validationToken')
  if (validationToken) {
    return new NextResponse(validationToken, {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }
  return NextResponse.json({ ok: true })
}

export async function POST(request: Request) {
  // Handle Microsoft Graph subscription validation handshake
  const { searchParams } = new URL(request.url);
  const validationToken = searchParams.get('validationToken');
  if (validationToken) {
    return new Response(validationToken, {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  const body = await request.json()

  // Validate the clientState to ensure the request is from Microsoft Graph
  const expectedSecret = process.env.GRAPH_WEBHOOK_SECRET;
  if (expectedSecret && Array.isArray(body?.value)) {
    const isValid = body.value.every(
      (item: { clientState?: string }) => item.clientState === expectedSecret
    );
    if (!isValid) {
      return NextResponse.json({ error: 'Invalid clientState' }, { status: 401 });
    }
  }

  // Starts the durable workflow in the background and returns immediately
  await start(processWorkflow, [body]);

  // Return 202 Accepted immediately
  return new NextResponse(null, { status: 202 })
}