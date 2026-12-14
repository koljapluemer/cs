# Pooled results and reviews

**Status:** direction agreed, not started.
Partly covered by [evidence-ratings.md](evidence-ratings.md), which comes first.

## Pooled results count as one study

Each dot is meant to be one independent study. A meta-analysis pools many, possibly
including ones that have their own dot. It should get its own dot shape and stay out of
the study counts.

Findings this affects:

- `kim-rhiu-2026-field-of-view` and `kim-rhiu-2026-measures`
- `van-gemert-2024-walking-v2`
- `saredakis-2020-dropouts-v2`
- `nie-2026-short-washout-v2`

A finding has no field for this yet, only free text in `design`. Counting happens in
`studiesOn` and `studiesUnder` in `src/graph.ts`, and the dots are in `src/StudyDots.tsx`.
Removing pooled results from the counts leaves some claims with none, so the wording
"No studies yet" has to change there.

`pools` in [paper-links.md](paper-links.md) would show which studies are counted twice.

## Reviews have no place

Ang and Quarles (2023) sort 88 papers on reducing cybersickness into a taxonomy. They
don't answer a question, so don't force a finding. The paper is in no graph and only
reachable through papers that cite it, or cited by it. One idea: a "Reviews" list in a
question's details. It is also a reading list for studies we don't have.
