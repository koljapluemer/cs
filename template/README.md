# DIY semantic claims graph

A website that grows into a living meta-analysis of a research field. You and your AI
agents add papers, findings, claims and checks as small JSON files. The site rates each
claim from them, and every rating traces back to the studies behind it.

<!-- example -->
Example: the [Cybersickness Evidence Graph](https://cs.koljasam.com/), built from
[this repository](https://github.com/koljapluemer/cs).
<!-- /example -->

## Get started

1. Click **Use this template** on GitHub, then clone your new repository.
2. With Node 26: `npm install` and `git config core.hooksPath .githooks`
3. Describe your field in `site.json` and `doc/field.md`.
4. `npm run dev` shows the site.
5. Ask your coding agent to add a first question and a paper. It follows `AGENTS.md`.

More in [doc/getting-started.md](doc/getting-started.md).

Code: [MIT](LICENSE). Data: CC0, see [licensing](doc/licensing.md).
