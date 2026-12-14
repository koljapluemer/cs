# Evidence ratings: checks, searches and calculated ratings

**Status:** steps 1–5 implemented on 2026-12-14. The virtual-nose trial is at the review
point before the remaining questions. It replaces the proposal in
[problem-nodes.md](problem-nodes.md), and covers the counting part of
[pooled-results.md](pooled-results.md) and the data part of [paper-links.md](paper-links.md).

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

## Decisions made while writing this plan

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

## 1. Data model

`src/model.ts` and `vocabulary.json`. Everything here is additive, so old records still parse.

### Checks

An assertion with `predicate: "check"`, and two new optional fields on `assertion`:

```json
{
  "predicate": "check",
  "subject": "finding/johnson-2026-focus-conflict-v2",
  "check": "free-of-confounds",
  "answer": "no",
  "reason": "…",
  "evidence": [{ "source": "paper/…", "quote": "…", "locator": "…" }]
}
```

`answer` is `yes`, `no` or `can't tell`. Unchecked means that no record exists. The list goes
into `vocabulary.json` as `checks`, in display order. Every check is worded so that "yes" is
the good answer. `kinds` limits it to kinds of findings; without it, it applies to all.

| Key | Question | On | Kinds | yes | no |
|---|---|---|---|---|---|
| `not-retracted` | Does the publisher still stand by the paper? | paper | | none | disqualifying |
| `preregistered` | Was the analysis planned in public beforehand, and followed? | paper | | moderate | none |
| `open-data` | Can anyone get the data? | paper | | weak | none |
| `no-stake` | Are the authors free of a financial stake in the result? | paper | | none | weak |
| `consistent-reporting` | Is the paper free of contradictions that don't touch the key results? | paper | | none | weak |
| `conclusions-match` | Do the conclusions stay within the results? | paper | | none | weak |
| `numbers-agree` | Do the numbers behind this result agree with each other? | paper, finding | | weak | strong |
| `free-of-confounds` | Did the conditions differ only in what was being tested? | paper, finding | comparison | moderate | strong |
| `free-of-carryover` | Could earlier conditions not affect later ones? | paper, finding | comparison | weak | moderate |
| `analysis-justified` | Are unusual choices in the analysis explained? | paper, finding | | weak | moderate |
| `enough-people` | Were there enough people to detect the effect it looked for? | paper, finding | comparison, association | weak | weak |
| `effect-size-reported` | Does it say how big the effect is, and how certain? | paper, finding | comparison, association, pooled | none | weak |
| `varied-participants` | Were participants varied enough to say something about VR users in general? | paper, finding | | weak | weak |
| `dropouts-accounted` | Did most participants finish, and are the others accounted for? | paper, finding | comparison, association, qualitative | weak | weak |
| `grounded` | Are the interpretations backed by quotes or observations that readers can see? | paper, finding | qualitative | moderate | strong |
| `looked-for-exceptions` | Did they look for cases that don't fit their explanation? | paper, finding | qualitative | moderate | moderate |
| `search-explained` | Does it say how studies were searched for and chosen? | paper, finding | pooled | weak | moderate |
| `sound-publisher` | Is the publisher free of documented problems with its peer review? | org, venue | | none | none |
| `clear` | Would two people agree on which findings support it? | claim | | | |
| `can-lose` | Could a realistic study count against it? | claim | | | |
| `fair` | Does it leave the right impression? | claim | | | |

- A between-groups study answers `free-of-carryover` with "yes".
- Put a check on the finding if it is about one result, on the paper if it applies to all.
- Claim checks have no weights. They never affect how true a claim looks: `clear` or
  `can-lose` answered "no" makes the rating "can't be rated", `fair` answered "no" adds a notice.
- Each check also needs a short `label` for lists, such as "Free of confounds", and a `problem`
  for when the answer is "no", such as "Confound". Reuse the texts of the old `flags`.

### Links

| Predicate | From → to | Meaning |
|---|---|---|
| `proposes` | paper → claim, question | Had the idea. Needs `evidence` |
| `narrows-claim` | claim → claim | Is a case of the broader claim, so evidence for or against it also counts there, weaker |
| `pools` | paper → paper | A meta-analysis includes this study |
| `replicates` | paper → paper | |
| `responds-to` | paper → paper | |
| `may-share-data-with` | paper → paper | Until settled, count them as one study |
| `open-check` | any | We don't know yet, and it matters |
| `settles` | any → assertion | The answer to an `open-check`, which stays visible |

