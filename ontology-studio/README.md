# Ontology studio: write what you know, and see why the reasoner decides

Can a reasoner that runs in your browser give exactly the diet verdicts an OWL reasoner gives, and show every step it took?

**In one line:** [eyeling](https://github.com/eyereasoner/eyeling) 2.35.30, an open source N3 reasoner (MIT), running inside the page, agrees with HermiT 1.3.8 on **916 of 916** published verdicts: 194 ingredients and 35 products under four lenses (Vegetarian under FSSAI, Jain, Strict Jain and Vegan). Every verdict lists the facts and the rule that produced it.

## What it shows, and what it does not

1. **Agreement with HermiT: measured.** 916 of 916 verdicts match the ones HermiT 1.3.8 inferred from the same ontology. `npm test` rechecks all of them.
2. **The steps: shown.** Each verdict lists what is written in the ontology, the lens rule, and each fact the reasoner derived, as the N3 lines it read and wrote.
3. **Closed world.** An ingredient is veg under FSSAI only when every way it is obtained is allowed. When no way is known, the answer is "check first", never "suitable". The same holds for a word the ontology does not know.
4. **Not shown: that every rule fits every family.** Each Jain and Strict Jain rule links its sources, and practice varies. For a lay Jain, guava is "check first"; for a strict Jain it is avoided (bahubija).
5. **Plain words, read with fixed patterns.** Questions ("Can a Jain eat aloo bhujia?", "Is honey vegan?") and statements ("Dandelion is a root vegetable", "Jain diet allows ghee") are read with fixed sentence patterns, never guessed. A word the ontology does not know is reported as unknown, and a sentence that fits no pattern is shown as not understood, with a hint.
6. **Not shown: label reading.** A list in a question ("Can a vegetarian eat wheat flour, butter and garlic powder?") matches ingredient names and their other names (aloo, besan, haldi) exactly. It reads ingredients only: no products, barcodes or brands are looked up.

## Try it

Live, with no sign up: **https://onto.talkingdb.io**. Or open [index.html](index.html) in a browser: it is the whole studio in one file and loads the reasoner from jsDelivr, pinned by version and integrity hash. Your edits stay in your browser; nothing is sent anywhere.

To recheck the reasoner headless:

```bash
git clone https://github.com/TalkingDB/talkingdb-benchmarks.git && cd talkingdb-benchmarks/ontology-studio
npm install
npm test
```

You need Node 18 or later. Step 3 runs eyeling on the published ontology and prints 34 checks: the 916 verdicts, the stories below, and the sentences and questions from the goal document.

## Two stories to try

1. **Guava.** Guava drink (an example product made up for the demo) contains guava. Guava is a type of multi seeded fruit, and Strict Jain does not eat multi seeded fruit. So the drink is not suitable for a strict Jain, and "check first" for a lay Jain.
2. **Potato.** Aloo bhujia contains potato. Potato is a vegetable that grows underground, so it counts as anantkay, and Jain does not eat anantkay. Now open Write and add two lines, "Burdock is a type of vegetable." and "Burdock grows underground." Ask "Is burdock an anantkay?": yes, from the definition, with no new rule.
3. **Your own lens.** In Write, add "Dandelion is a root vegetable.", "Dandelion tea contains dandelion." and "Jain diet allows ghee." Then ask "Can a Jain eat dandelion tea?". Each line shows how it was read before anything is added, and the answer lists every step.

## The words

| You write | It means |
| :--- | :--- |
| is a type of | a subclass or a member; everything that holds for the class holds for it |
| contains | an ingredient of; a product takes the worst verdict of what it contains |
| is made from | derived from; followed only by rules that say "in any form" |
| is obtained by | a way of obtaining food, such as milking or plant harvest; FSSAI rules on these |
| grows, has | a property, inherited by subtypes |
| is also called | another name, used to read labels |
| is a ... that ... (a definition) | a genus plus a differentia: "anantkay is a vegetable that grows underground" collects every match by itself |

Lens rules read the same way: "Jain does not eat Anantkay" (or "Jain diet denies root vegetables"), "Vegan is careful with Additive of unstated origin", "Jain diet allows ghee", with "except", "in any form" and "together with" (Strict Jain is careful with a pulse together with curd, the dwidal rule). Changing a rule shows how many published verdicts it moves.

## Files

| File | What it is |
| :--- | :--- |
| [index.html](index.html) | The studio: Ask, Write, Browse, Lenses and the knowledge graph. It embeds the three files below |
| [onto-nl.js](onto-nl.js) | Reads statements and questions with fixed sentence patterns; anything else is reported, not guessed |
| [onto-core.js](onto-core.js) | Turns pages and lenses into N3, and reads the reasoner's output back into verdicts with their steps |
| [ontology-seed.json](ontology-seed.json) | The published ontology: 328 concepts, 789 facts, 4 lenses, with HermiT's stored verdicts |
| [check_ontology.mjs](check_ontology.mjs) | The headless check behind `npm test` |

## Where the facts come from

The Sustainable Shopping food ontology, version 2.3 (29 November 2026). It is hand curated, a source sits on each class and rule (FSSAI's Labelling and Display Regulations 2020, the Vegetarian and Vegan Societies, Wikipedia's lists of root vegetables, Jain texts), and HermiT 1.3.8 checked it. The "Download it (N3)" button in the graph view exports the whole ontology with its rules, and the file runs as it is in eyeling or the EYE reasoner.

Free to use under [AGPL-3.0](../LICENSE). If a verdict looks wrong, [open an issue](https://github.com/TalkingDB/talkingdb-benchmarks/issues/new) with the steps the page showed.
