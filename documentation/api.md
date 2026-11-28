# API reference

## `POST /api/chat`

Streams a grounded answer for the latest question in a conversation.

### Request

```json
{ "messages": [{ "role": "user", "content": "How is type 2 diabetes diagnosed?" }] }
```

`messages` is the full conversation; the last item must be a `user` message and is treated as the
current question.

| Limit                  | Value                                              |
| ---------------------- | -------------------------------------------------- |
| Roles accepted         | `user`, `assistant`                                |
| Messages per request   | 20                                                 |
| Characters per message | 8,000                                              |
| Question length        | 2,000 characters                                   |
| Rate limit             | `RATE_LIMIT_PER_MINUTE` per client IP (default 20) |

### Response

`application/x-ndjson`: one JSON event per line.

| Event     | Payload                                        | Sent                                |
| --------- | ---------------------------------------------- | ----------------------------------- |
| `sources` | `{ "type": "sources", "sources": Citation[] }` | Once, before any tokens             |
| `token`   | `{ "type": "token", "value": "..." }`          | Repeatedly while the answer streams |
| `done`    | `{ "type": "done" }`                           | When the answer is complete         |
| `error`   | `{ "type": "error", "message": "..." }`        | If retrieval or generation fails    |

Each `Citation` contains:

| Field        | Type                                      | Description                               |
| ------------ | ----------------------------------------- | ----------------------------------------- |
| `n`          | number                                    | Citation number used as `[n]` in the text |
| `source`     | string                                    | Source file name                          |
| `title`      | string \| null                            | Document title                            |
| `url`        | string \| null                            | Link to the original source               |
| `chunkIndex` | number                                    | Position of the passage in the document   |
| `similarity` | number                                    | Cosine similarity to the question (0–1)   |
| `content`    | string                                    | The passage text                          |
| `matchType`  | `"semantic"` \| `"keyword"` \| `"hybrid"` | Which retriever found the passage         |

### Status codes

| Status | Meaning                                                   |
| ------ | --------------------------------------------------------- |
| `200`  | Stream started                                            |
| `400`  | Invalid JSON, invalid roles, or a request over the limits |
| `429`  | Rate limit exceeded; see the `Retry-After` header         |

Errors that happen after the stream starts arrive as an `error` event. Internal details are logged
on the server and never sent to the client.

### Example

```bash
curl -N http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"What is a migraine aura?"}]}'
```

## `GET /api/health`

Reports configuration and database status for uptime monitors.

- `200` with `"status": "ok"` when every required variable is set and the database is reachable.
- `503` with `"status": "degraded"` otherwise.

The response lists which settings are present (never their values) and how many chunks are stored:

```json
{
  "status": "ok",
  "config": {
    "GROQ_API_KEY": true,
    "GOOGLE_API_KEY": true,
    "NEXT_PUBLIC_SUPABASE_URL": true,
    "SUPABASE_SERVICE_ROLE_KEY": true
  },
  "database": { "ok": true, "chunks": 31 },
  "time": "2026-11-28T16:30:00.000Z"
}
```
