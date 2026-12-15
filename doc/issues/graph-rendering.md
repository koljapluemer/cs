# Graph rendering

**Status:** open, written on 2026-12-15 after conflicts became lines, plain links got
icons, and problems and caveats started stacking under their card.

## Decided: one layout, in columns

Columns still suit the evidence: question → claims → findings → papers → venues and
institutions, read from left to right. Claims keep their order when they unfold, and
lines bend through the gaps between columns. A force-directed or radial layout would
lose that order and move cards every time something unfolds.

Don't make the layout selectable. Every layout has to handle the pills, folding, the
bending lines, fitting the view and the state in the URL, so a second one doubles the
cost of each change, and readers rarely switch. A different *view* is another matter
when it answers another question, such as one centred on a paper: see
[paper-pages.md](paper-pages.md).

Notes on a card (problems, caveats, open checks, possible explanations) aren't part of
the chain, so they stay out of the columns: `layout` in `src/graph.ts` gives a card the
height of itself plus its notes, then stacks the notes under it.

## Open

- **Notes about several records.** A note with `also` stacks under its first record and
  draws ordinary lines to the others, which can run back up the page. There are only a
  few, for example the open check on whether Wienrich et al. (2018) and (2022) share
  participants. Maybe stack it under the record nearest to the middle of the others.
- **Tall stacks shift the lines.** The layout centres the incoming lines on the whole
  stack, not on the card at its top, so lines into a card with many notes bend more than
  they need to. ELK ports fixed near the top of the card might fix it.
- **"Problems and open checks" shows them all at once.** Since they stack, this no
  longer tangles, but a question like the virtual nose one becomes very long. Consider
  opening them only under unfolded claims, or leaving the switch off and relying on the
  pills.
- **Fitting the view makes cards unreadable.** On a medium question with one claim
  unfolded, everything fits but nothing can be read. Fit to the unfolded claim and its
  findings instead, like the item in [smaller-things.md](smaller-things.md).
- **Pills overlap neighbours when zoomed out.** They scale up to 1.6 times so that they
  stay clickable, and then cover the cards next to them.
- **Link icons look alike when small.** The icons for "published in" and "an author's
  institution" mostly say "there is a link" at normal zoom. Check whether they help, or
  only show them above some zoom.
- **Caveats and possible explanations have no labels.** None of the 23 caveats or 5
  possible explanations has one, so their cards show the first 3 lines of the reason,
  which often starts mid-argument. Adding short labels is data work, and "every record
  must make sense on its own" already asks for it.

## Where

`src/graph.ts` (`build`, `layout`), `src/QuestionPage.tsx` (`Card`, the edge types),
`src/BendingEdge.tsx`, `src/CardActions.tsx`, `src/style.css`.
