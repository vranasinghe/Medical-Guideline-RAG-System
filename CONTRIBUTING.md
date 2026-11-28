# Contributing

Thanks for your interest in improving MedAssist!

## Development setup

1. Use Node.js 20 or newer (`nvm use` reads `.nvmrc`).
2. `npm install`
3. `cp .env.example .env.local` and fill in your keys (see the README).
4. `npm run dev`

## Before opening a pull request

```bash
npm run lint
npm run typecheck
npm test
npm run format:check
```

If you change chunking, embeddings or retrieval, also run `npm run eval` and paste the
Recall@k / MRR numbers (before and after) into the pull request.

## Branches and commits

- Branch from `main` with a descriptive name, e.g. `feat/hybrid-search` or `fix/stream-abort`.
- Use [Conventional Commits](https://www.conventionalcommits.org/) for messages:
  `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`.
- Keep pull requests small and focused on one change.

## Adding medical documents

- Put Markdown files in `docs/` with `title` and `url` frontmatter pointing to the source.
- Use reputable, openly licensed or public-domain sources (for example MedlinePlus).
- Write original summaries. Don't paste copyrighted text.
- Add at least one labelled question for the new document to `eval/questions.json`.

## Code of conduct

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
