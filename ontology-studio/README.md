# Ontology studio: write what you know, and see why the reasoner decides

Can a reasoner that runs in your browser give exactly the diet verdicts an OWL reasoner gives, and show every step it took?

**In one line:** [eyeling](https://github.com/eyereasoner/eyeling) 2.35.30, an open source N3 reasoner (MIT), running inside the page, agrees with HermiT 1.3.8 on **916 of 916** published verdicts: 194 ingredients and 35 products under four lenses (Vegetarian under FSSAI, Jain, Strict Jain and Vegan). HermiT stored 395 of them, every product and every ingredient it flagged under a lens; the other 521 are ingredients it flagged nothing for, which count as suitable. Every verdict lists the facts and the rule that produced it.

<p align="center"><img src="images/studio-candy-question.gif" width="600" alt="The studio answering 'Can a Jain eat candy coated chocolates?': the question is typed, the answer No appears with the chain shellac, insect resin, insect derived, animal ingredient, then the reasoner's numbered steps, then the knowledge graph with the path highlighted in blue"></p>
<p align="center"><sub>The same story as <a href="../docs/ontology-studio-five-facts.pdf">8 slides (PDF)</a> and a <a href="../docs/images/ontology-studio-candy-question.mp4">17 second video (MP4)</a>.</sub></p>

## What it shows, and what it does not

1. **Agreement with HermiT: measured.** 916 of 916 verdicts match HermiT 1.3.8 on the same ontology: the 395 it stored, and 521 ingredient verdicts it flagged nothing for, which count as suitable. `npm test` rechecks all of them and prints that split.
2. **The steps: shown.** Each verdict lists what is written in the ontology, the lens rule, and each fact the reasoner derived, as the N3 lines it read and wrote.
3. **Closed world.** An ingredient is veg under FSSAI only when every way it is obtained is allowed. When no way is known, the answer is "check first", never "suitable". The same holds for a word the ontology does not know.
4. **Not shown: that every rule fits every family.** Each Jain and Strict Jain rule links its sources, and practice varies. For a lay Jain, guava is "check first"; for a strict Jain it is avoided (bahubija).
5. **Plain words, read with fixed patterns.** Questions ("Can a Jain eat aloo bhujia?", "Is honey vegan?") and statements ("Dandelion is a root vegetable", "Jain diet allows ghee") are read with fixed sentence patterns, never guessed. A word the ontology does not know is reported as unknown, and a sentence that fits no pattern is shown as not understood, with a hint.
6. **Labels: read, ingredients only.** Paste an ingredient label into the question box. The reader finds the ingredients section, keeps brackets as a tree with percentages and INS or E codes, and reads "Contains" and "May contain" lines; it refuses front of pack text and a list cut off inside a bracket, and says why. On 12 labels (10 from the ingredient-extraction evaluation data, 2 OCR cases from image-to-text whose expected lists I wrote, see PROGRESS.md) it gets 155 of 163 expected names right (`node labels.mjs reader`), where the old list reader got 45. A "may contain" line gives Check first under any lens that does not clear the trace (decided 8 Dec 2026). A name in the list that the ontology does not know is read by its words, as in a question, and the answer says so: almond flour counts as almond, and is never Yes. A name that ends in milk, butter, cream, cheese or yogurt after a nut, seed, pulse, cereal or millet ("almond milk", "oat milk powder") can be made from that plant or be real dairy, so the answer is Check first, not No; "almond milk chocolate" and "strawberry milk" still count as milk. Names in a "Contains" or "May contain" line are not read by their words. Nothing in the pasted list is dropped without a word: a food beside a code counts with it ("Ham (E250)"), an unknown code counts as unknown, "Allergens:" and "Allergy advice:" lines count as "Contains", "Made in a facility that also processes milk" counts as "may contain", and any other sentence after the list that names a food, speaks of allergens or is not plainly about storage, cooking, nutrition, dates or the maker gives Check first and is named; the lines it leaves out are shown under the answer. Text before the list, such as the product name, is not read unless it speaks of allergens, of what the food contains or of who should not eat it. No products, barcodes or brands are looked up. A group on a label ("vegetables") does not say which one is in it, so it is Check first while one of the group is a No. A type of product on a label ("biscuit (wheat flour, sugar)") is never Yes, even when its brackets print what is in it, because they can leave something out; a No in the brackets still counts.
7. **More lenses, not published.** The 14 EU allergens (Regulation 1169/2011 Annex II, where "may contain" means check first, and so does an additive or a gelatin whose source the label does not state), two lenses together ("Can a Jain and nut free person eat almond?" says which lens decided, with the reason of each; a lens that found nothing shows a general caveat and decides nothing), and your own lens in one sentence ("I do not eat onion or garlic"), read back before it is used. None of them counts in the 916. Custom lenses too: a published lens plus what it also eats or avoids, in a question ("Can a vegan with honey eat honey?"), as your own diet ("I am vegetarian but I eat eggs") or named in Write ("Beegan is vegan with honey."), and five named diets based on FSSAI vegetarian, each linked to its definition: pescatarian, pollotarian, lacto ovo, ovo and lacto vegetarian.
8. **A source on every fact.** Seed format 2.4 and later records who wrote each fact and when. The steps show it, and the N3 download carries it as PROV-O. A word with two meanings is never picked by page order: the answer asks which one, unless both get the same verdict.
9. **About 900 well known ingredients and dishes, each with its source.** 657 ingredients and additives come from the Open Food Facts taxonomies (ODbL) and 246 dishes from Wikidata (CC0), read on 11 December 2026. Well known means Wikipedia has a page on it in at least 30 languages (an ingredient), 20 (a dish) or 8 (a dish from India), or the Indian Food Composition Tables list it. Taxonomy entries only, never product records or barcodes. Every imported concept, fact and other name names its source, and [imports/EXPAND.md](imports/EXPAND.md) lists what was left out and why. The import moved none of the 7,544 verdicts on the 328 hand curated concepts.
10. **Imported answers lean to check first.** Where Open Food Facts marks an entry vegan or vegetarian maybe or no, that lens says check first and cites the flag (brown sugar for a vegan). A spice, fruit or vegetable from the import is check first for a Jain, because the source does not say which part of the plant it is or how many seeds it has (ginger). A dish is never Yes: Wikidata says what it can be made from, not the whole recipe, so those parts are "may contain" and the rest of the recipe stays unstated. A type of product with nothing on record about what is in it (marshmallow, biscuit) is check first too, unless the label names two or more things in the brackets behind it.
11. **Your own exceptions, with who and when.** "I am vegetarian but I eat candies with gelatin" makes your own lens: the vegetarian lens, plus gelatin only inside candy. The exception keeps your name (if you give one), the time and your sentence, and every verdict it changes says which exception applied. A cake with gelatin, and gelatin on its own, stay No.

## How many facts each answer chains together

Measured with `npm run multi-hop` on seed 2.5 (the same counts as on 2.3 and 2.4; the import adds concepts, not published verdicts): of the 916 published verdicts, **329 come with a chain of facts, and 142 of those chain 3 or more facts**. The longest chains 5. On seed 2.6 the counts are 334 and 145, because some entries now say more; the chart and the table are the 2.5 run.

![How many facts each answer chains together: 2 facts 187, 3 facts 53, 4 facts 63, 5 facts 26](images/multi-hop-chains.png)

| Facts in the shortest chain | Verdicts |
| :--- | ---: |
| 2 | 187 |
| 3 | 53 |
| 4 | 63 |
| 5 | 26 |
| No chain (586 closed world, 1 pair rule) | 587 |
| **All** | **916** |

A fact is one "contains" link from a product to what it contains, one "is a type of", "is obtained by" or "is made from" link (a definition counts as one), or the lens rule itself. For each verdict the script takes the shortest chain the studio can show, and it stops with exit 1 if the verdicts no longer match HermiT. Every verdict and its chain is in [results/multi_hop.json](results/multi_hop.json).

The longest, candy coated chocolates under the Jain lens: it contains shellac (INS 904); shellac is a type of insect resin; insect resin is a type of insect derived; insect derived is a type of animal ingredient; and Jain does not eat animal ingredients, dairy aside. This is what the studio prints for it:

![The studio's answer to 'Can a Jain eat candy coated chocolates?': No, with the chain from shellac to animal ingredient and the sources of the Jain rule](images/answer-with-chain.png)

Open "Show the steps the reasoner took" and each step says whether it was written in the ontology, written in the lens, or worked out by the reasoner. The graph view draws the same path:

<p align="center"><img src="images/reasoner-steps.png" width="540" alt="The reasoner's steps for the candy question: four facts written in the ontology, one written in the lens, two worked out by the reasoner"> <img src="images/graph-path.png" width="600" alt="The knowledge graph around candy coated chocolates, with the path to animal ingredient highlighted in blue"></p>

What the count does not show:

1. **587 verdicts have no chain.** 586 (581 suitable, 5 check first) rest on the closed world: no rule reaches the item, or no allowed way of obtaining it is known. One, paneer tikka under Strict Jain, comes from a pair rule (a pulse together with curd).
2. **39 chains pass through a grouping class**, such as "Butter is a type of Butter (kind)". Do not count those hops and 134 of 329 chain 3 or more facts, not 142. The script prints both.
3. **Agreement checks the verdict, not the chain.** HermiT stores verdicts, not explanations, so the chains themselves are checked only by reading them.

## Related research

Getting a chain of facts right is a known weak spot. Press et al. report that a model which answers both single hop questions correctly still gets the two hop question wrong about 40% of the time ([Findings of EMNLP 2023](https://aclanthology.org/2023.findings-emnlp.378/)). In DocHop-QA the best retriever's top 5 holds a needed snippet for 0.76 of questions, but every snippet a multi hop answer needs for only 0.39 ([EMNLP 2026](https://aclanthology.org/2026.emnlp-main.2563/)). And Turpin et al. show that step by step explanations a model writes can hide the real reason for its answer ([NeurIPS 2023](https://arxiv.org/abs/2305.04388)). None of these tested this ontology. The studio's answer differs in kind: each step is a fact written in the ontology, a lens rule, or a fact the reasoner derived from them, and all three are shown. More in [docs/related-research.md](../docs/related-research.md).

## Try it

Live, with no sign up: **https://onto.talkingdb.io**. Or open [index.html](index.html) in a browser: it is the whole studio in one file and loads the reasoner from jsDelivr, pinned by version and integrity hash. Your edits stay in your browser; nothing is sent anywhere.

To recheck the reasoner headless:

```bash
git clone https://github.com/TalkingDB/talkingdb-benchmarks.git && cd talkingdb-benchmarks/ontology-studio
npm install
npm test
```

You need Node 18 or later. Step 3 runs eyeling on the published ontology and prints one line per check: the 916 verdicts, the stories below, the sentences and questions from the goal document, and the label reader, senses, sources, import proposals, lenses, custom lenses and exceptions, and the import of 11 December (a source on every imported fact, the check first gate, and that reasoning over one question's concepts gives the same verdict as over all of them). Then `npm run multi-hop` recounts the chains above.

## Three stories to try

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
| is also called | another name, used to read labels; refused when another concept already has the name |
| is a ... that ... (a definition) | a genus plus a differentia: "anantkay is a vegetable that grows underground" collects every match by itself |

On a concept page you can take off a fact, a definition or another name again, and rename the concept: the old name stays as an other name, because an app may still send it. A concept nothing points to can be deleted, and two entries for the same thing can be merged, with the sources of both kept. The page says what changed and which answers moved, with Undo beside it. A merge that would turn a No into a Yes for any diet is refused.

Lens rules read the same way: "Jain does not eat Anantkay" (or "Jain diet denies root vegetables"), "Vegan is careful with Additive of unstated origin", "Jain diet allows ghee", with "except", "in any form" and "together with" (Strict Jain is careful with a pulse together with curd, the dwidal rule). Changing a rule shows how many published verdicts it moves. A rule with an amount ("avoids sugar above 10 g") or about something missing ("product without a unit") is refused, because the reasoner cannot check it. A diet typed as a question ("I do not eat peanuts because I am allergic") is not offered for use while it holds a word the ontology does not know, because the rule would cover nothing.

A rule can have a verb of its own: "Jain does not wear leather", then "Can a Jain wear leather?" is No. Rules about wearing answer only questions about wearing, and a question with no such rule gets no answer, never Yes. To teach another verb, add it to `VERBS` in [onto-nl.js](onto-nl.js).

## Files

| File | What it is |
| :--- | :--- |
| [index.html](index.html) | The studio: Ask, Write, Browse, Lenses and the knowledge graph. It embeds the three files below |
| [onto-nl.js](onto-nl.js) | Reads statements and questions with fixed sentence patterns; anything else is reported, not guessed |
| [onto-core.js](onto-core.js) | Turns pages and lenses into N3, and reads the reasoner's output back into verdicts with their steps |
| [ontology-seed.json](ontology-seed.json) | The published ontology, version 2.7: 1,667 concepts and 5,464 facts, each pointing to a source entry. The 328 hand curated concepts and their 789 facts point to the seed entry, whose links were not checked fact by fact; the rest point to Open Food Facts, Wikidata, the EU additive specifications, the ingredient list of 23 December or our own placements, dated. It has 4 published lenses, 14 EU allergen lenses and 5 other diets (unpublished), with HermiT's 395 stored verdicts (every product, and every ingredient it flagged) |
| [expand.mjs](expand.mjs), [imports/expand-2026-12-11.json](imports/expand-2026-12-11.json) | Builds the import of 11 December from the saved Open Food Facts and Wikidata entries (`node expand.mjs`; run again on its own output it gives the same seed, byte for byte). It stops if an imported entry would be Yes where Open Food Facts says maybe or no, or if a published verdict moves. Writes [imports/EXPAND.md](imports/EXPAND.md) |
| [ingredient-list.mjs](ingredient-list.mjs), [imports/ingredient-list-2026-12-23.json](imports/ingredient-list-2026-12-23.json) | Adds the list of 663 packaged food ingredients: what each one is, its group, what it is made from, how it is obtained, its form, plant part and job in a food (`node ingredient-list.mjs`; a second run changes nothing). It writes nothing if a row is malformed or a published verdict moves. Writes [imports/INGREDIENT-LIST.md](imports/INGREDIENT-LIST.md) |
| [fixtures](fixtures) | The seeds of versions 2.3, 2.4, 2.5 and 2.6, so `npm test` can check what a visitor with an old saved copy gets |
| [inline.mjs](inline.mjs) | Copies the three files above into index.html (`node inline.mjs`); `npm test` fails while they differ |
| [labels.mjs](labels.mjs), [labels/label-set.json](labels/label-set.json) | Scores a label reader item by item on 12 labels (10 from ingredient-extraction, 2 from image-to-text); results in [results](results) |
| [imports.mjs](imports.mjs), [imports/](imports) | Proposed imports from the INS and EU additive lists and the Open Food Facts taxonomies, kept apart until accepted; [imports/REVIEW.md](imports/REVIEW.md) lists each with its sources |
| [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md) | Who the page is for, and the design system it follows |
| [check_ontology.mjs](check_ontology.mjs) | The headless check behind `npm test` |
| [check_answers.mjs](check_answers.mjs) | The answers of the page, one group of checks for each issue. `npm test` runs it too |
| [check_editing.mjs](check_editing.mjs) | What a person can change on the page, and take back. `npm test` runs it too |
| [verdict.mjs](verdict.mjs) | One name under one lens without the page: `node verdict.mjs "Soy free" "soy lecithin"` prints the verdict, the rule, the steps and the source links as one JSON line; a group such as "meat" gets the count of its members and the rules that decided; a name the ontology does not know is `caution`, never `suitable`. `node verdict.mjs --file 1 "Milk free" names.txt` prints the lens as a file, version 1: one row per line of `names.txt` (UTF-8). Each step says who wrote it (`by`) and a link where there is one, a rule also gives its reason (`why`), and what a list or a dish name states is marked as read from the name |
| [api.mjs](api.mjs), [api.test.mjs](api.test.mjs) | The same answers for an app: `npm run api`, then `POST http://127.0.0.1:8787/v1/lens/check` with `{"lens": "Jain", "items": ["potato"]}`. The strictest item decides the verdict. Each step has a kind (`written` in the ontology, `lens` for the rule, `derived` by the reasoner, `closed` when nothing more is known), its N3 line and its sources. A name with two meanings has no `matched` and the step names both. It starts only when all 916 verdicts match HermiT, and it listens on this computer only |
| [page.mjs](page.mjs) | Runs the page's own script outside a browser, so the check can read its answers |
| [multi_hop.mjs](multi_hop.mjs) | Counts the facts in each verdict's shortest chain (`npm run multi-hop`) |
| [results/multi_hop.json](results/multi_hop.json) | Its output: the summary, and every verdict with its chain |
| [images](images) | The screenshots and the chart above, taken from onto.talkingdb.io on 4 December 2026 |

## Where the facts come from

The Sustainable Shopping food ontology, version 2.3 (29 November 2026), carried into seed format 2.4 on 8 December 2026 with a source on every fact. It is hand curated. Every lens rule links its sources (FSSAI's Labelling and Display Regulations 2020, the Vegetarian and Vegan Societies, Wikipedia's lists of root vegetables, Jain texts, and EU Regulation 1169/2011 for the allergen lenses), and so do 42 of the 84 classes; the other 42 have no source yet. HermiT 1.3.8 checked it. The 35 example products have generic names and no source. The "Download it (N3)" button in the graph view exports the whole ontology with its rules, and the file runs as it is in eyeling or the EYE reasoner.

Free to use under [AGPL-3.0](../LICENSE). If a verdict looks wrong, [open an issue](https://github.com/TalkingDB/talkingdb-benchmarks/issues/new) with the steps the page showed.
