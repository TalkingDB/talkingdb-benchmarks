---
name: Ontology studio, TalkingDB
description: Ask whether a food or an ingredient label fits a diet, and read the answer as a reference entry whose every step names its source.
colors:
  ink: "#172338"
  ink-soft: "#3c4757"
  paper: "#faf9f5"
  field: "#ffffff"
  rule: "#d5d8dd"
  muted: "#626b77"
  blue: "#1762ed"
  blue-deep: "#124bc0"
  no: "#b33a2e"
  yes: "#1d7044"
  check: "#8a5a00"
typography:
  display:
    fontFamily: "Space Grotesk, IBM Plex Sans, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  answer-word:
    fontFamily: "Space Grotesk, IBM Plex Sans, system-ui, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Space Grotesk, IBM Plex Sans, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  question:
    fontFamily: "Space Grotesk, IBM Plex Sans, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 500
    lineHeight: 1.35
  title:
    fontFamily: "Space Grotesk, IBM Plex Sans, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.6
    letterSpacing: "normal"
  lede:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.45
  body:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "IBM Plex Sans, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.6
  nav:
    fontFamily: "Space Grotesk, IBM Plex Sans, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 500
    lineHeight: 1.6
  literal:
    fontFamily: "IBM Plex Mono, ui-monospace, Consolas, monospace"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  none: "0px"
  focus: "2px"
  field: "4px"
spacing:
  s1: "0.5rem"
  s2: "1rem"
  s3: "1.5rem"
  s4: "2.5rem"
  s5: "4rem"
  tap: "2.75rem"
  measure: "40rem"
components:
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.field}"
    typography: "{typography.label}"
    rounded: "{rounded.field}"
    padding: "0 1.25rem"
    height: "{spacing.tap}"
  button-primary-hover:
    backgroundColor: "{colors.blue-deep}"
    textColor: "{colors.field}"
  button-quiet:
    textColor: "{colors.blue}"
    typography: "{typography.body}"
    padding: "0"
    height: "{spacing.tap}"
  button-quiet-hover:
    textColor: "{colors.blue-deep}"
  button-quiet-danger:
    textColor: "{colors.ink}"
  question-line:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.question}"
    rounded: "{rounded.none}"
    padding: "0.5rem 0"
  input-field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "0.625rem 0.75rem"
    height: "{spacing.tap}"
  nav-link:
    textColor: "{colors.ink}"
    typography: "{typography.nav}"
    padding: "0 0.75rem"
    height: "{spacing.tap}"
  nav-link-current:
    textColor: "{colors.blue}"
  disclosure-summary:
    textColor: "{colors.blue}"
    typography: "{typography.label}"
    padding: "0.625rem 0"
  answer-word:
    textColor: "{colors.ink}"
    typography: "{typography.answer-word}"
  answer-word-yes:
    textColor: "{colors.yes}"
  answer-word-no:
    textColor: "{colors.no}"
  answer-word-check:
    textColor: "{colors.check}"
---

# Design System: Ontology studio, TalkingDB

## Overview

**Creative North Star: "The Reference Entry"**

Each answer is set like an entry in a reference work about food. The question stands as the headword. Then comes the answer word, large and coloured by its verdict: No, Yes or Check first. Then one plain sentence, then numbered steps that name the source of every fact. A pasted ingredient label gets the same treatment one level up: the headword becomes "Which diet?", a single sentence counts the verdicts, and a ruled table lists every lens. A lens here means one diet's set of rules, each rule with its source. The page reads top to bottom in one left aligned column on warm paper. Hairline rules do the job boxes do elsewhere. The reader gets the answer first and the proof on demand.

This page follows the Reference Entry system first written for Document QA (`outputs/docqa-next-2026-12-08/DESIGN.md`). It keeps that system's brand values, three type sizes, 40rem measure, spacing steps, buttons, question line, chain notes and flat ruled surfaces. It differs in five places. It drops the reading highlight and the quote edge, because nothing here quotes a document sentence. It adds the lens table and the "what would settle it" note, which belong to diet answers. It draws graph nodes as small white labelled boxes, not slate dots. Its Write view reads back typed sentences in a numbered ruled list instead of a document ledger. And its one bulleted list is the ingredient tree, because a label really is a tree of names.

