# Links between papers that need judgment

**Status:** direction agreed. Citations are done (`references` records). These aren't.
Partly covered by [evidence-ratings.md](evidence-ratings.md), which comes first.

## Why

A citation says little: it can agree, disagree or be in passing. What matters for the
evidence is whether two papers are independent, and whether one builds on the other.

## What

Assertions between papers, each with a reason:

- `pools`: a meta-analysis includes this study
- `replicates`
- `responds-to`
- `may-share-data-with`: could be an open check instead, see [problem-nodes.md](problem-nodes.md)

Draw them whenever both papers are visible, with a small icon, so that they look
different from citations, which only show on hover. Also list them in the paper's
details, next to "Cites" and "Cited by" (`src/PaperLinks.tsx`).

## First cases

- Wienrich et al. (2018) and (2022): same authors and topic. Do they report the same data?
- Yip et al. (2024) call for a replication of the virtual nose effect. Is theirs one?
- Kim and Rhiu (2026) pool six studies on narrowing the field of view, which the abstract
  doesn't name. Their reference list includes Kelly et al. (2025), which is one of our
  studies on the same claim. Being cited doesn't prove being pooled: this needs the full
  text, which is paywalled.
- Van Gemert et al. (2024), Saredakis et al. (2020) and Nie et al. (2026, washout) also
  pool studies. Which of ours are among them?
