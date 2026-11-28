/**
 * Centralised, validated environment access.
 * Import from here instead of reading process.env directly so that a missing
 * variable fails loudly at the point of use with a clear message.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === '' || value.includes('your_')) {
    throw new Error(
      `Missing environment variable: ${name}. ` + `Copy .env.example to .env.local and fill it in.`,
    );
  }
  return value;
}

function optional(name: string, fallback: string): string {
  const value = process.env[name];
  return value && value.trim() !== '' ? value : fallback;
}

export const env = {
  groq: {
    apiKey: () => required('GROQ_API_KEY'),
    model: () => optional('GROQ_MODEL', 'llama-3.3-70b-versatile'),
  },
  google: {
    apiKey: () => required('GOOGLE_API_KEY'),
    embeddingModel: () => optional('EMBEDDING_MODEL', 'gemini-embedding-001'),
    embeddingDim: () => Number(optional('EMBEDDING_DIM', '768')),
  },
  supabase: {
    url: () => required('NEXT_PUBLIC_SUPABASE_URL'),
    serviceRoleKey: () => required('SUPABASE_SERVICE_ROLE_KEY'),
  },
  retrieval: {
    topK: () => Number(optional('RETRIEVAL_TOP_K', '5')),
    minSimilarity: () => Number(optional('RETRIEVAL_MIN_SIMILARITY', '0.35')),
  },
  rateLimit: {
    /** Chat requests allowed per client IP per minute. 0 disables the limit. */
    perMinute: () => Number(optional('RATE_LIMIT_PER_MINUTE', '20')),
  },
};
