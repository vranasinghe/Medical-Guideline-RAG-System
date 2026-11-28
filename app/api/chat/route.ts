import { NextRequest } from 'next/server';
import { retrieve } from '@/lib/retrieval';
import { streamChat, type ChatMessage } from '@/lib/groq';
import { SYSTEM_PROMPT, buildUserPrompt } from '@/lib/prompt';
import { validateChatRequest } from '@/lib/validation';
import { createRateLimiter, clientKey } from '@/lib/rateLimit';
import { env } from '@/lib/env';
import type { Citation, StreamEvent } from '@/lib/types';

// Node runtime — the Supabase admin client and groq-sdk expect Node APIs.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_HISTORY = 6; // keep the last few turns for context, bound the prompt

const rateLimit = createRateLimiter(env.rateLimit.perMinute(), 60_000);

const GENERIC_ERROR = 'Something went wrong while generating a response. Please try again.';

export async function POST(req: NextRequest) {
  const limit = rateLimit(clientKey(req.headers));
  if (!limit.allowed) {
    return Response.json(
      { error: 'Too many requests. Please wait a moment and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = validateChatRequest(body);
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }
  const { messages, question } = parsed;

  // Aborted when the client disconnects or presses Stop, so we stop paying for tokens.
  const upstream = new AbortController();
  req.signal.addEventListener('abort', () => upstream.abort());

  const encoder = new TextEncoder();
  const send = (controller: ReadableStreamDefaultController, event: StreamEvent) =>
    controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));

  const stream = new ReadableStream({
    async start(controller) {
      try {
        // ── 1. Retrieve grounding context ──
        const chunks = await retrieve(question);

        const citations: Citation[] = chunks.map((c, i) => ({
          n: i + 1,
          source: c.source,
          title: c.title,
          url: c.url,
          chunkIndex: c.chunk_index,
          similarity: c.similarity,
          content: c.content,
          matchType: c.match_type,
        }));
        send(controller, { type: 'sources', sources: citations });

        // ── 2. Build the grounded prompt (system + trimmed history + context) ──
        const history: ChatMessage[] = messages
          .slice(-MAX_HISTORY, -1)
          .map((m) => ({ role: m.role, content: m.content }));

        const promptMessages: ChatMessage[] = [
          { role: 'system', content: SYSTEM_PROMPT },
          ...history,
          { role: 'user', content: buildUserPrompt(question, chunks) },
        ];

        // ── 3. Stream the answer ──
        const completion = await streamChat(promptMessages, upstream.signal);
        for await (const part of completion) {
          const token = part.choices[0]?.delta?.content;
          if (token) send(controller, { type: 'token', value: token });
        }

        send(controller, { type: 'done' });
      } catch (err) {
        if (upstream.signal.aborted) return; // client went away; nothing to report
        // Log the real cause server-side; never leak internals to the browser.
        console.error('[api/chat]', err);
        send(controller, { type: 'error', message: GENERIC_ERROR });
      } finally {
        try {
          controller.close();
        } catch {
          // already closed by a cancelled reader
        }
      }
    },
    cancel() {
      upstream.abort();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-RateLimit-Remaining': String(limit.remaining),
    },
  });
}
