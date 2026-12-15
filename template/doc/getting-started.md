# Getting started

This repository is a website plus a set of rules for building an evidence graph: a map of
research questions, the claims made about them, the findings that support or oppose each
claim, and the papers behind those findings. Nobody writes the conclusions. The site
calculates a rating for each claim from small recorded judgments, and anyone can trace a
rating back to the studies and checks behind it.

## What's where

| Path | What it is |
|---|---|
| `data/` | The graph: one JSON file per record. It starts empty, and the first record creates it |
| `site.json` | The site's title, intro text and the extra fields each finding has |
| `doc/field.md` | Your field's wording, examples and conventions, for people and agents |
| `vocabulary.json` | The link types (predicates) and the quality checks that ratings read |
| `AGENTS.md` | The full rules for adding data. Coding agents read it, and people can too |
| `src/` | The website (React and Vite). `src/model.ts` defines the record types |
| `tools/` | Scripts for validating, searching, importing references and more |
| `doc/` | This guide and the design notes: [ratings](ratings.md), [interface](interface.md), [searches](searches.md) |

## Make it yours

Do these before adding data:

1. **`site.json`.** `title` names the browser tab, `heading` and `intro` open the home
   page, `description` is for search engines and link previews, `topic` labels the map
   for screen readers, and `url` is where the site will live (leave it empty if you don't
   know yet).
2. **Finding fields.** `findingFields` lists extra details that every finding must record,
   such as `{ "key": "exposure", "label": "Exposure" }`. Each needs a value, or
   `"not reported"`. Choose them before the first finding: records are never edited, so
   adding or removing a field later means a new version of every finding.
3. **`doc/field.md`.** Fill in each section. Agents follow it, so concrete examples help
   most.
4. **`vocabulary.json`.** The checks under `checks` assume empirical studies with
   participants, such as "Were there enough people to detect the effect it looked for?".
   Keep the ones that fit your field, reword the rest, and add your own. `yes` and `no`
   say how much an answer moves a rating (see [ratings](ratings.md)).
5. **`public/favicon.svg`.** Swap in your own icon, if you like.
6. **`LICENSE`.** Keep the existing copyright line and add your own below it.

## Adding data

Ask your coding agent (Claude Code, Codex or another) to add a question, then a paper
that addresses it. It follows `AGENTS.md`. The first time, it adds an `agent/` record for
itself. Questions appear on the home page once they have a `card` (a short name, and
optionally a sketch). Mark the few questions that matter most with a `key-question`
assertion.

Every data commit has exactly one author, and that author must match the record's `by`
field. The git hook checks this locally and CI checks it again. Agents commit with
`tools/commit-data`. If you write data yourself, commit as yourself and add a `person/`
record for yourself first.

`npm run validate` checks all data. `npm run gaps` and `npm run wanted` list work that's
still open.

## Optional tools

- **Searches:** `tools/evidence-search.ts` searches Europe PMC (life sciences) or
  OpenAlex (every field). An `OPENALEX_API_KEY` gives you your own daily budget. See
  [searches](searches.md).
- **Similar questions:** `npm run suggest-links` needs [Ollama](https://ollama.com) and
  `ollama pull qwen3-embedding:0.6b`.
- **PDFs:** `pdftotext` and `pdftoppm` (poppler) for quotes and footprints, and
  `ocrmypdf` for scans. PDFs go in `inbox/`, which git ignores.

## Publishing

`npm run build` makes a static site in `dist/` that works from any path. `netlify.toml`
is set up for Netlify. Other static hosts work too.

## Updates from this template

To pull in later improvements, add the template as a remote:

```sh
git remote add template https://github.com/OWNER/diy-semantic-claims-graph.git
git fetch template
git merge template/main --allow-unrelated-histories   # the first time only needs the flag
```

Expect conflicts in the files you made your own, such as `README.md`, `site.json` and
`doc/field.md`: keep your version of those.