- `supports`, `opposes`, `inconclusive-on` get an optional `strength`: `weak`, `moderate` or
  `strong`. No other predicate may have one.
  - It answers: *if this study was carried out perfectly, how much could a study like this
    show about this claim?* Consider the measure, the comparison, the exposure and the kind of
    study. Leave out everything that has its own check, including the participants.
  - Interviews can be strong evidence that some people feel worse when teleporting, and weak
    evidence that teleporting is better on average. A tidy test of the wrong thing is weak.
  - `opposes` only if the study would probably have shown the effect, and didn't, or showed the
    opposite. Otherwise `inconclusive-on`, which needs no strength.
- `open-check` and `caveat` may have `also`: a list of further records they are about.
  `open-check` needs a `label` that makes sense on its own. Its `reason` says what would settle
  it, and what that would change.

### Other records

- **`search`**, a new type, in `data/search/`:

  ```ts
  search: z.strictObject({
    ...base,
    about: id, // claim or question
    lookedFor: z.enum(['anything', 'evidence for', 'evidence against', 'unpublished']),
    where: z.array(z.string()).min(1),
    query: z.string(),
    repeatable: z.boolean(), // false for an AI's web search
    results: orNotReported(z.int().nonnegative()),
    screened: z.int().nonnegative(),
    added: z.array(id), // papers
    leftOut: z.array(z.strictObject({ work: z.string(), title: z.string(), reason: z.string() })), // a DOI or URL
    note: z.string().optional(),
  })
  ```

  `leftOut` lists what looked relevant from its title but wasn't added. The rest of `screened`
  was plainly off topic. Searches that found nothing are just as worth recording.
- **`finding`**: `comparison` and `measure` become optional. New optional `kind`: `comparison`
  (the default), `association`, `qualitative` or `pooled`.
- **`claim`**: new optional `origin`: `"worded by us"`, or `{ quote, locator, source }` for one
  of our papers, or `{ quote, locator, url }`. Missing means not recorded.
- **`paper.preregistered`** becomes optional and is no longer shown.

### Also update

- `references()`: `also`, `origin.source`, `search.about`, `search.added`.
- `currentRecords()`: point the same fields to the newest version.
- `assertionProblems()`: the new fields only on the predicates above; `check` needs a known
  check, an answer and an allowed subject type; `proposes` needs evidence. Drop the `flag` rule
  only in step 6.
- `tools/validate.ts`:
  - one live check per subject, check and `by`; one live stance per finding, claim and `by`
  - no loops in `narrows-claim`: generalise `leadsTo`
  - `screened` isn't more than `results`; `added` and `leftOut` together aren't more than `screened`
- `labelOf` in `store.ts` for `search` and `open-check`, and icons for everything new.

**Done when** `npm run validate` and `npm run build` pass with no data changed.

## 2. Calculating the ratings

A new `src/rate.ts`. It must not import `store.ts`, which only works in Vite, so that tools and
tests can use it too. It takes the current records, plus `counts(record)` for what is left out.
All constants sit at the top of this file, with a comment that they are our choice.

```ts
export type State = "can't be rated" | 'proposed, untested' | 'untested' | "couldn't tell" | 'conflicting' | 'leans' | 'mostly' | 'settled'
export type Rating = {
  state: State
  side?: 'for' | 'against'
  amount: 'none' | 'barely any' | 'little' | 'some' | 'much'
  for: number; against: number
  studies: { study: string; for: number; against: number; via?: string; ignored?: string; steps: string[] }[]
  limits: string[] // why it isn't rated higher, e.g. "Nobody has searched for evidence against it"
}
export function rateClaim(claimId: string, graph: Graph): Rating
export function rateQuestion(claimIds: string[], graph: Graph): Record<State, number>
```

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

**Tests:** `src/rate.test.ts` with `node:test` and small made-up records, run by `npm test`, and
added to `.github/workflows/check.yml`. At least:
- no evidence, and strong evidence on both sides, give different results
- a "no" on a study only shrinks that study's own weight: with evidence on one side, the claim
  moves towards the middle and never past it
- two findings from one study don't count as two studies
- pooled, `may-share-data-with`, `narrows-claim` and left-out evidence
- one study can never get beyond "leans", and no claim beyond it without a search

**Reference run:** a throwaway version on the data of 2026-12-14, with every strength set to
moderate and ignoring the search rule, gave: 21 lean for, 3 lean against, 2 mostly for, 2
conflicting, 7 couldn't tell, 1 untested. Setting all strengths to weak instead changed the state
of 2 of the 36 claims, and setting them all to strong changed 3. Expect a similar picture, but
with nothing above "leans" until there are searches.

