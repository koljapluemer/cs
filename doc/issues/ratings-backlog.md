# Judgments the ratings still miss

**Status:** the ratings are built ([../ratings.md](../ratings.md)) and the virtual nose
question was done completely as a trial. Most other questions still lack the judgments the
ratings read, so their ratings mostly show limits. One question at a time, each as its own
data commit.

`npm run gaps` lists most of this live: links without a strength (48 on 2026-12-15),
claims without an origin, and claims without a search for the opposite. Below is only
what it doesn't list.

- **Links:** while adding strengths, look for "not significant" counted as `opposes`.
- **Finding kinds:** probably `association`: `arcioni-2019-baseline-sway`, both
  `widdowson-2021-sway`, `stanney-2020-ipd-recovery`, `teixeira-2022-unexpected-vection`.
  Check `kourtesis-2023-internal-consistency`, which compares questionnaires, not conditions.
- **Preregistered:** add the check for `nie-2025` and `nie-2026-path-integration`. Leave
  "not reported" unchecked until someone looks.
- **Caveats:** turn into checks or open checks where they fit. The dropout caveats (Doty,
  Kelly 2026, Qi) fit `dropouts-accounted`. `kim-rhiu-2026-field-of-view-caveat` becomes an
  open check with `also: paper/kelly-2025`. Kelly et al. (2026) needs an open check about
  participants shared with two other studies.
- **Claim checks:** each claim needs `clear`, `can-lose` and `fair`. Suspects: claims with
  "can", which one study nearly proves and none can refute, and claims that repeat one
  study's result. Connect those with `narrows-claim` (none exist yet), adding a broader
  claim where it's missing.
- **Pools:** no `pools` link exists yet. Which of our studies do Kim and Rhiu (2026),
  Van Gemert et al. (2024), Saredakis et al. (2020) and Nie et al. (2026, washout) pool?
  Kim and Rhiu don't name theirs in the abstract and are paywalled.
- **Code, once the links have strengths:** stop using `flags` in `vocabulary.json` and the
  `flag` rule in `src/model.ts` (old records must still parse), and have the validator
  reject a current `supports` or `opposes` without a `strength`.
