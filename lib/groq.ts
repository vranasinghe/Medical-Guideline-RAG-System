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

export async function streamChat(messages: ChatMessage[]) {
  return client().chat.completions.create({
    model: env.groq.model(),
    messages,
    temperature: 0.2, // low — we want faithful, grounded answers, not creativity
    stream: true,
  });
}
