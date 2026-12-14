# Cybersickness evidence graph

An interactive, growing meta-analysis of cybersickness and its prevention.

## Setup

Once per clone: `git config core.hooksPath .githooks`

## Authorship of data

All entities and assertions live in `data/`, and nothing else does. The git
author of a data commit is whoever produced the data, human or agent. The
committer is whoever ran the commit.

- Commit `data/` separately from everything else.
- One author per commit. Corrections by someone else are a separate commit.
- Never amend data commits; the hook cannot check amends. Add a new commit.
- Agents: stage the files, then commit with your own tool name and exact model ID:

  `tools/commit-data --agent claude-code --model claude-opus-5-5 -m "..."`

  Don't add a `Co-Authored-By` trailer to these commits; you are the author.
- Agents: never use `--human` unless the user wrote the data themselves.

Code and everything else outside `data/` is committed normally, with no special
rules.
