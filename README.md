<div align="center">

<img src=".github/assets/logo.svg" alt="MedAssist logo" width="88" height="88"/>

# MedAssist

**A citation-first medical knowledge assistant built on hybrid Retrieval-Augmented Generation.**

Answers health questions strictly from a curated, sourced knowledge base,
and links every claim to the exact passage it came from.

[![CI](https://github.com/vranasinghe/Medical-Guideline-RAG-System/actions/workflows/ci.yml/badge.svg)](https://github.com/vranasinghe/Medical-Guideline-RAG-System/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-pgvector-3FCF8E?logo=supabase&logoColor=white)

<br/>

<img src=".github/assets/screenshot-answer.png" alt="MedAssist answering a question about asthma triggers with inline citations and a source list" width="900"/>

</div>

<br/>

> [!IMPORTANT]
> **For information only.** MedAssist shares general, sourced health information. It is not a
> substitute for professional medical advice, diagnosis or treatment.

## Why MedAssist

Most AI chatbots pass a question straight to a language model and trust whatever comes back. In
healthcare that isn't good enough. MedAssist answers **only** from retrieved passages, cites
**every** claim, and says so when its sources don't cover a question, instead of guessing.

## Highlights

- **Hybrid retrieval:** semantic search (pgvector) and keyword search (Postgres full-text), merged
  with Reciprocal Rank Fusion, so both paraphrased questions and exact terms like "A1C" are matched.
- **Verifiable citations:** each `[n]` opens the source passage, its link, and how it was found.
- **Streaming answers:** sources arrive first, then the answer streams token by token.
- **Measured quality:** an evaluation harness reports Recall@k and MRR and compares retrieval modes.
- **Production-ready:** input validation, rate limiting, row-level security, security headers, a
  health endpoint, 43 unit tests and CI on every push.

## Architecture

```mermaid
flowchart LR
    UI["Browser"] -- "question" --> API["/api/chat"]
    API --> EMB["Gemini<br/>embeddings"]
    API --> DB[("Supabase<br/>pgvector + full-text")]
    DB -- "two rankings" --> F["RRF fusion"]
    F -- "top-k passages" --> LLM["Groq<br/>Llama 3.3 70B"]
    LLM -. "streamed answer + citations" .-> UI
```

**Stack:** Next.js 15 · TypeScript · Tailwind CSS · Supabase (Postgres + pgvector) · Google Gemini
embeddings · Groq (Llama 3.3 70B) · Vitest · GitHub Actions.

See [Architecture](documentation/architecture.md) for the full pipeline, design decisions and
security model.

## Quick start

**Requires** Node.js 20+ and free accounts for [Groq](https://console.groq.com),
[Google AI Studio](https://aistudio.google.com/app/apikey) and [Supabase](https://supabase.com).

```bash
git clone https://github.com/vranasinghe/Medical-Guideline-RAG-System.git
cd Medical-Guideline-RAG-System
npm install
cp .env.example .env.local      # add your four API keys
```

Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor, then:

```bash
npm run ingest                  # load the knowledge base
npm run dev                     # http://localhost:3000
```

Ask something like _"What does the A1C test measure?"_. Setup problems? Check
`/api/health` and the [troubleshooting guide](documentation/troubleshooting.md).

## Evaluation

```bash
npm run eval                    # Recall@k, MRR and average top-1 similarity
npm run eval -- --mode=compare  # vector vs hybrid, question by question
```

Run it before and after any change to chunking, embeddings or retrieval settings.

## Documentation

| Guide                                               | Covers                                                               |
| --------------------------------------------------- | -------------------------------------------------------------------- |
| [Configuration](documentation/configuration.md)     | Environment variables, retrieval tuning, database setup and upgrades |
| [Architecture](documentation/architecture.md)       | Request lifecycle, design decisions, security, project structure     |
| [API reference](documentation/api.md)               | `POST /api/chat` streaming events, limits, `GET /api/health`         |
| [Knowledge base](documentation/knowledge-base.md)   | Adding documents and how ingestion works                             |
| [Troubleshooting](documentation/troubleshooting.md) | Common problems and fixes                                            |

## Roadmap

- [x] Hybrid search with Reciprocal Rank Fusion
- [x] Request validation and per-IP rate limiting
- [ ] Cross-encoder re-ranking
- [ ] Follow-up question rewriting for multi-turn retrieval
- [ ] Answer-quality evaluation (faithfulness and citation accuracy)
- [ ] PDF and web-page ingestion

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) and the
[Code of Conduct](CODE_OF_CONDUCT.md); report security issues privately via [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). Bundled documents are original summaries of public-domain information from
[MedlinePlus](https://medlineplus.gov) (U.S. National Library of Medicine), for demonstration only.
