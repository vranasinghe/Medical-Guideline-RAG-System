# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- MIT `LICENSE`, contributing guide, security policy and code of conduct.
- GitHub Actions CI (lint, typecheck, test, build), Dependabot, and issue/PR templates.
- `.editorconfig`, `.gitattributes`, `.nvmrc`, Prettier config and `format` scripts.

### Changed

- Default embedding model is now `gemini-embedding-001`, matching `.env.example`
  (Google has retired `text-embedding-004`).

## [1.0.0] - 2026-11-28

### Added

- First release: Next.js RAG chat with pgvector retrieval, Groq streaming, inline citations
  and a retrieval eval harness.
