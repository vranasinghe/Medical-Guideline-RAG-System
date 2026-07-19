import { NextRequest } from 'next/server';
import { retrieve } from '@/lib/retrieval';
import { streamChat, type ChatMessage } from '@/lib/groq';
import { SYSTEM_PROMPT, buildUserPrompt } from '@/lib/prompt';
import type { Citation, ChatTurn, StreamEvent } from '@/lib/types';

// Node runtime — the Supabase admin client and groq-sdk expect Node APIs.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_HISTORY = 6; // keep the last few turns for context, bound the prompt

export async function POST(req: NextRequest) {
  let body: { messages?: ChatTurn[] };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const messages = body.messages ?? [];
  const question = messages.at(-1)?.content?.trim();

  if (!question) {
    return Response.json({ error: 'Message content cannot be empty.' }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const send = (
    controller: ReadableStreamDefaultController,
    event: StreamEvent,
  ) => controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));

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
        const completion = await streamChat(promptMessages);
        for await (const part of completion) {
          const token = part.choices[0]?.delta?.content;
          if (token) send(controller, { type: 'token', value: token });
        }

        send(controller, { type: 'done' });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unexpected error generating a response.';
        send(controller, { type: 'error', message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
