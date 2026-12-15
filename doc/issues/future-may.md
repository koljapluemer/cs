# Maybe, later

Not problems: larger redesigns and extensions worth considering. Nothing here is agreed in
detail. Move an item to its own issue once someone decides to build it.

## Paper pages

Give a paper its own page, opened with the same "Open on its own" button as questions: the
paper in the middle, its findings and claims across all questions, and the papers it is
linked to. Much of this is already in the paper's details (other questions with evidence,
"Cites", "Cited by", "Same authors", links between papers). Check first what a page would
add. It is a different *view*, not a second layout: see [../interface.md](../interface.md).

## One continuous graph

Homepage and question pages could merge, now that questions unfold in place. The homepage
has its own layout, so first see how unfolding feels.

## Drawing links between papers

`pools`, `replicates`, `responds-to` and `may-share-data-with` are recorded and listed in
the paper's details (`src/PaperLinks.tsx`), but not drawn. Draw them whenever both papers
are visible, with a small icon, so they look different from citations.

## A place for reviews

Ang and Quarles (2023) sort 88 papers on reducing cybersickness into a taxonomy. Reviews
like it answer no question, so they hang in no graph and are only reachable through
citations. One idea: a "Reviews" list in a question's details, which doubles as a reading
list for studies we don't have.

## Testing the ratings

Needs the ratings to have settled first.

- **Blind second judgments.** A second judge answers the same check or link before seeing
  the first answer, and the site shows disagreement. If judges keep disagreeing on one
  claim, its wording is probably vague. So far two AI agents made all judgments, so some
  second judgments should come from people. To solve: hiding the first answer from a judge
  who can read the whole repo, and recording that a judgment was blind.
- **Stability test.** Recalculate each rating with other weights, and without each study in
  turn. Show it as fragile if it flips. A claim resting on one study (24 of 36 on
  2026-12-14) shows "rests on one study" instead. The same run shows each study's
  influence, and so what is most worth checking.
- **Reality check.** Before reading a new study's results, record what the graph predicts,
  then compare. The only test of whether the ratings are right rather than consistent.
  Record it after the methods, before results or abstract. To solve: what a prediction
  record holds, and how to score one made in words.

## Rating rules to revisit

- **Pooled results only count on claims without an individual study.** Once `pools` links
  exist (`npm run gaps` lists the pooled findings without them), a pooled result could also
  count for the studies it pools that aren't recorded here. This matters: since five pooled
  findings got `kind: "pooled"` on 2026-12-15, "Narrowing the field of view during virtual
  movement reduces cybersickness" is conflicting rather than leaning for, because Kim and
  Rhiu's (2026) meta-analysis no longer counts.
- **Checks on publishers have no weight.** The agreed weak effect, which fades once the paper
  itself is checked, needs a first case: no `sound-publisher` check is recorded yet.

## Finding newer papers

A script that finds new papers citing ours, as `npm run often-cited` does for what ours
cite.