**A tool:** `npm run ratings` prints every claim with its state, amount and limits.
`npm run gaps` lists unsettled open checks, claims without a search for the opposite or with one
older than two years, links without a strength, and claims without an origin.

## 3. The site

Read "Principles the user set for the interface" in [issues/README.md](README.md) first. Also keep the
rule in `src/icons.tsx` and `src/style.css` that colour never says anything alone.

- **Row of checks**, a new `src/CheckMarks.tsx`, on paper and finding cards and in their details.
  One mark per check that applies, always in vocabulary order: filled for yes, crossed for no,
  half for can't tell, hollow for unchecked. Only a "no" with a weight gets the flag colour.
  Hovering shows the question, answer and reason. It isn't clickable.
- **Checks in details** (`Details.tsx`): question, answer, reason, quotes and judge. Unchecked
  ones in a closed list. Replaces the "Preregistered" row.
- **Claim cards** (`QuestionPage.tsx`): the rating in words under the dots, with a small track
  from against to for. A band on it is centred on p with a half-width of
  `sqrt(p(1 − p) / (F + A + 3))`, so it is wide without evidence and narrow in the middle when
  much evidence conflicts. No band if it can't be rated. Give it a text alternative.
- **Claim details:** what each study contributed and why (`steps`), the limits, origin, broader
  and narrower claims, who proposed it, and the searches with what was left out.
- **Question details and question page:** a bar of how many claims are in each state, with words.
  Count each claim under the question and its narrower questions once.
- **Homepage:** a claim that is "proposed, untested" is an opportunity, not a weak claim. Show it
  on its question's card, most prominently under a key question or anything narrower. `ClaimDots`
  now hides claims without studies.
- **Dots** (`StudyDots.tsx`, `studiesOn`): the pennant now means a "no" with a weight. Pooled
  findings get their own shape and leave the counts in `studiesOn` and `studiesUnder`. Claims with
  only pooled results say "Only pooled results" instead of "No studies yet". Update the legend.
- **Cards for problems** (`graph.ts`: `build`, `COMMENTS`, `flagCount`): draw "no" with a weight,
  judges who disagree, caveats and unsettled open checks. One card per assertion, with a line to
  every record in `also` that is visible. Other answers only show in details. Rename the switch
  "Red flags and caveats" to "Problems and open checks".
- **Link strength:** in the details of the link, and as three line widths.
- **Links between papers:** list them in `PaperLinks.tsx`, separate from citations. Drawing them
  in the graph stays in [paper-links.md](paper-links.md).
- **People:** their details show how often each check was "yes" or "no" on their papers, as counts
  without any score.
- **Leave out** (`lens.ts`): the field `flag` becomes `check`, and matches a "no" only, never
  "can't tell" or an open check. Old links with `without=flag:…` lose that filter, which is fine.

Look at every change in light and dark, with the virtual nose and the prevention question, and
at a claim with no studies. Use the `run` skill or the browser.

## 4. Convert the red flags

Do this right after step 3 and before pushing, because the new site no longer shows red flags.
Each new record supersedes the old one, is named after it plus `-v2`, and keeps its quotes.

| Old record | Check | Subject | Answer |
|---|---|---|---|
| `flag-wienrich-2022-one-tailed` | `analysis-justified` | the finding | can't tell |
| `flag-wienrich-2022-power` | `enough-people` | the finding | can't tell |
| `flag-josupeit-2023-effect-size` | `effect-size-reported` | the paper | no |
| `flag-josupeit-2023-recruited` | `consistent-reporting` | the paper | no, naming both contradictions |
| `flag-josupeit-2023-statistic` | | | retract, merged into the one above |
| `flag-katsigiannis-2018-carryover` | `free-of-carryover` | the paper | no |
| `flag-katsigiannis-2018-sample` | `varied-participants` | the paper | no |
| `flag-wang-2023-overstated` | `conclusions-match` | the paper | no |
| `flag-wang-2023-refresh` | `free-of-confounds` | the paper | no |
| `fernandes-2016-inconsistent-test` | `numbers-agree` | the finding | no |
| `johnson-2026-unmatched-baseline` | `free-of-confounds` | the finding | no |

Then retract `caveat-wienrich-2022-one-tailed` and `caveat-wienrich-2022-power`: "can't tell" now
says the same.

## 5. Trial: the virtual nose, done completely

