# Progress: real labels, senses, provenance and more lenses

Branch `ontology-studio-labels-senses`, cut on 8 Dec 2026 from `ontology-studio-chains` at 13719d0 (clean tree). Committed locally on 9 Dec 2026, not pushed.

## Baseline (8 Dec 2026, before any change)

1. `npm test`: 34 of 34 checks ok; eyeling 2.35.30 agrees with HermiT 1.3.8 on 916 of 916 published verdicts (395 HermiT stored, 521 flagged nothing).
2. `npm run multi-hop`: 916 verdicts (581 suitable, 315 not suitable, 20 check first); 329 with a chain, 142 of 3 or more facts; longest 5 (candy coated chocolates under Jain).
3. `node labels.mjs today results/labels-baseline.json`: today's `splitList` on the 12 labels as pasted: of 163 expected items 45 right, 112 wrong split, 6 missed; 22 extra; 0 of 2 refusals right. The ingredient-extraction parser, run offline on the 5 labels it can run without the internet: of 75 expected items 66 right, 6 wrong split, 3 missed; 7 extra; 1 of 1 refusals right.
4. Screenshots: `review-2026-12-08/before-1440-ask.png`, `before-1440-answer.png`, `before-390-ask.png`, `before-390-answer.png`.

## After (8 Dec 2026)

1. `npm test`: 95 of 95 checks ok, 0 FAIL; still 916 of 916 against HermiT 1.3.8, and the upgraded 2.3 seed also gives 916 of 916.
2. `npm run multi-hop`: the same as the baseline, line for line (916 verdicts, 581, 315, 20; 329 chains, 142 of 3 or more; longest 5).
3. `node labels.mjs reader results/labels-after.json`: of 163 expected items 153 right (was 45), 7 wrong split, 3 missed; 7 extra; 2 of 2 refusals right (was 0). On the 5 labels the ingredient-extraction parser could run offline: ours 67 of 75 right, theirs 66 of 75. Item by item results are in `results/labels-after.json` and `results/labels-baseline.json`.
4. Every new behaviour was seen failing first. The red runs are not kept in the repo: label reader 5 FAIL, senses and provenance 10 FAIL, lenses 18 FAIL, imports (a proposal with no source line, and one that moves 3 published verdicts, both caught), the definition source 1 FAIL, the Ingredients heading check 1 FAIL, the independent review's reader fixes 5 FAIL, the may contain fish check 1 FAIL.
5. Screenshots after: `review-2026-12-08/after-1440-ask.png`, `after-1440-answer.png`, `after-1440-label.png`, `after-1440-write.png`, `after-390-ask.png`, `after-390-answer.png`.

## Done

1. **Label reader.** `OntoNL.readLabel` finds the ingredients section, reads brackets as a tree, keeps percentages and INS or E codes, turns "Contains" and "May contain" lines into allergen statements, and refuses front of pack text and a list cut off inside a bracket, saying why.
2. **Senses.** A word that names two concepts is kept unresolved with both senses listed, never picked by page order. Each sense can carry a WordNet 3.0 id in the form the WSD repos use (a part of speech letter and an 8 digit offset, such as n07710616). The seed has no senses yet; the check adds one to prove the path. When every sense gets the same verdict the answer gives it and says both were checked; when they differ it says Check first and asks which one.
3. **Provenance.** Seed 2.4 has a `sources` table; every fact is `[rel, to, source]` and every definition can carry `src`. The 2.3 seed and saved 2.3 states upgrade on load. Each step in "Show the steps" says who wrote the fact and when. The N3 download carries PROV-O.
4. **Imports, as proposals only.** `imports/proposals.json` (50 proposals) and `imports/REVIEW.md`: accepted 0, rejected 0, open 50. Adding all 50 at once moves 0 published verdicts. `imports/off-compare.md`: 344 verdicts on 172 ingredients compared with the Open Food Facts vegan and vegetarian flags, 17 disagree, each listed; no rule was changed to match.
5. **Lenses.** 14 EU allergen lenses from Regulation 1169/2011 Annex II (not published, so they do not count in the 916); "may contain" gives Check first. Lens composition ("Can a Jain and nut free person eat almond?") takes the strictest answer and says which lens decided. Your own lens from one sentence ("I do not eat onion or garlic"), read back before use. Every Check first says what would settle it.
6. **Interface.** Redesigned on the talkingdb.io tokens, following the Document QA design system (`outputs/docqa-next-2026-12-08/DESIGN.md`). PRODUCT.md and DESIGN.md are in this folder.

## Example answers (from the page, 8 Dec)

