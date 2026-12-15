# Interface decisions

## Principles the user set

- Conclusions should emerge from looking at the graph. Nobody writes them down.
- Details sit at the card, and evidence unfolds in place instead of "going elsewhere".
- Only buttons react to clicks, not cards: a button row on hover, and pills outside the
  right edge to unfold more.
- Colour never says anything alone (`src/icons.tsx`, `src/style.css`).

## One layout, in columns

Decided on 2026-12-15. Columns suit the evidence: question → claims → findings → papers →
venues and institutions, read from left to right. Claims keep their order when they unfold,
and lines bend through the gaps between columns. A force-directed or radial layout would
lose that order and move cards every time something unfolds.

The layout isn't selectable. Every layout has to handle the pills, folding, the bending
lines, fitting the view and the state in the URL, so a second one doubles the cost of each
change, and readers rarely switch. A different *view* is another matter when it answers
another question, such as one centred on a paper.

Notes on a card (problems, caveats, open checks, possible explanations) aren't part of the
chain, so they stay out of the columns: `layout` in `src/graph.ts` gives a card the height
of itself plus its notes, then stacks the notes under it.