`question/virtual-nose-v2`, with three claims and five papers. Yip et al. (2024) and Josupeit et
al. (2023) are free to read. Both papers by Wienrich et al. are paywalled, and Whittinghill et
al. (2015) has no written report, so most of their checks stay unchecked.

1. Read the two open papers again, add `reading` records, and answer every check that applies,
   with quotes. Run `tools/check-quotes.ts`. Yip et al.: `preregistered` needs "and followed".
2. Judge all 8 links from findings to claims again, with a strength. Think hardest about
   Josupeit et al.: its current reason says that sickness stayed low in both groups, "which
   leaves little room to see a benefit". Under the new rule that may be inconclusive.
3. Supersede `caveat-wienrich-same-data` with `may-share-data-with` between the two papers.
4. Give the three claims an `origin` and the three claim checks. Add `narrows-claim` only where
   it's true: that a nose must be salient isn't a case of the nose working.
5. Add `proposes` for whoever had the idea, as far as the papers we can read show it.
6. Search for evidence for and against the main claim in OpenAlex, and for unpublished studies in
   OSF registrations. Record all of it, including what was left out. Add papers found, following
   `AGENTS.md`, or list them in `npm run wanted` if they can't be read.
7. Look at the result. The main claim should come out around "leans against". If it doesn't,
   find out which judgment causes that before touching a constant, and never tune constants to
   get the answer you expect.

**Stop here and show the user:** the rating with its trace, screenshots, how long one question
takes, and what felt wrong. Continue only after they agree.

## 6. The remaining questions

One question at a time, each as its own data commit.

- **Links:** judge all others again with a strength. There are 64 in total. Look for "not
  significant" counted as `opposes`.
- **Findings:** new versions with a `kind` where it isn't `comparison`. Pooled: both by
  `kim-rhiu-2026`, `van-gemert-2024-walking`, `saredakis-2020-dropouts`,
  `nie-2026-short-washout`. Probably association: `arcioni-2019-baseline-sway`, both
  `widdowson-2021-sway`, `stanney-2020-ipd-recovery`, `teixeira-2022-unexpected-vection`. Check
  `kourtesis-2023-internal-consistency`, which compares questionnaires and not conditions.
- **Preregistered:** add the check for the other two papers with `true`: `nie-2025` and
  `nie-2026-path-integration`. Don't convert "not reported" in bulk: it stays unchecked until
  someone looks.
- **Caveats:** turn into checks or open checks where they fit, and keep the rest.
  `kim-rhiu-2026-field-of-view-caveat` becomes an open check with `also: paper/kelly-2025`. The
  ones about dropouts (Doty, Kelly 2026, Qi) fit `dropouts-accounted`. Kelly et al. (2026) also
  needs an open check about participants shared with two other studies.
- **Claims:** give each an origin and the three checks. If we worded it and the wording is the
  problem, supersede it. Flag it only if people really make the claim. Suspects: claims with
  "can", which one study nearly proves and none can refute, and claims that repeat one study's
  result. Connect those with `narrows-claim`, adding a broader claim if it's missing.
- **Searches:** for the opposite of each claim, starting with those under key questions.
- **Clean up the code:** remove `flags` and the `flag` field's rule from use. As with
  `interpretation`, keep what old records need to parse, and let the validator reject current
  records with `red-flag` or `confidence`, or a `supports` or `opposes` without a `strength`.

## 7. Documentation

Update `AGENTS.md` in the same commit as the code it describes: checks and when to use each
answer, strength, when to use `opposes`, the new links, searches, origins, claims that can lose,
flag or fix, and ratings as something never to write down. Change "Red flags are checkable facts
…" to cover checks. Add the new npm scripts to the list at the top.

When finished, delete this file and `problem-nodes.md`. Remove what is done from
`pooled-results.md` and `paper-links.md`, and keep the rest: the place for reviews, and
drawing links between papers. [testing-the-ratings.md](testing-the-ratings.md) comes next.

## Not part of this

- Blind second judgments, the stability test and the reality check:
  [testing-the-ratings.md](testing-the-ratings.md).
- How much each study influences a rating: belongs to the stability test.
- A script that finds newer papers citing ours. Useful, and independent of all this.

## Commits

Follow "Authorship of data" in `AGENTS.md`: `data/` always on its own, through
`tools/commit-data`. Suggested order: model (1), calculation with tests (2), site (3), flags (4),
then one data commit per question. Run `npm run validate`, `npm test` and `npm run build` before
each.
