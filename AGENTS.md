# Cybersickness evidence graph

An interactive, growing meta-analysis of cybersickness and its prevention.

## Setup

Once per clone: `npm install` and `git config core.hooksPath .githooks`

- `npm run dev`: the site
- `npm run validate`: check all data
- `npm run build`: type-check and build

## Data model

Each file in `data/` is one record. Its ID is its path, e.g. `paper/yip-2024`.
`src/model.ts` defines the record types. `vocabulary.json` defines the
predicates and red flags; add to it when nothing fits.

- Anything that needs judgment is an `assertion`, with a reason. It can be about
  any record, including another assertion.
- Records are never edited or deleted. To correct one, add a record with
  `supersedes`, or an assertion with the predicate `retracts`.
- `by` is who made the record: an `agent/...` or `person/...` record. It must
  match the git author.
- Write `"not reported"` when a paper doesn't say. Never guess.

## Adding a paper

- Read the full text if you can, and set `read` and `readFrom` honestly.
- Quote the source word for word, with a locator. Then check the quotes against
  the extracted text: `node tools/check-quotes.ts paper/ID text.txt`
- Give findings from the same participants the same `study`.
- Red flags are checkable facts about the work, not opinions about people.
- Don't commit papers, only DOIs and short quotes.

## Authorship of data

All entities and assertions live in `data/`, and nothing else does. The git
author of a data commit is whoever produced the data, human or agent. The
committer is whoever ran the commit.

- Commit `data/` separately from everything else.
- One author per commit. Corrections by someone else are a separate commit.
- Never amend data commits. The hook can't check amends, but CI will reject them
  if the author or files end up wrong.
- Agents: stage the files, then commit with your own tool name and exact model ID:

  `tools/commit-data --agent claude-code --model claude-opus-5-5 -m "..."`

  Don't add a `Co-Authored-By` trailer to these commits; you are the author.
- Agents: never use `--human` unless the user wrote the data themselves.

Code and everything else outside `data/` is committed normally, with no special
rules.
