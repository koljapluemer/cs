# Testing the ratings

**Status:** for later, agreed in outline. Needs the ratings first: scores calculated from
the judgments in the graph, such as which way the evidence on a claim leans, and how much
there is.

## Blind second judgments

A second judge answers the same check, or judges the same link from a finding to a claim,
before seeing the first answer. Endorsing afterwards invites agreement.

- Show where judges disagree. If they keep disagreeing on the links to one claim, its
  wording is probably vague.
- So far, two AI agents made all judgments. A different model helps, but may share blind
  spots, so some second judgments should come from people.
- To solve: how to hide the first answer from a judge who can read the whole repo, and
  how to record that a judgment was blind.

## Stability test

Recalculate each rating with different weights, and without each study in turn. If it
flips, show it as fragile.

- The weights are our choice, so a rating that depends on their exact values means little.
- 24 of 36 claims rest on one study (2026-12-14). Leaving that one out always empties the
  claim, so show "rests on one study" rather than "fragile".
- The same calculation shows each study's influence, and so what is most worth checking.

## Reality check

Before reading a new study's results, record what the graph predicts. Then compare.
This is the only one of the three that tests whether the ratings are right, not just
consistent.

- Record the prediction after reading the methods, but before the results or abstract.
- Predictions can't be made afterwards, so start as soon as there are ratings.
- To solve: what a prediction record holds, and how to score one made in words.
