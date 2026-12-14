# Searches for core questions

Search snapshots preserve the query, retrieval time, source, reported result
count, and candidate identifiers. Keep a dated snapshot for each rerun. Use the
graph's search records for screened counts, exclusions with reasons, and links
to papers added.

## Run or resume

- Capture a Europe PMC query with
  `node tools/evidence-search.ts capture question/ID 'QUERY'`. Save the JSON
  output in the question's subdirectory after the command succeeds.
- Use the same JSON shape for a bibliography, supplementary table, or another
  database export. Identify the exact source and selection rule. Set the total
  to `"not reported"` if the source cannot supply a count.
- Run `npm run --silent evidence-search -- queue question/ID` to combine the
  snapshots. The same DOI appears once, with its source runs. Review title
  matches and reconcile preprints and published versions before screening as
  one report. Track companion papers that may share participants separately.
- Screen against the question below. Retain uncertain hits for full-text
  assessment. Record the search outcome in `data/search/`; record access
  separately from what was read. For each assessed claim, log the targeted
  search for opposite evidence as its own search.
- For each baseline, compare retrieved works with known eligible studies,
  screen through the result set, report unique additions by source, and retain
  unread full texts in the reading backlog. Date subsequent updates so they
  can be picked up from the previous search.

## December 14, 2026 pilot

**Minimum frame rate.** Include headset VR studies that vary application frame
rate and measure cybersickness. Record display refresh and frame delivery
separately where the methods give them. Keep refresh-only comparisons and
reviews for citation discovery when relevant. Screened all four Europe PMC
results. The query retrieved Wang et al. (2023) and missed Suwandi et al.
(2024), already in the graph. Use the frame-rate passages in the
[visual quality systematic review](https://doi.org/10.1007/s10055-026-01433-z)
and the [factor-oriented review](https://pmc.ncbi.nlm.nih.gov/articles/PMC10288216/)
for the next citation batch, and check engineering indexes for proceedings.

**Cybersickness withdrawal.** Include human headset VR exposures that report
participants stopping due to cybersickness, reasons for stopping, or the
analysis of missing outcomes after withdrawal. At full text, capture the
number exposed, the number who stopped, reasons, and which participants entered
each analysis. Keep all-cause attrition distinguishable from withdrawals
attributed to cybersickness. Europe PMC returned 77 records for screening.
Three primary reports cited in the [Saredakis et al. dropout discussion](https://doi.org/10.3389/fnhum.2020.00096)
were absent from those results and are queued for primary-text checks. The
discussion is a targeted citation batch. The review's included studies and the
Europe PMC results remain to be screened for withdrawal.
