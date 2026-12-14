# Red flags, caveats and open checks as one family

**Status:** the user raised the idea of a first-class node for open questions, caveats
and problems that can be attached to any other node. The design below is a proposal.
They haven't agreed to it, and want to look at it separately.

## Why

Red flags and caveats are already nodes: assertions about another record, drawn as
cards when a pill is unfolded. But:

- They have one target. `caveat-wienrich-same-data` is about two papers and hangs on one.
- Nothing separates "this is a limitation" from "someone should check this". At least
  two caveats are hidden tasks ("until someone compares them …"):
  `caveat-wienrich-same-data` and `kim-rhiu-2026-field-of-view-caveat`.
- They have no label, so cards show a long reason cut off after four lines.
- Problems with a stance (why a finding supports a claim) are easy to miss, because a
  stance is drawn as a line. The same goes for problems with another red flag.

## Proposal

Three kinds that look and work the same, but stay distinct:

| Kind | Says |
|---|---|
| `red-flag` | A checkable fact counts against this |
| `caveat` | This limits what you can conclude |
| `needs-check` (new) | We don't know yet, and it matters |

- Extend `assertion` rather than add a record type: it can already be about any record,
  carry quotes, and be endorsed or disputed.
- Allow several subjects, drawn as one card with a line to each.
- Add a short label that makes sense on its own.
- An open check says what would settle it and what that would change. A `settles`
  assertion records the answer, so question and outcome both stay visible.
- `npm run open-checks` lists the unsettled ones.
- Only red flags can be used to leave out evidence. A suspicion must never count as one.

Against clutter: attach to the narrowest record it applies to, and say what it changes
for the reader. "Small sample" alone isn't enough.

## Open questions

- Should `settles` replace retracting an open check, or go with it?
- Is `contradicts` part of the family? It is also a problem attached to two records.
- How does the header switch "Red flags and caveats" change?

## Where

`vocabulary.json`, `src/model.ts` (`assertion`, `references`, `currentRecords`),
`src/graph.ts` (`comments` in `build`, `commentsOf`), `src/lens.ts`,
`src/QuestionPage.tsx`, `src/Details.tsx`, `AGENTS.md`. Old records stay valid.
