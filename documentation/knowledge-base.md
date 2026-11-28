# Knowledge base

The assistant answers only from Markdown documents in [`docs/`](../docs). The bundled corpus covers
five conditions: [asthma](../docs/asthma.md), [hypertension](../docs/hypertension.md),
[influenza](../docs/influenza.md), [migraine](../docs/migraine.md) and
[type 2 diabetes](../docs/type-2-diabetes.md).

> [!NOTE]
> Every `.md` file in `docs/` is ingested as medical content. Keep project documentation in this
> `documentation/` folder instead.

## Adding a document

1. Add a Markdown file to `docs/` with frontmatter naming and linking its source:

   ```markdown
   ---
   title: Condition Name
   url: https://source.example/page
   ---

   # Condition Name

   ...content...
   ```

2. Use reputable, openly licensed or public-domain sources, and write original summaries.
3. Add at least one labelled question for it to [`eval/questions.json`](../eval/questions.json).
4. Run `npm run ingest`, then `npm run eval` to confirm it is retrieved.

## How ingestion works

`npm run ingest` reads every file in `docs/`, parses the frontmatter (Windows and Unix line endings
are both handled), splits the text into overlapping chunks, embeds each chunk, and replaces that
document's rows in the database. All chunks are embedded before any rows are replaced, so a failed
API call never leaves a document half-deleted. Re-running is always safe.
