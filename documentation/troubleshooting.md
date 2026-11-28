# Troubleshooting

Start with the health check; it shows which keys are set and whether the database is reachable:

```bash
curl http://localhost:3000/api/health
```

| Symptom                                          | Fix                                                                                                                                    |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `Missing environment variable: …`                | Copy `.env.example` to `.env.local` and fill in the four required keys.                                                                |
| Health check shows `"database": { "ok": false }` | Check the Supabase URL and service-role key, and that `supabase/schema.sql` has been run.                                              |
| Health check shows `"chunks": 0`                 | Run `npm run ingest`.                                                                                                                  |
| Log says `keyword_search() not found`            | The database predates hybrid search; see [upgrading the database](configuration.md#upgrading-a-database-created-before-hybrid-search). |
| The assistant often has no information           | Lower `RETRIEVAL_MIN_SIMILARITY` slightly or add documents on the topic, then check `npm run eval`.                                    |
| Irrelevant passages appear as keyword matches    | Raise `HYBRID_KEYWORD_MIN_SIMILARITY` or lower `HYBRID_KEYWORD_WEIGHT`.                                                                |
| `Too many requests`                              | Wait a minute or raise `RATE_LIMIT_PER_MINUTE`.                                                                                        |
| Missing titles on documents ingested on Windows  | Re-run `npm run ingest`; older versions mis-read Windows line endings.                                                                 |