1. "Can a Jain and nut free person eat almond?" No. Almond is not for a Jain and nut free person. Nut free decides: Jain (lay) Yes, Nut free (EU allergen 8) No. Steps: Nut free avoids Almond, in any form; source EU 1169/2011 Annex II.
2. "I do not eat onion or garlic": "I read this as your own diet: avoid onion and garlic, and anything made from them." After "Use this as my diet", "Can I eat garlic bread?" is No.
3. A pasted biscuit label (sample-02-biscuit): "Which diet?", then No for 3 lenses (Vegan, Gluten free, Milk free), Check first for 15 lenses, the four published lenses as questions to click, what would settle the Check first answers (Edible Vegetable Oil, Palm, Invert Sugar Syrup, Raising Agents, Iodised Salt and Wheat are unknown; how the lecithin is obtained is not stated), and "How I read the list: 10 names, 6 not in the ontology". With your own diet written, the same paste answers for you directly.
4. "Can a milk free person eat this label?" for a label that says "May contain milk": Check first, and "The label says it may contain Milk. Ask the maker whether Milk is present, or treat it as present if a trace matters to you."

## Custom lenses (9 Dec 2026, asked by Aaron in chat: "vegan with honey or vegetarian with egg and pescatarian and all that")

1. **What it does.** A custom lens is a published lens plus what it also eats or avoids. It takes every rule and ruling of its base, then its own changes (`OntoCore.derive`, run before every use, so a change to the base reaches it). Three ways in:
   1. In a question, for that question only: "Can a vegan with honey eat honey?", "Can a vegetarian who eats egg but no dairy eat egg bhurji?". The answer first says how it read the phrase.
   2. Your own diet: "I am vegan but I eat honey", "I am a pescatarian", read back before use.
   3. A named lens in Write or Ask: "Beegan is vegan with honey." A published lens cannot be redefined ("Vegan is vegetarian with fish" is refused).
2. **Five named diets, unpublished, each linked to its definition** (Wikipedia, read 9 Dec), all based on FSSAI vegetarian: Pescatarian (plus fish and shellfish), Pollotarian (plus poultry), Lacto ovo vegetarian (plus egg), Ovo vegetarian (plus egg, no dairy in any form), Lacto vegetarian (no change: FSSAI vegetarian already decides this way, and a check proves every page gets the same answer). They are in Lenses under "Other diets".
3. **A gap this fixed.** "Vegetarian diet allows egg" did nothing before: an allowance reached only written rules, and FSSAI vegetarian decides by rulings on how food is obtained. Now an allowance lifts the rulings too, for what falls under the allowed class (seen failing first).
4. **A word in a lens phrase means its kind.** "egg" is Egg (kind), so egg in any form counts, and "eggs" (which also names the ingredient Egg) is not asked as two meanings. A word the ontology does not know, or knows in two meanings that are not one kind, stops the lens: "Can a vegan with dragonfruit eat honey?" says "dragonfruit" is not in the ontology and builds nothing.
5. **Steps.** For an allowed food the steps show the allowance, the rule it lifts and the exemption the reasoner derived, for example: "Prawn is a type of Shellfish", "Pescatarian also eats Shellfish", "so Prawn is exempt from the rule: Pescatarian avoids anything obtained by Fishing".
6. **Measured.** `npm test`: 113 of 113 ok, 0 FAIL, still 916 of 916 against HermiT. 18 new checks; 16 were seen failing first (14 in the first red run, the "eggs" check in a second). Two passed on their first run: "a fact that uses is or with is not read as a lens" was already true, and the refusal of a published name was written together with the lens definitions. `npm run multi-hop`: `results/multi_hop.json` byte for byte the same as before. `node labels.mjs reader`: 153 of 163, 2 of 2 refusals, unchanged. In the browser (localhost, 1440 and 390): every question above answered as listed, no sideways scroll, 0 console errors or warnings. Screenshots: `review-2026-12-08/after-1440-custom-lens.png`, `after-390-other-diets.png`.
7. **Two choices the sources did not settle (open for Aaron).** Pescatarian: Wikipedia says eggs and dairy "may also be included". I left eggs out (FSSAI vegetarian has no eggs), so an egg answer is the stricter one; "pescatarian with egg" adds them. Pollotarian gets the same treatment. And "eggitarian" is not an alias of anything: Wikipedia uses it for ovo vegetarian (no dairy), while in Indian use it usually means a vegetarian who eats eggs.

## Import of well known foods, and exceptions (11 Dec 2026)

Asked by Aaron: about 1,000 well known ingredients and products, each with its source, and lenses a visitor can bend with an exception ("I am vegetarian but I eat candies with gelatin"). An earlier run of this work stopped on a usage limit at 11:03 IST with the build uncommitted; I continued it rather than restarting.