The system is quiet on purpose. One blue carries every link, every disclosure and the one filled button. Green, red and amber appear only on a word that already says Yes, No or Check first. There are no cards, badges or pills anywhere in the build. Colours, fonts and the logo come from the talkingdb.io brand and are fixed. This file records how the page uses them; it does not own them.

**Key Characteristics:**
- One reading column, 40rem wide, left aligned inside a 68rem page.
- Three type sizes only, across all five views (Ask, Write, Browse, Lenses, Graph).
- Hairline rules separate; the only boxes are form fields and the graph's node labels.
- Answer first; the steps, the other lenses and the label tree sit behind disclosures.
- Colour is never the only signal: every coloured verdict is also a word.

## Colors

Warm paper and deep navy ink with a single blue accent, plus three verdict colours that only ever tint words.

The brand values (ink, paper, rule, muted, blue, blue deep, no, yes, check) are fixed by the talkingdb.io brand and must not be changed or substituted. Ink soft and field are the page's own supporting neutrals, carried over from Document QA. Every text colour in this file passes 4.5:1 on paper (blue is the lowest at 4.98:1; white on blue is 5.24:1).

### Primary
- **Brand Blue** (blue): every link, the Ask and Add to the ontology buttons, the current view in the nav, the focus ring, each disclosure summary, checkboxes, and in the graph the path that answers the question, the lens node and the lens edges.
- **Pressed Blue** (blue deep): the hover state of everything blue, and the label text of highlighted graph nodes.

### Tertiary
- **Verdict Red** (no): the No answer word and No in the lens table, nothing else.
- **Verdict Green** (yes): the Yes answer word and Yes in the lens table.
- **Check First Amber** (check): the Check first answer word and table entry, and the 2px top rule of the "what would settle it" note, which only appears under a Check first answer.

### Neutral
- **Navy Ink** (ink): all body text and headings, the question line underline, the 1px top rule of an ordinary note, and graph node labels.
- **Soft Ink** (ink soft): the N3 line under each chain step, one step quieter than the claim above it. N3 (Notation3) is the plain text rule language the reasoner reads and writes.
- **Warm Paper** (paper): the page ground everywhere, including behind graph edge labels.
- **Field White** (field): the inside of text fields, graph node boxes, and the text on blue buttons.
- **Hairline** (rule): every horizontal rule: under the header, above each answer, each disclosure, list row, table row and the footer blocks, and above and below the graph canvas.
- **Muted Slate** (muted): secondary text (lede, "I read this as" line, sources, hints, step numbers and source lines), field borders, graph node borders and edges at rest.

### Named Rules
**The One Blue Rule.** Blue means "you can act here" and nothing else, with one extension: in the graph it marks the path that answers the question. It is never a background panel or decoration.

**The Word First Rule.** Yes, No and Check first colour only a word that already says Yes, No or Check first. Colour alone never carries meaning.

**The Graph Is Not Special Rule.** The graph uses the page's own values: white boxes with slate borders, slate edges, blue for the answer path. Inferred lines are dashed and lens lines dotted, so the difference never rests on colour.

## Typography

**Display Font:** Space Grotesk (with IBM Plex Sans, system sans)
**Body Font:** IBM Plex Sans (with system sans)
**Label/Mono Font:** IBM Plex Mono (with ui monospace, Consolas), for N3 only

**Character:** Space Grotesk gives the headword, the question and the answer a set, engraved voice; Plex Sans keeps the steps and sources plain and readable at length. Mono appears only where the reader is looking at N3.

