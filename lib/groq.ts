/**
 * Groq chat client. Returns a streaming completion so the UI can render tokens
 * as they arrive.
 */

import Groq from 'groq-sdk';
import { env } from './env';

let cached: Groq | null = null;

function client(): Groq {
  if (!cached) cached = new Groq({ apiKey: env.groq.apiKey() });
  return cached;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/**
 * Start a streaming completion. Pass `signal` to cancel generation (and stop
 * billing for tokens) when the client disconnects.
 */
export async function streamChat(messages: ChatMessage[], signal?: AbortSignal) {
  return client().chat.completions.create(
    {
      model: env.groq.model(),
      messages,
      temperature: 0.2, // low — we want faithful, grounded answers, not creativity
      stream: true,
    },
    { signal },
  );
}
