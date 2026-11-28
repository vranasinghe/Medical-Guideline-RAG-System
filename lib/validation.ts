/**
 * Request validation for POST /api/chat.
 *
 * The client sends the whole conversation, so everything in it is untrusted:
 *   - only `user` and `assistant` roles are accepted (a client must never be
 *     able to inject its own `system` message and override the safety prompt),
 *   - message count and length are bounded to protect cost and latency,
 *   - the last message must be a non-empty user question.
 */

import type { ChatTurn } from './types';

export const LIMITS = {
  maxMessages: 20,
  maxQuestionChars: 2000,
  maxMessageChars: 8000,
} as const;

export type ValidationResult =
  { ok: true; messages: ChatTurn[]; question: string } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateChatRequest(body: unknown): ValidationResult {
  if (!isRecord(body) || !Array.isArray(body.messages)) {
    return { ok: false, error: 'Request body must include a "messages" array.' };
  }

  const raw = body.messages;
  if (raw.length === 0) {
    return { ok: false, error: 'Message content cannot be empty.' };
  }
  if (raw.length > LIMITS.maxMessages) {
    return { ok: false, error: `Too many messages (max ${LIMITS.maxMessages}).` };
  }

  const messages: ChatTurn[] = [];
  for (const item of raw) {
    if (!isRecord(item) || typeof item.content !== 'string') {
      return { ok: false, error: 'Each message needs a string "content".' };
    }
    if (item.role !== 'user' && item.role !== 'assistant') {
      return { ok: false, error: 'Message role must be "user" or "assistant".' };
    }
    if (item.content.length > LIMITS.maxMessageChars) {
      return { ok: false, error: `A message exceeds ${LIMITS.maxMessageChars} characters.` };
    }
    messages.push({ role: item.role, content: item.content });
  }

  const last = messages[messages.length - 1];
  const question = last.content.trim();
  if (last.role !== 'user' || !question) {
    return { ok: false, error: 'Message content cannot be empty.' };
  }
  if (question.length > LIMITS.maxQuestionChars) {
    return {
      ok: false,
      error: `Question is too long (max ${LIMITS.maxQuestionChars} characters).`,
    };
  }

  return { ok: true, messages, question };
}
