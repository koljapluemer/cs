# Graph rendering

**Status:** open. The layout itself is decided, see [../interface.md](../interface.md).

- **Fitting the view makes cards unreadable.** On a medium question with one claim
  unfolded, everything fits but nothing can be read. "Show all findings" has the same
  problem on big questions such as prevention, and connected questions can start below the
  window, because fitting ten of them made everything too small. Fit to the unfolded claim
  and its findings instead.
- **"Problems and open checks" shows them all at once.** Since they stack, this no longer
  tangles, but a question like the virtual nose one becomes very long. Consider opening
  them only under unfolded claims, or leaving the switch off and relying on the pills.
- **Notes about several records.** A note with `also` stacks under its first record and
  draws ordinary lines to the others, which can run back up the page, for example the open
  check on whether Wienrich et al. (2018) and (2022) share participants. Maybe stack it
  under the record nearest to the middle of the others.
- **Tall stacks shift the lines.** The layout centres incoming lines on the whole stack,
  not the card at its top, so lines into a card with many notes bend more than needed. ELK
  ports fixed near the top of the card might fix it.
- **Caveats and possible explanations have no labels.** None of the 23 caveats or 5
  possible explanations has one, so their cards show the first 3 lines of the reason,
  which often starts mid-argument. This is data work.

Where: `src/graph.ts` (`build`, `layout`), `src/QuestionPage.tsx` (`Card`, the edge
types), `src/BendingEdge.tsx`, `src/CardActions.tsx`, `src/style.css`.