### Hierarchy
- **Display** (Space Grotesk 600, size 1, tight leading, slight negative tracking): the one page title per view.
- **Answer word** (Space Grotesk 700, size 1): the verdict, coloured by it, or "Which diet?" in ink above a label. A long answer drops to size 2 with normal tracking. It settles in with a short upward ease (0.2s), switched off under reduced motion.
- **Headline** (Space Grotesk 600, size 2): section heads within a view, with the largest spacing step (4rem) above them.
- **Question** (Space Grotesk 500, size 2): what the person types on the question line; it grows as a pasted label grows.
- **Title** (Space Grotesk 600, size 3): small heads inside an answer, such as the settle note head, the lens table caption and group names in Browse.
- **Lede** (Plex Sans 400, size 2, muted): the purpose line under each page title, held to 36rem. The one sentence answer uses the same size and leading in ink.
- **Body** (Plex Sans 400, size 3, 1.6 leading): everything else, held to the 40rem measure.
- **Label** (Plex Sans 600, size 3): field labels, disclosure summaries, read back tags (New, Already known), verdict words in the lens table.
- **Literal** (Plex Mono 400, size 3): N3 lines in the chain only.

Below 47.5em the display and the answer word drop to 2rem; sizes 2 and 3 do not change.

### Named Rules
**The Three Sizes Rule.** All page text is one of three sizes (2.5rem, 1.25rem, 1.0625rem). Hierarchy below that comes from weight, family and colour, never a fourth size. The only exception is the graph canvas, whose labels the graph library draws at 12px (8px in the whole ontology view) for nodes and 10px for edges.

**The N3 Only Rule.** Mono is for N3 and nothing else. Never for prose, labels, E numbers or percentages in a label.

## Layout

A single page width of 68rem (full width less 3rem, or less 2rem below 47.5em) holds the header, the main column and the footer. Reading text is capped at the 40rem measure, so the page stays one left column at every width; the right side of a wide screen stays empty paper by design.

Spacing runs on five steps: 0.5rem, 1rem, 1.5rem, 2.5rem, 4rem. Headings take the 4rem step above them; an answer takes 2.5rem above and 1.5rem inside its top rule; a disclosure, a lens block or a note takes 1.5rem; inline groups of quiet buttons sit 1rem apart and wrap. Every control is at least 2.75rem tall.

Two places use more than one column. The Write view puts the statements field and its read back list side by side (two equal columns, 2.5rem gap) and folds to one column below 47.5em. Browse flows its name index into up to three columns of at least 14rem.

Below 47.5em the nav wraps under the logo, the Ask button goes full width under the question line, the lens table lets its verdict column wrap, and the graph drops from 37.5rem to 28.75rem tall.

When framed on talkingdb.io (embed mode) the logo, product name and footer are hidden; the rest is unchanged.

## Elevation & Depth

The page is flat. There are no drop shadows anywhere. Depth is shown by rules and indentation: a hairline above each block, a heavier amber rule above the settle note, numbered and indented chain steps, and a nested indent in the ingredient tree. The only uses of a shadow property are drawn lines, not lift.

### Shadow Vocabulary
- **Current tab underline** (`box-shadow: inset 0 -2px 0 var(--blue)`): marks the current view in the nav.
- **Question line focus** (`box-shadow: 0 2px 0 var(--blue)`): thickens the question underline in blue on keyboard focus.

### Named Rules
**The Rule Not Box Rule.** Separate with a hairline, never with a surface. No cards, no shaded panels, nothing nested in a container. Form fields keep their border because a person types inside them. Graph nodes are drawn as small white boxes because a labelled node is how a graph shows a name; that is the graph's own material, not a card.

## Shapes

Square by default. Text fields and the primary button carry a small 4px corner; the question line has none, being only an underline. The focus ring rounds 2px. Graph nodes are rounded rectangles sized to their label. There are no pills, no circles and no imagery besides the logo. Rules are 1px in rule grey, 1px ink for an ordinary note, and 2px amber for the settle note, always as a top border only.

## Components

### Buttons
Few and plain: one filled kind for committing, one text kind for everything else.
- **Shape:** small corner (4px) on the filled button; none on text buttons.
- **Primary:** blue fill, white text, Plex Sans 600, 1.25rem side padding, 2.75rem tall. Used for Ask and Add to the ontology.
- **Hover / Focus:** fill deepens to pressed blue; focus is a 3px blue ring set 2px outside.
- **Quiet:** an underlined blue text button with no padding, still 2.75rem tall to keep the tap target. The danger variant (Remove, Delete, Reset) is the same button in ink: red belongs to the word No.

