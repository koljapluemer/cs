# Two-minute fixes

Small, open, and needing no decision. Delete a line in the commit that does it. Data work
that a script can find is listed by `npm run gaps` instead: strengths, origins, claim checks,
searches, labels, pools links and unchecked preregistrations.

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
- **Finding kinds.** Probably `association`, so supersede with a `kind`:
  `arcioni-2019-baseline-sway`, both `widdowson-2021-sway`, `stanney-2020-ipd-recovery`,
  `teixeira-2022-unexpected-vection`. `kourtesis-2023-internal-consistency` compares
  questionnaires, not conditions: check which kind fits.
- **Dropout caveats.** The caveats on Doty et al. (2025), Kelly et al. (2026) and Qi et al.
  (2024) may fit the check `dropouts-accounted`. Answer it when someone reads those papers
  for their strengths anyway.
- **Once no link lacks a strength:** stop using `flags` in `vocabulary.json` and the `flag`
  rule in `src/model.ts` (old records must still parse), and have the validator reject a
  current `supports` or `opposes` without a `strength`.
