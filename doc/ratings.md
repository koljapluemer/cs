# How ratings are calculated

Designed and built on 2026-12-14. The constants are at the top of `src/rate.ts`, and
`AGENTS.md` says how to record the judgments the ratings read. The check list itself is
in `vocabulary.json`.

## Goal

At any point, the graph shows a rating of each node, calculated from small recorded judgments:

| Node | Rating |
|---|---|
| Claim | Which way the evidence leans, and separately how much there is |
| Question | How many of its claims are settled, leaning, conflicting or open. Never one number |
| Paper, finding | A row of checks: yes, no, can't tell, unchecked. Never one score |

## Rules that everything below follows

- **Only local judgments are stored, each with a reason. Ratings are always calculated**,
  never written to `data/`, shown in words or bands (no percentages), and can be traced to
  what caused them. They react to "Leave out".
- **Signals go one way:** check → paper → finding → claim → question. A claim never affects
  how a paper looks.
- **Problems weaken evidence, they never reverse it.** A bad study moves a claim towards
  "we don't know", not towards "false".
- **Unchecked isn't clean.** It must look different from "yes", and weigh less.
- **Count independent studies**, not findings.
- Citations, `related-question` and `proposes` don't affect ratings.
- No scores for people, and no checks on them. Checks are about the work.
- No numeric effect sizes in the model: they would favour A/B tests over exploratory work.
  Numbers stay in a finding's `result` text and can inform a judgment there.

<!-- field-specific: tools/make-template.ts leaves this out -->
## Decisions made while planning

The user went through these on 2026-12-15. 4 and 5 stand for now, with possible
improvements in [issues/future-may.md](issues/future-may.md).
These weren't discussed with the user. Mention them when reporting back.

1. The 11 red flags are converted with superseding records, instead of code that reads them
   as "no". That needs no legacy code, and comments on them move along automatically.
2. A check is answered from the work itself. What we only know from another paper is
   `can't tell`, with that paper's quote. This affects both flags on Wienrich et al. (2022).
3. Link strength judges fit only, and checks judge execution, so no problem counts twice.
4. A pooled result only counts on claims that have no individual study.
5. Checks on publishers are shown but have no weight yet. The agreed weak effect, which fades
   once the paper itself is checked, can follow when there is a first case.
6. `finding.kind` defaults to `comparison`, so only about 12 findings need a new version.
<!-- /field-specific -->

## Calculation

**Weight of one finding on one claim** = strength × quality × reading

- Strength: weak 1, moderate 2, strong 4. Missing counts as weak, and adds a limit.
- Quality starts at 0.7 (unchecked), is multiplied per check, and is at most 1:
  - "yes": weak 1.1, moderate 1.25
  - "no": weak 0.8, moderate 0.6, strong 0.35, disqualifying 0
  - "can't tell" and unchecked: no change
  - Use the checks on the finding and its paper that apply to its kind. Each check counts once:
    if the paper and finding differ, the finding's answer wins.
- Reading: full text 1, abstract 0.7, another paper 0.4.

**One study:** average `for` and `against` over all its findings on the claim, where
inconclusive ones add 0 to both. So one favourable measure out of two counts half.

**Independence:**
- Studies whose papers are linked by `may-share-data-with`: only the heaviest one counts.
- Pooled findings are ignored if the claim has any individual study that counts. Otherwise only
  the heaviest pooled one counts, as one study.
- Evidence from claims linked by `narrows-claim` counts × 0.5 per step, with `via` set. If a
  study has several routes, only the most direct one counts.

**Judges who disagree:** different stances count as inconclusive, different strengths as the
lower one, different check answers as "can't tell". The site shows the disagreement.

**From studies to words.** F and A are the sums for and against, `p = (F + 1) / (F + A + 2)`,
`lean = (F − A) / (F + A)`, and n is how many studies have weight. The first match wins:

| State | When |
|---|---|
| can't be rated | `clear` or `can-lose` is "no" |
| proposed, untested / untested | no studies, with or without `proposes` |
| couldn't tell | F + A = 0 |
| conflicting | \|lean\| < 1/3 |
| settled | p is at least 0.9 on one side, n ≥ 3, and a repeatable search looked for the opposite |
| mostly | p is at least 0.8 on one side, n ≥ 2, and any search looked for the opposite |
| leans | everything else |

- "The opposite" depends on the side: a claim that leans against needs a search for
  `evidence for`. `anything` doesn't count.
- Amount, from F + A: 0 none, below 1 barely any, below 4 little, below 10 some, otherwise much.
- Always show state and amount together: "Leans for · little evidence, 1 study".