1. **What the earlier run claimed, checked.** (1) Wikidata gave 2,745 dishes with what they are made from, and "made from" is kept as may contain: true. The Open Food Facts taxonomies were not unavailable; they had downloaded. (2) An imported item gets a group only from the Open Food Facts hierarchy, and plant items of unclear Jain status go to a check first group: true in the code, but the group was skipped whenever the parent was one of our own classes (Spice, Fruit, Vegetable), so ginger, kiwi and courgette came out Yes for a Jain. Fixed. (3) The rules rewrite gives the same facts line for line: true, 27,511 facts with none different, now a check in `npm test`. (4) An unknown dish name is read word by word and "veg" is refused: true. (5) Concepts covered by the 50 open proposals are skipped: not for tree nut (proposal p28), which the import created; fixed, and walnut waits for p28 too. (6) The gate dropped sugar and juice: true; it now never drops, it marks them check first, and the build stops if anything would still be Yes where Open Food Facts says maybe or no.
2. **What is in the seed now (2.5).** 1,249 concepts: the 328 hand curated ones, 657 ingredients and additives from Open Food Facts, 246 dishes and 9 product types (candy, cake, bread and others) from Wikidata, and 9 helper groups of ours. 3,335 facts, every one naming its source; 1,711 other names, each with its source. Well known means a Wikipedia page in at least 30 languages for an ingredient, 20 for a dish, 8 for a dish from India, or an entry in the Indian Food Composition Tables. 2,273 Open Food Facts entries were left out as not well known; `imports/EXPAND.md` lists every entry and dish left out and why.
3. **Nothing published moved.** HermiT 916 of 916. All 7,544 verdicts on the 328 hand curated concepts (23 lenses) are the same as on the committed seed. `npm run multi-hop` gives the same counts as before, line for line. No seed word changed meaning (an imported "eggs" had briefly taken the word from Egg (kind); the import now refuses a name the seed already uses).
4. **Exceptions.** A lens sentence can say "X with Y", "X that contain Y", "X containing Y" or "Y in X". The exception records what it allows, inside what, who wrote it (the name you give, kept in this browser), when, and your sentence. A verdict it changes lists the item it let through and the exception, with its author and time. Checked: a candy with gelatin is Yes on that lens; a cake with gelatin, gelatin on its own, and the published vegetarian lens stay No; fruit gummies stay No because of the carmine.
5. **Speed.** In the page (the in app browser on this laptop): the full run on load takes 0.7 to 0.9 s for 1,249 concepts. A question reasons only over the concepts its answer rests on, so the 30 spot checks took 7 to 52 ms each; a pasted label about 50 ms (it was 0.77 s at 328 concepts before). A question that needs the whole ontology still takes 0.8 to 1.7 s: "Use this as my diet", and a group such as gelatin asked with a lens made in the question (1.3 s). `npm test` checks that reasoning over a question's concepts gives the same verdict as over all of them, for 390 concepts on all 23 lenses (20 ms each in Node).
6. **A state saved on 2.4 upgrades.** I saved a 2.4 state with one page of my own, reloaded, and got the 2.5 seed plus that page, with nothing else different.
7. **Measured.** `npm test`: 133 of 133 ok, 0 FAIL. `node labels.mjs reader`: 153 of 163, the same as before. `node expand.mjs` run again on its own output gives the same seed, byte for byte.
8. **Spot checks, 30 answers read by hand in the page.** After the fixes every verdict is right. Before them, ginger was Yes for a Jain, and dhokla, papad and kimchi were Yes for a vegan or a Jain because the "rest of the recipe" marker never reached the dishes (a bug in expand.mjs) and Open Food Facts files kimchi as a kind of white cabbage (now left out, with the reason). Three answers are right but give a thin reason: curcumin (check first for a Jain as an additive of unstated origin, where the real question is turmeric root), gulab jamun and rasgulla (check first for a vegan because of saffron and sugar, where the real reason is khoa and chhena, which Wikidata lists but the ontology does not have yet).

| # | Question | Answer |
| ---: | :--- | :--- |
| 1 | Can a vegan eat brown sugar? | Check first (Open Food Facts marks it vegan maybe) |
| 2 | Can a vegan eat apple juice? | Yes |
| 3 | Can a vegetarian eat cochineal? | No (carmine, obtained by killing insects) |
| 4 | Can a vegan eat shellac? | No (insect resin) |
| 5 | Can a Jain eat curcumin? | Check first (additive of unstated origin) |
| 6 | Can a Jain eat ginger? | Check first (part of the plant not stated); was Yes before the fix |
| 7 | Can a Jain eat mushroom? | No (fungus) |
| 8 | Can a Jain eat tomato? | Yes |
| 9 | Can a vegan eat paneer? | No (dairy) |
| 10 | Can a Jain eat ghee? | Yes |
| 11 | Can a pescatarian eat prawns? | Yes (pescatarian also eats shellfish) |
| 12 | Can a vegetarian eat anchovy? | No (obtained by fishing) |
| 13 | Can a vegan eat gulab jamun? | Check first (saffron; rest of the recipe not stated) |
| 14 | Can a Jain eat samosa? | Check first (recipes can use potato and carrot) |
| 15 | Can a vegetarian eat biryani? | Check first (recipes can use meat or fish) |
| 16 | Can a Jain eat papad? | Check first (rest of the recipe not stated); was Yes before the fix |
| 17 | Can a vegan eat dhokla? | Check first (rest of the recipe not stated); was Yes before the fix |
| 18 | Can a vegan eat rasgulla? | Check first (sugar; rest of the recipe not stated) |
| 19 | Can a vegetarian eat paella? | Check first (recipes can use chicken) |
| 20 | Can a vegetarian eat marshmallow? | Check first (how it is obtained is not stated) |
| 21 | Can a vegetarian eat lard? | No (slaughter) |
| 22 | Can a vegetarian eat rennet? | Check first (animal or microbial) |
| 23 | Can a vegan eat wine? | Check first (Open Food Facts marks it vegan maybe) |
| 24 | Can a Jain eat potato chips? | No (potato is anantkay) |
| 25 | Can a Jain eat basmati rice? | Yes |
| 26 | Can a vegan eat chicken curry? | No (read word by word: chicken) |
| 27 | Can a Jain eat veg biryani? | Not answered: "veg" names nothing, so it is not guessed |
| 28 | Can a vegetarian who eats candies with gelatin eat fruit gummies? | No (carmine); the gelatin exception is shown |
| 29 | Can a vegetarian who eats candies with gelatin eat gelatin? | No (the exception is only inside candies) |
| 30 | Can a Jain eat aloo bhujia? | No (potato) |

