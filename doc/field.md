# Field: cybersickness

[AGENTS.md](../AGENTS.md) holds the rules for every evidence graph. This file says how they
apply to this one. The site's title, intro and finding fields are in [site.json](../site.json).

## Topic

Cybersickness and its prevention: the nausea, dizziness and discomfort people can get in VR.

## Wording

- Say "cybersickness", not "sickness", and say that it's about VR if the rest doesn't make
  that obvious.
- On the map, a card's short name can skip "cybersickness" and "VR" where they're obvious.
- Common abbreviations that need no explaining: VR and fps. Explain jargon such as
  "vignette" or "homing" where it fits.

## Examples

- Name the topic. "How long do habituation and transfer persist after practice stops?"
  could be about medication or language learning. Write "How long does habituation to
  cybersickness last after someone stops practicing in VR?"
- A finding's label: not "No effect on sickness during VR", but "A virtual nose had no
  significant effect on cybersickness during 10 minutes in a virtual city, in 110 people".

## Finding fields

Besides participants and design, a finding records `exposure`, `headset` and `task`, as
[site.json](../site.json) lists them.

## Sketches

Recurring objects to reuse across cards: the headset.

## Software

`software` records are tools that measure cybersickness or implement a way to reduce it.

## History

The `interpretation` records are from before the rule against summaries, and all retracted.

## The template

`node tools/make-template.ts ../diy-semantic-claims-graph` exports this repository without
its data, as a template for other fields. Keep this field's words in `site.json`, this file,
`searches/` and `data/`. Wrap anything else that only fits this graph, such as an example in
a design note, in `<!-- field-specific -->` and `<!-- /field-specific -->`. The template's
own README, `site.json`, this file and the icon are in `template/`. The script refuses to
finish if words from this field are left over, except between `<!-- example -->` and
`<!-- /example -->`, for links that name this graph on purpose.
