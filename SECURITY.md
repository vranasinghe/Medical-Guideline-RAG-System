# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

Report them privately through GitHub's
[security advisory form](https://github.com/vranasinghe/Medical-Guideline-RAG-System/security/advisories/new).
Include steps to reproduce and the impact you expect.

## Handling secrets

- Keep real keys in `.env.local`, which git ignores. Never commit them.
- `SUPABASE_SERVICE_ROLE_KEY` bypasses row-level security. Use it only on the server
  (API routes and scripts) and never expose it to the browser.
- If a key leaks, rotate it in the provider dashboard right away.

## Supported versions

Only the latest commit on `main` receives fixes.
