# Product

Source: the product facts in Aaron's brief of 8 December 2026, plus what the studio's own code and checks show. Nothing here was inferred beyond those.

## Platform

web

## Users

- Shoppers with a diet (Jain, vegan, vegetarian under FSSAI rules, one of the 14 EU allergens, or their own) who want to know whether an ingredient or a whole ingredient label fits that diet.
- People who build food data: they write what they know about ingredients and diets in plain sentences and check what the reasoner makes of it.

## Product Purpose

The ontology studio (onto.talkingdb.io) lets people write what they know and ask whether an ingredient or a label fits a diet. Success is an answer a person can check: the word (Yes, No or Check first), one sentence, and on demand every step the reasoner took with the source of every fact it used.

## Positioning

Every answer shows the reasoner's steps and the source of every fact. The answer is worked out by a fixed set of rules from written facts, so nothing is guessed; when a fact is missing the answer says "Check first" and names what would settle it.

## Operating Context

- Runs as one HTML file in the browser; the N3 reasoner (eyeling) runs in the page. Nothing a person writes leaves the browser.
- Questions and statements are read with fixed sentence patterns. Anything else gets "I could not read that" with examples.
- A pasted ingredient label is read into a tree of names (brackets, percentages, E numbers, "contains" and "may contain" lines).
- The page can be framed on talkingdb.io (embed mode), which hides the logo, product name and footer.

## Capabilities and Constraints

- Lenses: Vegetarian (FSSAI), Jain, Strict Jain, Vegan, 14 EU allergen lenses (Regulation 1169/2011 Annex II), lens composition ("a Jain and nut free person"), and a person's own lens written as one sentence ("I do not eat onion or garlic"), read back before use.
- Every fact carries its source; the N3 download carries the provenance.
- Must not change: the reasoner, the verdicts, the element ids that scripts and checks use, the single file output.
- Ingredients only: never products by brand, barcodes or brand names. A copy a developer writes in may also hold things nobody eats, for a verb such as wear (benchmarks#47); the published ontology does not.
- Must not invent any rule, source, verdict or number.

## Brand Commitments

- talkingdb.io tokens are fixed: ink #172338, paper #faf9f5, rule #d5d8dd, muted #626b77, accent #1762ed (hover #124bc0); answer words No #b33a2e, Yes #1d7044, Check first #8a5a00, always shown with the word.
- Fonts: Space Grotesk and IBM Plex Sans; IBM Plex Mono for N3 only.
- No cards inside cards, no badges or pills. Answer first, steps on demand.
- Page copy in plain words, no dashes, each technical term defined on first use. The page names only the reasoner and the sources behind each answer.

## Evidence on Hand

- 916 of 916 verdicts agree with HermiT 1.3.8 (`npm test`, `check_ontology.mjs`).
- Sources per lens rule and per fact in `ontology-seed.json` (version 2.4).
- No user counts, testimonials or accuracy claims exist; none may be shown.

## Product Principles

1. Answer first, proof on demand: the word and one sentence, then the steps.
2. Never guess: a missing fact becomes "Check first" plus what would settle it.
3. Every fact names its source.
4. Read back before use: anything a person writes is shown as it was read before it changes an answer.

## Accessibility & Inclusion

WCAG 2.2 AA: text contrast 4.5:1, colour never the only signal (every coloured verdict is also a word), visible focus, real labels, targets at least 24 px (buttons, fields, navigation and the example questions are 44 px; links inside text and the Browse index are smaller, but at least 24 px).