9. **Open, for Aaron.** (1) Some near duplicates came in: Burdock next to Burdock root, Rice next to White rice, Wine next to Cooking wine. (2) Counting Wikipedia languages lets in a few odd "ingredients" (horse, snail); I kept the rule simple rather than hand pick. (3) An exception inside a kind of product is applied when verdicts are read, not in the N3 download, and a lens built on a custom lens does not inherit it. (4) Khoa and chhena are worth adding by hand, so gulab jamun and rasgulla get their real reason.

## Allergen lenses never answer Yes (tdb-symbolic-ai#65, 15 to 17 Dec 2026)

1. **The change.** An EU allergen lens, or a lens built on one, answers Check first when no rule applies, because finding nothing against a food does not prove it is free of the allergen. Diet lenses are unchanged.
2. **Measured** by running the reasoner on main (d61cb5d) and on this branch over every entry and lens: 10,785 of 28,727 answers moved (1,249 entries, 23 lenses), every one from Yes to Check first and every one on the 14 EU allergen lenses; 0 answers moved on any other lens. Still 916 of 916 HermiT verdicts.
3. **Review of 16 Dec, two explanation regressions, both fixed test first** (2 FAIL, then ok). A trace or an ingredient that is Check first only because no rule applies is no longer listed: under Nut free, lassi listed "can use Curd" and dosa "can use Rice". The line "I found nothing against ..." is said only when no other reason was found: aloo bhujia under Nut free gave 7 lines, the first six of them that line, and now gives 1, the lecithin rule, as on main. Verdicts did not move with this fix (the same 10,785). One more check: two lenses based on each other stop.
4. `npm test` 141 of 141.

## Accepted proposals go in batch by batch (tdb-symbolic-ai#68, 23 Dec 2026)

