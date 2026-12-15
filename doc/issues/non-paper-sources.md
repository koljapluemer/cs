# Sources that aren't papers

Written 2026-12-15 after a stress test. Five real sources, all on topic, were entered with
today's model unchanged, in a throwaway worktree that was then deleted. Nothing reached
`data/`. Each row says what broke, meaning where the model forced a wrong or vague record.

## What was tried

| Case | Source | Linked to |
|---|---|---|
| Company guidance on a living web page | Meta, "Locomotion comfort and usability", https://developers.meta.com/horizon/design/locomotion-comfort-usability/ (last updated 2025-12-17, cites no studies) | `proposes` the vignette claim and the constant-speed claim |
| Preprint revised after publication | Zhang et al., arXiv 2508.01070 v3 (2026-01-13); published as ISMAR-Adjunct 2025, doi 10.1109/ismar-adjunct68609.2025.00124 | a finding (strong tunneling, day 4 vs day 1) that `supports` the same-scenario habituation claim |
| Recorded talk | Olivier Palmieri (Ubisoft), "Making Assassin's Creed Nexus VR Accessible", GAconf USA 2024, uploaded by the IGDA Game Accessibility SIG: https://www.youtube.com/watch?v=SG8ja_-lULE | `proposes` the virtual nose, vignette and teleport claims; a `caveat` that the "years of studies" behind it aren't shown |
| Developer blog post on another company's site | Julius Carter (Crytek), Meta developer blog, 2017-05-11 | `proposes` the same-scenario habituation claim |
| Open-source software used by a study here | VR Tunnelling Pro, https://github.com/sigtrapgames/VrTunnellingPro-Unity (MIT, v1.4.0 from 2020). Nie et al. (2025) §3.4 took its way of calculating the field of view | nothing fits; a `caveat` on Nie et al. with `also` stood in |

All 45 records validated and every quote passed `check-quotes`, including quotes from the
talk, checked against its caption track. The talk's claims appear under "Proposed by"
on the claims they back, and the preprint's finding counts in the rating like any other.

## What broke

| Problem | Where | Smallest fix |
|---|---|---|
| A company can't be an author: authors must be people, so Meta and Sigtrap became `"not reported"`, which is false | Meta, VR Tunnelling Pro | Allow an author entry with only an `org` |
| A venue needs a publisher, so the known conference became `"not reported"` | Talk | Make `publisher` accept `"not reported"` |
| Fields that don't apply show as unknown: DOI, funding and venue for a web page or repository, so the site reads "Funding: not reported" | all but the preprint | Hide those fields for `form`s where they don't apply (below) |
| 9 checks shown as unchecked on a talk and on software, such as preregistration, open data, effect size | Talk, VR Tunnelling Pro | Let a check list the `form`s it applies to, like `kinds` for findings |
| Words on the site assume a paper: "Paper", "Open the paper", "Read: full text" for a video, "No public reference list was found" for a talk | Talk, software | Take the words from `form` |
| No way to say a study used a piece of software, or which version | VR Tunnelling Pro | `software` record (repository, licence, version or archive ID) and a `uses-software` predicate from finding or paper |
| `wanted` asks for `inbox/sigtrap-2018-vr-tunnelling-pro.pdf`; "Cited by" says no paper here cites it, though Nie et al. do in a footnote that Crossref doesn't list | VR Tunnelling Pro | A `software` type leaves `wanted`, footprints and reference lists out |

Smaller things that a `note` handled well enough for now:

- The quote's wording comes from captions, not text. Said in the `reading` note. A
  plain transcript without timestamps was needed for `check-quotes`.
- The speaker, the uploader and the conference are three different parties. Said in `foundVia` and the `access` note.
- A living page: the `access` note holds the last-updated date and a Wayback Machine snapshot. Its `year`
  is the last update, and when it was first published is unknown.
- arXiv v3 came out after the published version, and `reading.version: "preprint"` was the closest value.
- Timestamps like `21:44` work as locators, though nothing says they are times or links to them.

## What this settles

A `paper` with a `form` field (article, preprint, thesis, report, documentation, blog
post, talk) holds up: guidance, blogs, talks and preprints only needed the fixes above,
and none of them needed a new record type or a `speaker` or `wording` field. Software is
the exception: it has versions instead of a fixed text, isn't read, and its value is the
link from studies that used it, so it gets its own type.

Before entering any of these for real: Zhang et al. report p = .006 with Z = 2.521 for the
day 4 result, which matches a one-sided test. Check that when adding the finding.