### Inputs / Fields
- **Question line:** no box, just a 2px ink underline, typed in Space Grotesk 500 at size 2. It grows with its content up to 16rem, then scrolls. On focus the underline turns blue. The Ask button sits beside it, aligned to its foot.
- **One line edits:** on a concept page, a field with its text button beside it, as in the graph bar; the button wraps under the field on a phone. They sit in a disclosure at the end of the page.
- **Fields:** white, 1px muted slate border, 4px corner, at least 2.75rem tall. Labels sit above in Plex Sans 600. The statements field in Write is at least 19rem tall.
- **Checkboxes:** 1.125rem, tinted blue, inside a 2.75rem tall label row.
- **Error:** a line in ink, its first word in Plex Sans 600; fields themselves do not change colour.

### Navigation
- Space Grotesk 500 ink links in the header row, right aligned on wide screens, each 2.75rem tall. Hover turns pressed blue. The current view is blue with a 2px blue underline drawn inside the link. Below 47.5em the links wrap onto their own line under the logo. The product name sits beside the logo in muted Space Grotesk 500.

### Disclosures
- A hairline above, a blue Plex Sans 600 summary with 0.625rem above and below. Used for the reasoner's steps, the same question for the other lenses, how the label was read, and the sentence patterns the page understands.

### Answer Entry (signature)
The heart of the system. Under a hairline top rule: a muted "I read this as" line, the answer word, the one sentence answer at size 2, a short explanation with every concept linked, a muted sources line, then disclosures for the steps and the other lenses.

### Chain Steps (signature)
A numbered list with muted Space Grotesk numerals in tabular figures. Each step is the claim in ink with its concepts linked, then a muted line saying where it came from (written in the ontology, written in the lens, or worked out by the reasoner) with source links. The N3 line for each step sits under a checkbox and is hidden by default.

### Lens Table (signature)
A ruled table with no outer box: the lens name as a link, the verdict as a coloured Plex Sans 600 word, and a "See why" link. Rows are separated by hairline top rules. It appears under a label answer and inside the "other lenses" disclosure.

### Settle Note
When an answer is Check first, a note under a 2px amber top rule, headed in size 3 Space Grotesk, lists what is missing and the sentence that would settle it, one ruled row per fact.

### Read Back List
In Write, each typed line is shown as it was read: a muted number in tabular figures, a Plex Sans 600 tag (New in ink, Already known in muted, Refused and Not understood in ink), the sentence as read, and any new names in muted text. Rows are separated by hairlines.

### Ruled Lists and Ingredient Tree
Lists of suggestions, rules and facts are unmarked rows with hairlines above and below. The ingredient tree is the one bulleted list: nested names with percentages and E numbers in plain text, and "(not in the ontology)" in muted text for names the page does not know.

## Do's and Don'ts

### Do:
- **Do** use the brand values exactly as given (ink #172338, paper #faf9f5, rule #d5d8dd, muted #626b77, blue #1762ed with hover #124bc0, no #b33a2e, yes #1d7044, check #8a5a00).
- **Do** keep every text block within the 40rem measure in one left aligned column.
- **Do** separate blocks with a 1px hairline top rule and a step from the spacing scale.
- **Do** put the answer word and one sentence first, and the steps inside disclosures.
- **Do** write Yes, No or Check first as a word whenever its colour appears.
- **Do** keep every button, field, navigation link and example question at least 2.75rem tall, and show the 3px blue focus ring. Links inside text and the Browse index are smaller but at least 24 px, the WCAG 2.2 AA minimum.
- **Do** turn motion off under reduced motion.

### Don't:
- **Don't** add a fourth type size; use weight, family or muted colour instead.
- **Don't** use cards, shaded panels, badges, pills or chips, and never put a card inside a card.
- **Don't** use blue for anything that is not a link, a primary button, a disclosure, focus, the current view or the answer path in the graph.
- **Don't** set prose, labels, E numbers or headings in mono.
- **Don't** add drop shadows to lift anything.
- **Don't** introduce colours outside these tokens, including in the graph.