1. **The change.** `node imports.mjs --apply` adds only the accepted proposals that are not in yet, all or none. Each fact and each other name goes in with the source that states it (`["typeOf", "Vegetable", "off", "p26"]`), and `accepted` in `ontology-seed.json` keeps who said yes and when. "Show the steps" shows both.
2. **Refused, by name:** a yes with no name or date, and a fact or name whose source the proposal does not quote. A fact no line states is credited to TalkingDB with its date, as the import of 11 December did.
3. **A visitor with saved changes** gets newly accepted entries once, next to what they wrote, also from a copy saved by 2.3 or 2.4. A proposal edited or rejected after it went in is named by `--apply` and by `npm test`.
4. **Measured on a copy** with p02, p20, p26, p28, p29, p30 and p31 accepted: 1,249 entries become 1,254; a second batch with p01, once its facts and names had sources on that copy, makes it 1,255 and adds nothing twice. 0 FAIL after each batch, still 916 of 916 against HermiT. Nothing is accepted in this change: every proposal is still open.
5. **Not ready to accept yet:** the other 43 proposals do not say which line states each fact, so a yes on them is refused, by name, until they do. p01 is one: no line I could read states its name "lysozyme hydrochloride".
6. **Accepted by Aaron Sequeira on 23 Dec 2026:** p02 lactitol, p20 wheat, p26 celery, p28 tree nut, p29 hazelnut, p30 almond and p31 cashew. The seed now has 1,254 entries. The five lens rules that named a missing entry (tdb-symbolic-ai#98) now find it. No answer on an entry that was there before changed. The other 43 proposals stay open.

## The ingredient list of 663 packaged foods (23 Dec 2026)

1. **What went in.** 1,254 entries become 1,666 and 3,347 facts become 5,454. Of the 663 rows, 357 are new entries, 245 complete an entry that was here, 41 wait for a yes on an open proposal and 20 are left out (5 nutrition panel lines, 15 role words such as "Stabilizer" that name no ingredient). Every row is in [imports/INGREDIENT-LIST.md](imports/INGREDIENT-LIST.md).
2. **What an entry says.** One sentence on what it is, its group ("is a type of"), what it is made from, how it is obtained, and three properties: form, plant part and job in a food. Each property value is a page of its own, linked with "has".
3. **Where the facts come from.** Of the 2,143 new facts, 326 point to a line in the EU additive specifications, the Open Food Facts taxonomy or the list. The other 1,817 are our own placements of something generally known, credited to TalkingDB with the date; 1,196 of those are form, plant part and job. The sentences are ours.
4. **What is not known stays open.** 162 of the 597 entries have no way of being obtained, because no source says it, and say so in words. The list's own safety colours, product examples and brands are not used. Its health links are not shown, because they do not state these facts.
5. **Answers that moved.** 47 entries that were here changed an answer, 0 of the 916 published verdicts did. 25 of them are inorganic salts, acids and gases; the rest name one plant or a fermentation.
6. **Independent review.** Four reviewers who had not written the facts read every row and the code. Fixed: 12 entries whose Yes had no support, now Check first for that diet (among them slaked lime, which can be burnt from shells, and natamycin), 10 names on the wrong entry ("Tea (Ceylon)" was read as agar), a returning visitor who got only part of the ontology, and "Modified starch (corn starch)" read as starch of an unknown plant.
7. **Every row that went in and that the list marks with a major allergen** (gluten cereals, milk, egg, fish, shellfish, soy, peanut, tree nuts, celery, mustard, sesame, sulphites) gets a No from that allergen's lens. No allergen lens says Yes to anything.

Left for a decision, because the fix moves a published verdict: pectin is Yes for a Jain although the EU text allows other plants than citrus and apple; whey protein concentrate is Yes for a vegetarian although whey powder is Check first for its rennet; hydrogenated vegetable oil and sugar are Yes for a vegan although Open Food Facts says maybe; glucose syrup is Yes for a Jain although dextrose is Check first, since the starch can be a root; asafoetida and stevia for a Jain; sucralose is written as obtained by plant harvest. Older and not touched: Rapeseed is filed as a root vegetable, and "Is oyster extract vegetarian?" is not read, because that pattern takes a food of one word.

## Editing the ontology by hand (benchmarks#25 to #31, 29 Dec 2026)

1. **A name points at one concept (#25).** Write refuses "Onion is also called aloo" and names Potato. Nothing of the line is kept, also when it holds other names or a new concept. A saved copy that already has a name on two concepts keeps it.
2. **An other name keeps its source (#26).** It gets the source a written fact gets, and a concept page lists each other name with where it came from. A name written before this, in a saved copy, says it was written by you, with no date, because the day was never kept.
3. **Remove one other name (#27).** Each other name on a concept page has a Remove. The page says what was removed, with Undo beside it, and Undo brings the name back with its source. A plural ("potatoes") still finds its concept without being listed, and the page says so. What you remove is kept in the saved copy as `gone`, so newly accepted entries do not bring it back.
4. **Remove a definition (#28).** The definition is a row of its own with a Remove, like a fact. Without it, nothing counts as that concept by itself any more: with the definition of Anantkay off, "Is potato an anantkay?" is no longer Yes. The facts stay, and so does the sentence that describes the concept, which the page cannot edit.
5. **Rename a concept (#29).** Facts, other names and sources stay on it, and so does its address and its id in the N3 download, so a link or an app that uses them still works. The old name stays as an other name with its source, because an app may still send it; it can be removed like any other name. A name another concept has is refused, and that concept is named. So "Dandelian" cannot become "Dandelion" while Dandelion leaf has "dandelion" as an other name: take it off there first. A new concept now also keeps who named it.
6. **Delete a concept nothing points to (#30).** "Points to" means a fact or a definition of another concept, or a lens with a rule, an allowance or a ruling on it. When something does, nothing is deleted and the page lists it, the first 30 of a long list. A deleted concept stays gone when newly accepted entries arrive, unless one of them points to it. Deleting one of the 35 products with published verdicts counts as moving its 4 verdicts: the status line says so after deleting Chicken biryani, and Lenses names it.
7. **Merge two concepts (#31).** Open the one that stays and write the name of the other. The one that stays gets the facts and names of both, each with its source; a fact or a name both had shows both sources, in the N3 download too for a fact. Facts, definitions and lens rules that pointed at the other one now point here, and its names find this one. A line that would say a concept is a type of itself is left out. Refused, with the reason: a process and a thing, two definitions, two concepts that one lens treats differently, a class the studio's own rules use, and a merge that would turn a No into a Yes for any lens. A Check first may become a Yes, because the other entry often says how the food is obtained; the page lists those answers.
8. **An answer never moves without a word (30 Dec 2026).** Each change on a concept page is made on a copy, reasoned over, and compared with what every lens said before, the entry that was merged away included. The page lists what moved, the answers that moved towards Yes first, and the names that now find another concept. Lines you add in Write are not compared like this: there the status line counts the published verdicts that moved, as before.

## Design reviews (critique, audit, finish review)

Scores, before and after the redesign (same contracts, separate reviewers each time):

1. Critique (Nielsen heuristics, out of 40): 23 before, 25 after. The after review still found two serious issues, both fixed below.
2. Audit (out of 20): 14 before (accessibility 2, performance 3, responsive 3, theming 3, integrity 3), 15 after (each 3), no P0 or P1 left.
3. Detector (`detect.mjs`): one finding both times, Space Grotesk as an overused font. Kept, because the brief pins it.

Fixes applied after the reviews (one batch, then `npm test` 87 of 87, multi-hop unchanged, label scores unchanged):

1. One line text such as "Is it safe?" was answered as an ingredient label with 19 Check first rows. `readLabel` now says whether it found an Ingredients heading (`heading`), and only a heading, a new line or a separator makes text a label. Check seen failing first.
2. A pasted label had no answer word. It now leads with "Which diet?", the four published lenses as questions, and one "What would settle the Check first answers" list; with your own diet written it answers for you. The pasted text stays in the box when you ask about it.
3. One example in the first view; the rest sit behind "More to try". Ask on an empty box says so and opens that list.
4. Terms defined where they first appear (lens, reasoner, HermiT, the ontology); answer colours only on the words No, Yes and Check first; "a Jain and nut free person" in plain words.
5. Sources read as the site and the page name, with the full address on hover; a step whose source repeats the step before says "as above" (the design review measured 1,307 px for the aloo bhujia steps at 390 px wide; I measured 1,089 px after, steps open).
6. The current view is announced (`aria-current="page"`), the tab title names the view, focus moves to the view's title on a view change, and the answer has a heading to jump to.
7. Smaller: the textarea scrolls a long paste, examples are full height targets, the status line keeps the reading width, label and question scratch pages are no longer dead links, "1 names" reads "1 name", allergen names the ontology does not know are marked, change log dates read day month year.

Not adopted, with the reason:

1. The finish reviewer's quieter button row, an unnumbered conclusion and an "An example" kicker: each changes the agreed Reference Entry system for little gain.
2. Graph edges stay muted grey (#626b77), not the hairline grey, because the hairline fails 3:1 contrast against paper.

Left as follow ups (not in this change):

1. The reasoner blocks the page for about 330 ms on a label question (measured by the audit); running it in a Web Worker would fix that, but the brief says not to change the reasoner.
2. The logo file is 2048 px wide; a smaller export would save bytes.
3. A ResizeObserver is never disconnected when the graph view closes.
4. Graph nodes can only be reached with a pointer, and graph labels cannot be read at 390 px.
5. Remove buttons on concept and lens pages act at once; drafted below as story 3.
6. Sources could sit in the empty right margin at 1440 px, like a reference book.

## Independent review (a reviewer that had not seen my reasoning, defects only)

It reran `npm test` (916 of 916) and `npm run multi-hop` (unchanged), reproduced 153 of 163 and the import counts, and found 17 defects; none touched a published verdict. Seven gave a wrong Yes on a label or diet a shopper could type. Fixed in one batch, the reader fixes test first (5 FAIL, then 92 of 92 ok), each rechecked in the page with the reviewer's own input:

1. "I don't eat eggs" made a diet with no rules, so everything was Yes. Now a word with two meanings stops the whole statement (`apply`), the page asks which one and saves nothing, and Write says "can mean … Name one" instead of "Already known".
2. "chicken seasoning (salt, sugar)" counted only salt and sugar. An unknown name with sub-items now counts as unknown (Check first), unless it is only a function name such as "Humectant".
3. "thickeners (412, 904)" counted only 412. Every code counts now, so shellac (904) makes it No for Vegan and Jain.
4. "nutritional yeast" cut the list short as if the nutrition table had started. The stop words now need "nutrition information", "facts" or "values".
5. A name the reader could not read (such as "घी") no longer passes as fine; it counts as unknown and the read says "1 not read".
6. Facts read from a pasted label were credited to the ontology's source. The steps now say "Read from the label you pasted" (or "Read from your question"), and the page is named "This label".
7. A "may contain" answer said "No rule of this lens applies" with no steps. It now gives the reason and the steps: the trace, the rule it falls under, and why that makes it Check first.
8. "Hello, can you help?" was answered as a label. Text ending in a question mark is never a label, and a one line list needs at least one name the ontology knows.
9. The pasted label now comes back when you return to Ask.
10. Closed world, FSSAI, INS and E numbers, and EYE are defined where they show. Red is now only on the word No: Remove, Delete, Reset, "Not understood" and the status line moved to ink. The lens jump links reach 24 px. A blank favicon stops the 404.
11. Doc claims corrected: the label set is 10 labels from ingredient-extraction and 2 OCR cases from image-to-text; target sizes are 44 px for buttons, fields, navigation and examples, at least 24 px for links in text and the Browse index; every fact points to a source entry, all to the seed's one entry today; the WordNet id is the bare form the WSD repos use (n07710616); the seed has no senses yet.

While checking, I reran `node imports.mjs` by mistake; it rewrote `imports/REVIEW.md` and `imports/off-compare.md` with the same figures (50 open, 0 published verdicts moved; 344 compared, 17 disagree).

Two findings needed Aaron's call, because they are lens rules no linked source settles (my brief says to stop and ask):

1. **May contain on the published lenses. Decided by Aaron in chat on 8 Dec 2026 ("Yes, keep it"):** "may contain" gives Check first under Vegan, Jain and FSSAI vegetarian whenever the lens does not clear the trace. A check then found one case that broke it: "May contain fish" gave Yes for FSSAI vegetarian, though fish on its own is Check first there (no rule hits fish, and no way of obtaining fish is written, while FSSAI vegetarian decides by how food is obtained). Fixed test first in `onto-core.js` `verdicts`: a trace now counts when a rule of the lens hits it or when it is not Yes on its own. Checks pin it: may contain egg is Check first for FSSAI vegetarian, Jain and Vegan; may contain milk for Vegan only; may contain fish for FSSAI vegetarian (it failed first: `suitable,caution,caution`). The steps show why, checked in the page: "no way of obtaining Fish is known, and Vegetarian decides by how food is obtained", then "Vegetarian does not clear Fish, so a trace of it is not assumed harmless: check first". After the fix: `npm test` 95 of 95, 916 of 916; `npm run multi-hop` unchanged; `node labels.mjs reader` 153 of 163, unchanged.
   I then searched for the same pattern, a Yes the lens never cleared. One reasoner run with a "may contain" label for every ingredient finds 0 cases, under all 18 lenses, of a trace that is not Yes on its own giving Yes. FSSAI vegetarian, the one lens that decides by how food is obtained, gives Yes to 0 ingredients with no known way of being obtained. Jain, Strict Jain and Vegan give no Yes to the classes of unstated source. The pattern remains in one place, question 2.
2. **Allergen lenses and unstated origin (fixed 9 Dec, Aaron's call: "Make them Check first").** All 14 EU allergen lenses said Yes to the 3 ingredients of unstated source (gelatin, the lecithin emulsifier, mono and diglycerides), because they decide by rules only and had no rule for an unstated source. Each now has two check first rules, on Additive of unstated origin and on Gelatin (source not stated), credited in the steps to "TalkingDB, a rule for the EU allergen lenses, 2026-12-09" with no outside link, because no source we hold says which additive comes from which allergen. Measured by running the reasoner with and without the new rules: 95 answers moved, every one from Yes to Check first (14 lenses on gelatin, lecithin, mono and diglycerides, aloo bhujia and fruit gummies; 13 on white sandwich bread, where Gluten free already said No; 12 on the chocolate whey bar, where Gluten free and Milk free already said No); 0 answers moved on any other lens. Three new checks failed first (3 FAIL), then passed. `npm test` 116 of 116, still 916 of 916; `multi_hop.json` unchanged. A visitor who saved a 2.3 state on the live site also gets the new rules, with their source (the upgrade now copies seed sources the saved state lacks; seen failing in the browser first: the step showed no source).

Left for later, drafted below or older than this change: a "Contains" sentence with brackets splits inside the bracket (story 7); a line that ends with a full stop inside a list ends the list (story 8); "Write what burdock is" replaces the whole Write draft; `#c=Potato%` throws in `readHash`; the graph style `width: 'label'` logs a deprecation warning; opening Graph loads cytoscape from jsdelivr.

## Findings

1. **E441 is not gelatine.** The brief listed E441 as gelatine; the INS list (CXG 36-1989, revised 2026) gives superglycerinated hydrogenated rapeseed oil, and Open Food Facts flags it vegan. Proposal p05 follows the INS list. E441, E542 and E913 are not in the EU Union list (1129/2011 Part B) as published.
2. **"vanaspati" still resolves to the class.** The class Hydrogenated vegetable oil has the other name "vanaspati", and the ingredient is named "Vanaspati (partially hydrogenated vegetable oil)". The exact name tier wins, so `ctx.concept("vanaspati")` returns `HydrogenatedOil`, not `Vanaspati`. Story drafted below.
3. **"burdock" is unknown.** The ingredient is named "Burdock root" with no other names, so "Can a Jain eat burdock?" answers "I do not know burdock yet". I did not add a partial name match, because that would be a guess. Story drafted below.
4. **The WSD demo picks the guava tree sense** (WordNet n12333530) though the fruit sense (n07765361) exists. Noted for the WSD owners; I did not edit that repo.
5. **Open Food Facts disagreements are mostly definitions.** Their vegetarian allows eggs, FSSAI's does not; their vegan says "maybe" for sugar, ours says yes. All 17 rows are in `imports/off-compare.md` with the entry each flag came from.
6. **Definitions had no source.** A definition written in the studio would have been credited to the seed. Fixed test first (`onto-nl.js` apply now stores `src`; `provOf` reads it).

## Stories drafted (not filed)

1. **Bug: Resolve "vanaspati" to the ingredient Vanaspati.** Input: `node -e "const NL=require('./onto-nl.js'),st=require('./ontology-seed.json');console.log(NL.makeContext(st).concept('vanaspati'))"` in `ontology-studio/`. Actual: `HydrogenatedOil` (the class). Expected: `Vanaspati`, or both senses listed. Where: the class `HydrogenatedOil` in `ontology-seed.json` lists "vanaspati" under `alt`; name tiers in `onto-nl.js:158`. A data decision for Aaron: move the name, or keep it on both.
2. **Data story: Add "burdock" as another name of Burdock root.** Input: ask "Can a Jain eat burdock?" in the studio. Actual: "I do not know “burdock” yet." Where: page `Burdock` in `ontology-seed.json` has `alt: []`. Needs a source line, like every name.
3. **Story: Confirm before a published lens rule is removed.** Input: Lenses view, Jain, press Remove on the first rule. Actual: the rule goes at once and verdicts move; undo is only on the Write view. Where: `index.html`, the `unrule` action (search `a === 'unrule'`). Found by the design review.
4. **Story: Keep the asked question in the page address.** Input: ask "Is honey vegan?", then reload. Actual: the address stays `#ask` and the answer is gone, so an answer cannot be linked. Where: `readHash` in `index.html`. Found by the design review.

5. **Story: Read "ok for" questions with no leading verb.** Input: `node -e "const NL=require('./onto-nl.js'),st=require('./ontology-seed.json');console.log(NL.parseQuestion('potato chips ok for jain?',NL.makeContext(st)))"` in `ontology-studio/`. Actual: `{kind: 'diet', lens: 'Jain', thing: 'potato chips ok'}`, so the page says "I do not know “potato chips ok” yet". Expected: thing `potato chips`, as "Are potato chips ok for a Jain?" already gives. Where: the "X for Y" pattern in `onto-nl.js:145`. Found by the design review.

6. **Data story: Mark which additives can come from an allergen.** Input: ask "Can a gluten free person eat emulsifier INS 322?" in the studio. Actual (since 9 Dec): "Check first", because every EU allergen lens is careful with every additive of unstated origin (the rule `tdb20261209` in `ontology-seed.json`). Expected: the additive rule only for the allergens a sourced fact says the additive can come from; for the rest no rule applies, so the answer is the plain check first of [tdb-symbolic-ai#65](https://github.com/TalkingDB/tdb-symbolic-ai/issues/65) (nothing found, not proven safe), never Yes. Before 9 Dec the same lenses said Yes to all of them, the unsafe side. Needs a source per additive and allergen, such as the EU 1169/2011 Annex II footnotes.
7. **Bug: Keep a bracket whole in a "Contains" sentence.** Input: "Ingredients: Sugar, Cocoa Solids, Milk Solids. Contains Added Flavours (Natural and Nature Identical Flavouring Substances)." Actual: two allergen items, "Added Flavours (Natural" and "Nature Identical Flavouring Substances)". Where: `onto-nl.js`, the `ALLERGEN` pattern and the split on " and " in `readLabel`. Found by the independent review.
8. **Bug: Read a list that continues after a line ending in a full stop.** Input: "Ingredients: sugar, salt." then a new line "Gelatine, garlic." Actual: `readLabel` reads 2 items, sugar and salt; gelatine and garlic are dropped without a word. Where: `END_PERIOD` in `onto-nl.js`. Found by the independent review.

## Assumptions and decisions

1. **Local server.** I serve the studio with `python -m http.server 8004 --bind 127.0.0.1` from this folder.
2. **The ingredient-extraction parser sends label text to the Open Food Facts web API.** My brief says to stop and ask before any tool sends product text outside. I did not send any. I ran it with the repo's recorded Open Food Facts answers (`tests/fixtures/off/label1..4.json`), which cover img1 to img4; sample-06 is refused before any call. The other 7 labels are marked "not run offline". Open question for Aaron: may I run it live on those 7 (sample labels and the two OCR cases)?
3. **ingred2 and ingred4 had no expected lists.** ingred2 prints the same English list as img2, so it uses img2's list. I typed ingred4's list from the printed text, counting a function name such as Humectant as an item, as the other labels do for EMULSIFIER.
4. **Today's reader** is scored on the label text exactly as pasted, because that is what the studio does today (no section finding).
5. **WordNet ids** come from our own WSD demo (wsd.talkingdb.io, WordNet 3.0, part of speech letter plus 8 digit offset, the same strings the WSD repos use). I sent it single ingredient words only. Downloading WordNet itself would need Aaron's yes, so I did not.
6. **Open Food Facts** was used only for its ingredient and additive taxonomies: I looked up generic ingredient names as taxonomy tag ids (for example `en:lysozyme`), never label text, products, barcodes or brands. The answers are saved in `imports/off-taxonomy-2026-12-08.json` (ODbL).
7. **EU allergen lenses are not published lenses.** They do not count in the 916, and their targets that the seed does not have yet (Celery, Crustacean, Hazelnut, Lupin, Mollusc, Sulphite, TreeNut, Wheat) apply once the concept exists; several are open proposals.
8. **Lens composition** takes the strictest answer (No, then Check first, then Yes). That is logic, not a judgement about any community's practice.
9. **Design direction.** Aaron delegated it. `outputs/docqa-next-2026-12-08/DESIGN.md` existed, so I followed it (read only). No concept seed and no image mockups, as the brief says. PRODUCT.md takes its facts from the brief.
10. **The page shows the Ask view before the reasoner loads,** so the question box is there at once; an answer asked meanwhile says the reasoner is still loading and fills in when it loads.
