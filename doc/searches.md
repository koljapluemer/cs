# Searches

Search snapshots preserve the query, retrieval time, source, reported result
count, and candidate identifiers. Keep a dated snapshot for each rerun. Use the
graph's search records for screened counts, exclusions with reasons, and links
to papers added.

## Run or resume

- Capture a query with
  `node tools/evidence-search.ts capture question/ID 'QUERY'`. It searches
  Europe PMC (life sciences) by default; add `--source openalex` for every
  field. Set `OPENALEX_API_KEY` for a personal daily OpenAlex budget. Save the
  JSON output in `searches/`, in a folder per question, after the command
  succeeds.
- Use the same JSON shape for a bibliography, supplementary table, or another
  database export. Identify the exact source and selection rule. Set the total
  to `"not reported"` if the source cannot supply a count.
- Run `npm run --silent evidence-search -- queue question/ID` to combine the
  snapshots. The same DOI appears once, with its source runs. Review title
  matches and reconcile preprints and published versions before screening as
  one report. Track companion papers that may share participants separately.
- Screen against the question's inclusion notes in `searches/README.md`. Retain uncertain hits for full-text
  assessment. Record the search outcome in `data/search/`; record access
  separately from what was read. For each assessed claim, log the targeted
  search for opposite evidence as its own search.
- For each baseline, compare retrieved works with known eligible studies,
  screen through the result set, report unique additions by source, and retain
  unread full texts in the reading backlog. Date subsequent updates so they
  can be picked up from the previous search.
