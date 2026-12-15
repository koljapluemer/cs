# Two-minute fixes

Small, open, and needing no decision. Delete a line in the commit that does it.

- **Pooled findings still count as studies.** `src/graph.ts` only leaves out findings
  with `kind: "pooled"`, and these five lack it: `kim-rhiu-2026-field-of-view`,
  `kim-rhiu-2026-measures`, `van-gemert-2024-walking-v2`, `saredakis-2020-dropouts-v2`,
  `nie-2026-short-washout-v2`. Supersede each with `kind: "pooled"`.
- **Missing reference lists.** Rerun `node tools/references.ts --by agent/… paper/johnson-2026
  paper/josupeit-2023 paper/nie-2026-path-integration paper/wang-ujike-2025`; nothing was
  public on 2026-12-14.
- **Pills cover their neighbours when zoomed out.** `.pills` in `src/style.css` scales up to
  1.6. Lower the cap and check that they stay clickable.
- **Link icons look alike when small.** "Published in" and "an author's institution"
  (`RELATION_WORDS` in `src/QuestionPage.tsx`) only say "there is a link" at normal zoom.
  Hide the icons below some zoom.
- **Validator still accepts old-style judgments.** Reject current (not superseded or
  retracted) assertions with `red-flag` or `confidence` in `tools/validate.ts`. All 11 red
  flags are already superseded.
