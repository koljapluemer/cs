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

Decided on 2026-12-15:

- **No switch for problems and open checks.** They open from their card's pill only, so a
  long question doesn't fill with every note at once.
- **A note about several records** stacks under the first of them, with ordinary lines to
  the others, even where those run back up the page. There are only a few.
- **Lines meet the card, not its stack.** Each laid-out card has fixed ELK ports halfway
  down the card itself.
  <!-- field-specific -->
  On the virtual nose question with every note open, this made 6 of 14 lines from
  findings to papers straight instead of 2.
  <!-- /field-specific -->
- **Fitting the view stops at a readable zoom** (`READABLE` in `src/useLayout.ts`). Once
  claims are unfolded, it fits them and their findings. Too wide starts at the left, too
  tall stays centred, so an unfolded claim stays beside the middle of its findings.
