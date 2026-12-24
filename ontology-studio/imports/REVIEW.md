# Import review, 2026-12-08

Proposals: 73. Accepted 7, rejected 0, open 66.

How to decide: in `imports/proposals.json` set `status` to `accepted` with `"accepted": {"by": name, "on": "YYYY-MM-DD"}`, or to `rejected`, and name the source that states each fact (third value) and each other name (`altSrc`). Then run `node imports.mjs --apply`, `node inline.mjs` and `npm test`.
Until then nothing here is used for a verdict. The verdict columns show what each lens would say if the proposal were accepted (No, Yes or Check first).
Published verdicts: adding all 73 proposals at once moves 0 of HermiT's published verdicts.

| id | change | concept | facts | FSSAI veg | Jain | Strict Jain | Vegan | Open Food Facts vegan / vegetarian | sources | needed by | status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| p01 | new concept | Lysozyme (INS 1105) | is a type of Egg; is obtained by EggProduction | No | No | No | No | maybe / yes | EU 231/2012 specifications; INS list 2026; Open Food Facts taxonomy |  | open |
| p02 | new concept | Lactitol (INS 966) | is a type of Dairy [tdb20261223]; is made from Milk [eu1169]; is obtained by Milking [tdb20261223] | Yes | Yes | Yes | No | no / yes | EU 231/2012 specifications; EU 1169/2011 Annex II; INS list 2026; Open Food Facts taxonomy |  | accepted |
| p03 | new concept | Bone phosphate (INS 542) | is a type of AnimalIngredient; is obtained by SlaughterByProduct | No | No | No | No | no / no | INS list 2026; EU 1129/2011 Union list; Open Food Facts taxonomy |  | open |
| p04 | new concept | Lanolin (INS 913) | is a type of AnimalIngredient | Check first | No | No | No | no / yes | INS list 2026; EU 1129/2011 Union list; Open Food Facts taxonomy |  | open |
| p05 | new concept | Superglycerinated hydrogenated rapeseed oil (INS 441) | is a type of HydrogenatedOil; is obtained by PlantHarvest | Yes | Yes | Yes | Yes | yes / yes | INS list 2026; EU 1129/2011 Union list; Open Food Facts taxonomy |  | open |
| p06 | new concept | L-cysteine (INS 920) | is a type of AdditiveOfUnstatedOrigin | Check first | Check first | Check first | Check first | maybe / maybe | EU 231/2012 specifications; INS list 2026; Open Food Facts taxonomy |  | open |
| p07 | new concept | Disodium guanylate (INS 627) | is a type of AdditiveOfUnstatedOrigin | Check first | Check first | Check first | Check first | maybe / maybe | EU 231/2012 specifications; INS list 2026; Open Food Facts taxonomy | img3 | open |
| p08 | new concept | Disodium inosinate (INS 631) | is a type of AdditiveOfUnstatedOrigin | Check first | Check first | Check first | Check first | maybe / maybe | EU 231/2012 specifications; INS list 2026; Open Food Facts taxonomy | img3 | open |
| p09 | new concept | Disodium 5'-ribonucleotides (INS 635) | is a type of AdditiveOfUnstatedOrigin | Check first | Check first | Check first | Check first | maybe / maybe | EU 231/2012 specifications; INS list 2026; Open Food Facts taxonomy |  | open |
| p10 | new concept | Citric acid (INS 330) | is a type of Ingredient; is obtained by PlantHarvest; is obtained by Fermentation | Yes | Yes | Yes | Yes | yes / yes | EU 231/2012 specifications; INS list 2026; Open Food Facts taxonomy | img2, ingred2 | open |
| p11 | new concept | Carrageenan (INS 407) | is a type of PlantAdditive; is obtained by PlantHarvest | Yes | Yes | Yes | Yes | yes / yes | EU 231/2012 specifications; INS list 2026; Open Food Facts taxonomy | img2, ingred2 | open |
| p12 | new concept | Ascorbic acid (INS 300) | is a type of AdditiveOfUnstatedOrigin | Check first | Check first | Check first | Check first | yes / yes | EU 231/2012 specifications; INS list 2026; Open Food Facts taxonomy | img1 | open |
| p13 | new concept | Monosodium glutamate (INS 621) | is a type of AdditiveOfUnstatedOrigin | Check first | Check first | Check first | Check first | yes / yes | EU 231/2012 specifications; INS list 2026; Open Food Facts taxonomy | img3 | open |
| p14 | new concept | Silicon dioxide (INS 551) | is a type of SaltOrMineral; is obtained by MineralSource | Yes | Yes | Yes | Yes |  | EU 231/2012 specifications; INS list 2026 | img3 | open |
| p15 | new concept | Potassium chloride (INS 508) | is a type of SaltOrMineral; is obtained by MineralSource | Yes | Yes | Yes | Yes | yes / yes | EU 231/2012 specifications; INS list 2026; Open Food Facts taxonomy | img3 | open |
| p16 | new concept | Potassium sorbate (INS 202) | is a type of AdditiveOfUnstatedOrigin | Check first | Check first | Check first | Check first |  | EU 231/2012 specifications; INS list 2026 | img2, ingred2 | open |
| p17 | new concept | Sodium citrate (INS 331) | is a type of AdditiveOfUnstatedOrigin | Check first | Check first | Check first | Check first | yes / yes | EU 231/2012 specifications; INS list 2026; Open Food Facts taxonomy | img2, ingred2 | open |
| p18 | new concept | Butylated hydroxyanisole (INS 320) | is a type of AdditiveOfUnstatedOrigin | Check first | Check first | Check first | Check first |  | EU 231/2012 specifications; INS list 2026 | img3 | open |
| p19 | new concept | Butylated hydroxytoluene (INS 321) | is a type of AdditiveOfUnstatedOrigin | Check first | Check first | Check first | Check first |  | EU 231/2012 specifications; INS list 2026 | img3 | open |
| p20 | new concept | Wheat | is a type of GlutenCereal [eu1169]; is obtained by PlantHarvest [tdb20261223] | Yes | Yes | Yes | Yes | yes / yes | EU 1169/2011 Annex II; Open Food Facts taxonomy | img1, sample-02-biscuit | accepted |
| p21 | new concept | Wheat starch | is made from Wheat; is a type of Wheat | Yes | Yes | Yes | Yes | yes / yes | EU 1169/2011 Annex II; Open Food Facts taxonomy | ingred4 | open |
| p22 | new concept | Whole wheat flour | is a type of WheatFlour | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | ingred4 | open |
| p23 | new concept | Fortified wheat flour | is a type of WheatFlour | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | ingred4 | open |
| p24 | new concept | Barley malt flour | is a type of Barley | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | img1 | open |
| p25 | new concept | Modified corn starch | is a type of CornStarch | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | img2, ingred2 | open |
| p26 | new concept | Celery | is a type of Vegetable [off]; is obtained by PlantHarvest [tdb20261223] | Yes | Yes | Yes | Yes | yes / yes | EU 1169/2011 Annex II; Open Food Facts taxonomy | img3 | accepted |
| p27 | new concept | Parsley | is a type of Vegetable; is obtained by PlantHarvest | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | img3 | open |
| p28 | new concept | Tree nut | is a type of NutOrSeed [off] | Check first | Yes | Yes | Yes | yes / yes | EU 1169/2011 Annex II; Open Food Facts taxonomy | img1 | accepted |
| p29 | new concept | Hazelnut | is a type of TreeNut [off]; is obtained by PlantHarvest [tdb20261223] | Yes | Yes | Yes | Yes | yes / yes | EU 1169/2011 Annex II; Open Food Facts taxonomy | img4 | accepted |
| p30 | new fact | Almond | is a type of TreeNut [eu1169] | Yes | Yes | Yes | Yes |  | EU 1169/2011 Annex II |  | accepted |
| p31 | new fact | Cashew | is a type of TreeNut [eu1169] | Yes | Yes | Yes | Yes |  | EU 1169/2011 Annex II |  | accepted |
| p32 | new concept | Roasted peanut | is a type of Peanut | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | sample-01-peanut-bar | open |
| p33 | new name | Soybean | also called "soy" | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | img1, img4, sample-03-noodles | open |
| p34 | new concept | Soybean oil | is a type of PlantOil; is made from Soybean; is obtained by PlantHarvest | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | img1 | open |
| p35 | new concept | Hydrolysed soy protein | is a type of PlantIngredient; is made from Soybean; is obtained by PlantHarvest | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | img3 | open |
| p36 | new concept | Vegetable oil (plant not stated) | is a type of PlantOil; is obtained by PlantHarvest | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | img4 | open |
| p37 | new concept | Whole milk | is a type of Milk | Yes | Yes | Yes | No | no / yes | Open Food Facts taxonomy | img2, ingred2 | open |
| p38 | new concept | Skimmed milk powder | is a type of MilkPowder | Yes | Yes | Yes | No | no / yes | label set; Open Food Facts taxonomy | img4 | open |
| p39 | new concept | Milk protein concentrate | is a type of Dairy; is made from Milk; is obtained by Milking | Yes | Yes | Yes | No | no / yes | Open Food Facts taxonomy | img2, ingred2 | open |
| p40 | new concept | Chicken broth | is a type of Chicken | No | No | No | No | no / no | Open Food Facts taxonomy | img3 | open |
| p41 | new concept | Iodised salt | is a type of Salt | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | sample-02-biscuit | open |
| p42 | new concept | High fructose corn syrup | is a type of SugarSweetener; is obtained by PlantHarvest | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | img3 | open |
| p43 | new concept | Invert sugar syrup | is a type of SugarSweetener; is made from Sugar; is obtained by PlantHarvest | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | sample-02-biscuit | open |
| p44 | new concept | Maltodextrin (starch not stated) | is a type of AdditiveOfUnstatedOrigin | Check first | Check first | Check first | Check first | yes / yes | EU 1169/2011 Annex II; Open Food Facts taxonomy | img3 | open |
| p45 | new concept | Reduced iron | is a type of SaltOrMineral; is obtained by MineralSource | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | img1 | open |
| p46 | new concept | Water | is a type of Ingredient; is obtained by MineralSource | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | img2, sample-04-juice, ingred2, ingred4 | open |
| p47 | new concept | Flavouring (source not stated) | is a type of AdditiveOfUnstatedOrigin | Check first | Check first | Check first | Check first | maybe / maybe | Open Food Facts taxonomy | img3, img4 | open |
| p48 | new concept | Natural flavouring (source not stated) | is a type of Flavouring | Check first | Check first | Check first | Check first | maybe / maybe | Open Food Facts taxonomy | img1 | open |
| p49 | new name | FreshTurmeric | also called "turmeric" | Yes | No | No | Yes | yes / yes | Open Food Facts taxonomy | img3 | open |
| p50 | new name | TurmericPowder | also called "turmeric" | Yes | Yes | Yes | Yes | yes / yes | Open Food Facts taxonomy | img3 | open |
| p51 | new fact | Celeriac | is a type of Celery [anaphylaxisuk20261223] | Yes | No | No | Yes |  | Anaphylaxis UK |  | open |
| p52 | new fact | CeleryStalk | is a type of Celery [anaphylaxisuk20261223] | Yes | Check first | Check first | Yes |  | Anaphylaxis UK |  | open |
| p53 | new concept | Whey | is a type of HighLactoseDairy [wikiwhey20261223]; is a type of UnstatedSource [tdb20261223]; is a type of OffVegetarianUnsure [off20261223]; is made from Milk [wikiwhey20261223]; is obtained by Milking [tdb20261223] | Check first | Check first | Check first | No | no / maybe | Wikipedia, Whey; Open Food Facts taxonomy, 23 Dec |  | open |
| p54 | new concept | Cocoa processed with alkali | is a type of Cocoa [off20261223] | Yes | Yes | Yes | Yes |  | Open Food Facts taxonomy, 23 Dec |  | open |
| p55 | new concept | Fractionated palm kernel oil | is a type of PalmKernelOil [off20261223] | Yes | Yes | Yes | Yes |  | Open Food Facts taxonomy, 23 Dec |  | open |
| p56 | new concept | Polysorbate 60 (INS 435) | is a type of AdditiveOfUnstatedOrigin [tdb20261223]; is a type of OffVeganUnsure [off20261223]; is a type of OffVegetarianUnsure [off20261223]; is made from SorbitolINS420 [cfr172836]; is made from FattyAcidsINS570 [cfr172836] | Check first | Check first | Check first | Check first | maybe / maybe | 21 CFR 172.836; Open Food Facts taxonomy, 23 Dec |  | open |
| p57 | new name | Thiamine | also called "thiamin mononitrate" | Check first | Check first | Check first | Check first |  | Open Food Facts taxonomy |  | open |
| p58 | new name | Oats | also called "whole grain oats" | Yes | Yes | Yes | Yes |  | Wikipedia, Whole grain |  | open |
| p59 | new concept | Soy milk | is a type of PlantIngredient [wdmilk20261224]; is made from Soybean [wdmilk20261224]; is obtained by PlantHarvest [tdb20261223] | Yes | Yes | Yes | Yes |  | Wikidata, 24 Dec |  | open |
| p60 | new concept | Almond milk | is a type of PlantIngredient [wdmilk20261224]; is made from Almond [wdmilk20261224]; is obtained by PlantHarvest [tdb20261223] | Yes | Yes | Yes | Yes |  | Wikidata, 24 Dec |  | open |
| p61 | new concept | Oat milk | is a type of PlantIngredient [wdmilk20261224]; is made from Oats [wdmilk20261224]; is obtained by PlantHarvest [tdb20261223] | Yes | Yes | Yes | Yes |  | Wikidata, 24 Dec |  | open |
| p62 | new concept | Rice milk | is a type of PlantIngredient [wdmilk20261224]; is made from Rice2 [wdmilk20261224]; is obtained by PlantHarvest [tdb20261223] | Yes | Yes | Yes | Yes |  | Wikidata, 24 Dec |  | open |
| p63 | new concept | Cashew milk | is a type of PlantIngredient [wdmilk20261224]; is made from Cashew [wdmilk20261224]; is obtained by PlantHarvest [tdb20261223] | Yes | Yes | Yes | Yes |  | Wikidata, 24 Dec |  | open |
| p64 | new concept | Almond butter | is a type of Almond [off20261223] | Yes | Yes | Yes | Yes |  | Open Food Facts taxonomy, 23 Dec; Wikidata, 24 Dec |  | open |
| p65 | new concept | Cashew butter | is a type of Cashew [wdmilk20261224] | Yes | Yes | Yes | Yes |  | Wikidata, 24 Dec |  | open |
| p66 | new concept | Coconut cream | is a type of Coconut [wdmilk20261224] | Yes | Yes | Yes | Yes |  | Wikidata, 24 Dec |  | open |
| p67 | new fact | DurumWheat | is a type of Wheat [off20261211] | Yes | Yes | Yes | Yes |  | Open Food Facts taxonomy, 11 Dec |  | open |
| p68 | new fact | EinkornWheat | is a type of Wheat [off20261211] | Yes | Yes | Yes | Yes |  | Open Food Facts taxonomy, 11 Dec |  | open |
| p69 | new fact | Emmer | is a type of Wheat [off20261211] | Yes | Yes | Yes | Yes |  | Open Food Facts taxonomy, 11 Dec |  | open |
| p70 | new fact | Couscous | is a type of Wheat [off20261211] | Yes | Yes | Yes | Yes |  | Open Food Facts taxonomy, 11 Dec |  | open |
| p71 | new fact | Seitan | is a type of Wheat [off20261211] | Yes | Yes | Yes | Yes |  | Open Food Facts taxonomy, 11 Dec |  | open |
| p72 | new fact | PorkGelatin | is a type of Pork [off20261211] | Check first | No | No | No |  | Open Food Facts taxonomy, 11 Dec |  | open |
| p73 | new fact | LardIng | is made from PorkMeat [tdb20261223] | No | No | No | No |  | TalkingDB |  | open |

## Why, and the source lines

**p01. Lysozyme (INS 1105).** The EU specification says it is obtained from hens' egg whites, so I put it under egg.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 1105 LYSOZYME ... Definition: Lysozyme is a linear polypeptide obtained from hens' egg whites consisting of 129 amino acids."
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "1105 Lysozyme Preservative preservative"
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:e1105 "E1105 - Lysozyme"; vegan: maybe; vegetarian: yes"

**p02. Lactitol (INS 966).** The EU specification says it is made from lactose, and Annex II lists it under milk products (as an exception to the milk allergen label). I put it under dairy.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 966 LACTITOL ... Definition: Lactitol is manufactured via catalytic hydrogenation of lactose"
* Regulation (EU) No 1169/2011, Annex II, substances or products causing allergies or intolerances (consolidated 1 January 2018) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011R1169-20180101): "7. Milk and products thereof (including lactose), except: (a) whey used for making alcoholic distillates ...; (b) lactitol;"
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "966 Lactitol Emulsifier emulsifier Sweetener sweetener Thickener texturizing agent"
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:e966 "E966 - Lactitol"; vegan: no; vegetarian: yes"

**p03. Bone phosphate (INS 542).** Only the INS name says bone; the EU list has no E 542, so I found no specification text. A person should confirm the origin before accepting.

* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "542 Bone phosphate Anticaking agent anticaking agent Emulsifier emulsifier Humectant moisture-retention agent Stabilizer stabilizer Thickener thickener"
* Commission Regulation (EU) No 1129/2011, Union list of food additives, Annex Part B (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32011R1129): "No row for E 542 in Annex Part B, so it is not on the EU Union list as published."
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:e542 "E542 - Bone phosphate"; vegan: no; vegetarian: no"

**p04. Lanolin (INS 913).** INS names it a glazing agent and Open Food Facts marks it not vegan. No source I read says how it is obtained, so I gave it no process, and FSSAI will say check first.

* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "913 Lanolin Glazing agent glazing agent"
* Commission Regulation (EU) No 1129/2011, Union list of food additives, Annex Part B (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32011R1129): "No row for E 913 in Annex Part B, so it is not on the EU Union list as published."
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:e913 "E913 - Lanolin"; vegan: no; vegetarian: yes"

**p05. Superglycerinated hydrogenated rapeseed oil (INS 441).** The brief listed E441 as gelatine. The 2026 INS list names 441 a rapeseed oil, so it is plant based; the EU list has no E 441.

* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "441 Superglycerinated hydrogenated rapeseed oil Emulsifier emulsifier"
* Commission Regulation (EU) No 1129/2011, Union list of food additives, Annex Part B (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32011R1129): "No row for E 441 in Annex Part B, so it is not on the EU Union list as published."
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:e441 "E441 - Superglycerinated hydrogenated rapeseed oil"; vegan: yes; vegetarian: yes"

**p06. L-cysteine (INS 920).** The EU specification rules out human hair but does not say what the source is, so the origin stays unstated.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 920 L-CYSTEINE ... Definition: L-cysteine hydrochloride or hydrochloride monohydrate. Human hair may not be used as a source for this substance"
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "920 Cysteine, L- and its hydrochlorides – sodium and potassium salts Flour treatment agent flour treatment agent"
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:e920 "E920 - l-cysteine"; vegan: maybe; vegetarian: maybe"

**p07. Disodium guanylate (INS 627).** The EU specification gives only the chemical name, not the source.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 627 DISODIUM GUANYLATE Synonyms Sodium guanylate; Sodium 5'-guanylate. Definition: Chemical name Disodium guanosine-5'-monophosphate"
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "627 Disodium 5’-guanylate Flavour enhancer flavour enhancer"
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:e627 "E627 - Disodium guanylate"; vegan: maybe; vegetarian: maybe"

**p08. Disodium inosinate (INS 631).** The EU specification gives only the chemical name, not the source.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 631 DISODIUM INOSINATE Synonyms Sodium inosinate; Sodium 5'-inosinate. Definition: Chemical name Disodium inosine-5'-monophosphate"
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "631 Disodium 5’-inosinate Flavour enhancer flavour enhancer"
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:e631 "E631 - Disodium inosinate"; vegan: maybe; vegetarian: maybe"

**p09. Disodium 5'-ribonucleotides (INS 635).** The EU specification gives only the chemical make up, not the source.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 635 DISODIUM 5'-RIBONUCLEOTIDE ... Disodium 5'-ribonucleotide is essentially a mixture of disodium inosine-5'-monophosphate and disodium guanosine-5'-monophosphate"
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "635 Disodium 5’-ribonucleotides Flavour enhancer flavour enhancer"
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:e635 "E635 - Disodium 5'-ribonucleotide"; vegan: maybe; vegetarian: maybe"

**p10. Citric acid (INS 330).** The EU specification allows lemon or pineapple juice, or fermentation with Candida or Aspergillus niger. A label does not say which, so I recorded both; a lens that objects to either will say so.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 330 CITRIC ACID ... Definition: Citric acid is produced from lemon or pineapple juice, by fermentation of carbohydrate solutions or other suitable media using Candida spp. or non-toxicogenic strains of Aspergillus niger"
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "330 Citric acid Acidity regulator acidity regulator Antioxidant antioxidant Colour-retention agent colour-retention agent Sequestrant sequestrant"
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:e330 "E330 - Citric acid"; vegan: yes; vegetarian: yes"

**p11. Carrageenan (INS 407).** The EU specification says it is extracted from red seaweeds.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 407 CARRAGEENAN ... Definition: Carrageenan is obtained by extraction with water or dilute aqueous alkali of strains of seaweeds of Gigartinaceae, Solieriaceae, Hypneaceae and Furcellariaceae, families of the class Rhodophyceae (red seaweeds)."
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "407 Carrageenan Bulking agent bulking agent Carrier carrier Emulsifier emulsifier Gelling agent gelling agent ..."
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:e407 "E407 - Carrageenan"; vegan: yes; vegetarian: yes"

**p12. Ascorbic acid (INS 300).** The EU specification gives only the chemical name, not the source.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 300 ASCORBIC ACID, L-ASCORBIC ACID ... Definition: Chemical name L-ascorbic acid; Ascorbic acid ..."
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "300 Ascorbic acid, L- Acidity regulator acidity regulator Antioxidant antioxidant Flour treatment agent flour treatment agent Sequestrant sequestrant"
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:e300 "E300 - Ascorbic acid"; vegan: yes; vegetarian: yes"

**p13. Monosodium glutamate (INS 621).** The EU specification gives only the chemical name, not the source.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 621 MONOSODIUM GLUTAMATE Synonyms Sodium glutamate; MSG. Definition: Chemical name Monosodium L-glutamate monohydrate"
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "621 Monosodium L-glutamate Flavour enhancer flavour enhancer"
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:e621 "E621 - Monosodium glutamate"; vegan: yes; vegetarian: yes"

**p14. Silicon dioxide (INS 551).** The EU specification says it is produced synthetically, by vapour phase hydrolysis or a wet process; it is a mineral, not plant or animal.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 551 SILICON DIOXIDE Synonyms Silica; Silicium dioxide. Definition: Silicon dioxide is an amorphous substance, which is produced synthetically by either a vapour-phase hydrolysis process ... or by a wet process"
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "551 Silicon dioxide, amorphous Anticaking agent anticaking agent Carrier carrier Antifoaming agent defoaming agent"

**p15. Potassium chloride (INS 508).** The EU specification names the minerals sylvine and sylvite as synonyms.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 508 POTASSIUM CHLORIDE Synonyms Sylvine; Sylvite. Definition: Chemical name Potassium chloride; Chemical formula KCl"
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "508 Potassium chloride Firming agent firming agent Flavour enhancer flavour enhancer Stabilizer ..."
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:potassium-chloride "undefined" < en:potassium; vegan: yes; vegetarian: yes"

**p16. Potassium sorbate (INS 202).** The EU specification gives only the chemical name, not the source.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 202 POTASSIUM SORBATE ... Definition: Chemical name Potassium sorbate; Potassium (E,E)-2,4-hexadienoate"
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "202 Potassium sorbate Preservative preservative"

**p17. Sodium citrate (INS 331).** The EU specification gives only the chemical name. Open Food Facts files it under minerals, but a citrate comes from citric acid, which can be made by fermentation, so I left the origin unstated.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 331 (i) MONOSODIUM CITRATE ... Definition: Chemical name Monosodium citrate; Monosodium salt of 2-hydroxy-1,2,3-propanetricarboxylic acid"
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "331 Sodium citrates 331(i) Sodium dihydrogen citrate Acidity regulator acidity regulator Emulsifier emulsifier ..."
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:sodium-citrate "sodium citrate" < en:sodium; vegan: yes; vegetarian: yes"

**p18. Butylated hydroxyanisole (INS 320).** The EU specification gives only the chemical name, not the source.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 320 BUTYLATED HYDROXYANISOLE (BHA) Synonyms BHA. Definition: Chemical name 3-Tertiary-butyl-4-hydroxyanisole ..."
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "320 Butylated hydroxyanisole Antioxidant antioxidant"

**p19. Butylated hydroxytoluene (INS 321).** The EU specification gives only the chemical name, not the source.

* Commission Regulation (EU) No 231/2012, specifications for food additives (as published) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32012R0231): "E 321 BUTYLATED HYDROXYTOLUENE (BHT) Synonyms BHT. Definition: Chemical name 2,6-Ditertiary-butyl-p-cresol ..."
* Codex Alimentarius CXG 36-1989, Class names and the International Numbering System for food additives (revised 2026) (https://codex.fao.org/restapi/searchstandard/CXG_036e.pdf?lang=en&id=428): "321 Butylated hydroxytoluene Antioxidant antioxidant"

**p20. Wheat.** Annex II names wheat among the cereals containing gluten.

* Regulation (EU) No 1169/2011, Annex II, substances or products causing allergies or intolerances (consolidated 1 January 2018) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011R1169-20180101): "1. Cereals containing gluten, namely: wheat (such as spelt and khorasan wheat), rye, barley, oats or their hybridised strains, and products thereof"
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:wheat "wheat" < en:cereal; vegan: yes (from en:cereal); vegetarian: yes (from en:cereal)"

**p21. Wheat starch.** Open Food Facts files it under starch; Annex II counts products of wheat with wheat, so I put it under wheat.

* Regulation (EU) No 1169/2011, Annex II, substances or products causing allergies or intolerances (consolidated 1 January 2018) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011R1169-20180101): "1. Cereals containing gluten, namely: wheat ... and products thereof"
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:wheat-starch "wheat starch" < en:starch; vegan: yes (from en:starch); vegetarian: yes (from en:starch)"

**p22. Whole wheat flour.** Open Food Facts files it under wheat flour, and lists the label's spelling as a synonym.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:whole-wheat-flour "whole wheat flour" < en:wheat-flour, en:wholemeal-flour; vegan: yes (from en:flour); vegetarian: yes (from en:flour)"

**p23. Fortified wheat flour.** Open Food Facts files it under wheat flour.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:fortified-wheat-flour "fortified wheat flour" < en:wheat-flour; vegan: yes (from en:flour); vegetarian: yes (from en:flour)"

**p24. Barley malt flour.** Open Food Facts files it under barley flour, and lists the label's spelling as a synonym.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:barley-malt-flour "barley malt flour" < en:barley-flour; vegan: yes (from en:cereal); vegetarian: yes (from en:cereal)"

**p25. Modified corn starch.** Open Food Facts files it under corn starch.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:modified-corn-starch "modified corn starch" < en:corn-starch, en:modified-starch; vegan: yes (from en:starch); vegetarian: yes (from en:starch)"

**p26. Celery.** Open Food Facts files it under stalk vegetable, then vegetable. Annex II names celery as an allergen.

* Regulation (EU) No 1169/2011, Annex II, substances or products causing allergies or intolerances (consolidated 1 January 2018) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011R1169-20180101): "9. Celery and products thereof;"
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:celery "celery" < en:stalk-vegetable; vegan: yes (from en:vegetable); vegetarian: yes (from en:vegetable)"

**p27. Parsley.** Open Food Facts files it under herb, then leaf vegetable, then vegetable.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:parsley "parsley" < en:herb, en:leaf-vegetable; vegan: yes (from en:herb); vegetarian: yes (from en:herb)"

**p28. Tree nut.** Annex II item 8 lists the nuts that count; peanuts are item 5, a separate allergen.

* Regulation (EU) No 1169/2011, Annex II, substances or products causing allergies or intolerances (consolidated 1 January 2018) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011R1169-20180101): "8. Nuts, namely: almonds, hazelnuts, walnuts, cashews, pecan nuts, Brazil nuts, pistachio nuts, macadamia or Queensland nuts, and products thereof"
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:tree-nut "tree nut" < en:nut; vegan: yes (from en:nut); vegetarian: yes (from en:nut)"

**p29. Hazelnut.** Open Food Facts files it under tree nut; Annex II item 8 names hazelnuts.

* Regulation (EU) No 1169/2011, Annex II, substances or products causing allergies or intolerances (consolidated 1 January 2018) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011R1169-20180101): "8. Nuts, namely: almonds, hazelnuts, ..."
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:hazelnut "hazelnut" < en:tree-nut; vegan: yes (from en:nut); vegetarian: yes (from en:nut)"

**p30. Almond.** Annex II item 8 names almonds.

* Regulation (EU) No 1169/2011, Annex II, substances or products causing allergies or intolerances (consolidated 1 January 2018) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011R1169-20180101): "8. Nuts, namely: almonds, ..."

**p31. Cashew.** Annex II item 8 names cashews.

* Regulation (EU) No 1169/2011, Annex II, substances or products causing allergies or intolerances (consolidated 1 January 2018) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011R1169-20180101): "8. Nuts, namely: ... cashews, ..."

**p32. Roasted peanut.** Open Food Facts files it under peanut.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:roasted-peanut "roasted peanut" < en:peanut; vegan: yes (from en:nut); vegetarian: yes (from en:nut)"

**p33. Soybean.** Open Food Facts lists soy as a synonym of soya, which the ontology already names.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:soya "soya"; vegan: yes; vegetarian: yes"

**p34. Soybean oil.** Open Food Facts files it under vegetable oil and lists these synonyms.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:soya-oil "soya oil" < en:vegetable-oil; vegan: yes (from en:vegetable-oil-and-fat); vegetarian: yes (from en:vegetable-oil-and-fat)"

**p35. Hydrolysed soy protein.** Open Food Facts files it under hydrolysed vegetable protein and soy protein.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:hydrolysed-soy-protein "hydrolysed soy protein" < en:hydrolysed-vegetable-protein, en:soy-protein; vegan: yes (from en:plant-protein); vegetarian: yes (from en:plant-protein)"

**p36. Vegetable oil (plant not stated).** Open Food Facts files it under vegetable oil and fat; the plant is not named.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:vegetable-oil "vegetable oil" < en:vegetable-oil-and-fat; vegan: yes (from en:vegetable-oil-and-fat); vegetarian: yes (from en:vegetable-oil-and-fat)"

**p37. Whole milk.** Open Food Facts files it under milk.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:whole-milk "whole milk" < en:milk; vegan: no (from en:milk); vegetarian: yes (from en:milk)"

**p38. Skimmed milk powder.** Open Food Facts files it under milk powder. "skim milk powder" is the spelling on label img4.

* The studio's label set (labels/label-set.json): "img4: ... skim milk powder ..."
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:skimmed-milk-powder "skimmed milk powder" < en:milk-powder; vegan: no (from en:milk-powder); vegetarian: yes (from en:milk-powder)"

**p39. Milk protein concentrate.** Open Food Facts files it under milk proteins, then animal protein.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:milk-protein-concentrate "milk protein concentrate" < en:milk-proteins; vegan: no (from en:animal-protein); vegetarian: yes (from en:milk-proteins)"

**p40. Chicken broth.** Open Food Facts files it under chicken, then poultry.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:chicken-broth "chicken broth" < en:chicken, en:poultry-broth; vegan: no (from en:poultry-broth); vegetarian: no (from en:poultry-broth)"

**p41. Iodised salt.** Open Food Facts files it under salt.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:iodised-salt "iodised salt" < en:salt; vegan: yes (from en:salt); vegetarian: yes (from en:salt)"

**p42. High fructose corn syrup.** Open Food Facts files it under glucose fructose syrup and added sugar; corn is a plant.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:high-fructose-corn-syrup "high fructose corn syrup" < en:glucose-fructose-syrup; vegan: yes (from en:fructose); vegetarian: yes (from en:fructose)"

**p43. Invert sugar syrup.** Open Food Facts files it under invert sugar and added sugar.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:invert-sugar-syrup "invert sugar syrup" < en:invert-sugar, en:sugar-syrup; vegan: yes (from en:sugar-syrup); vegetarian: yes (from en:sugar-syrup)"

**p44. Maltodextrin (starch not stated).** Made from starch, and the label does not say which plant. Annex II mentions wheat based maltodextrins, so wheat is one possible source, and potato starch would matter to a Jain.

* Regulation (EU) No 1169/2011, Annex II, substances or products causing allergies or intolerances (consolidated 1 January 2018) (https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011R1169-20180101): "1. Cereals containing gluten ... except: ... (b) wheat based maltodextrins;"
* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:maltodextrin "maltodextrin"; vegan: yes; vegetarian: yes"

**p45. Reduced iron.** Open Food Facts files it under iron, then minerals.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:reduced-iron "reduced iron" < en:iron; vegan: yes; vegetarian: yes"

**p46. Water.** Open Food Facts marks water vegan and vegetarian. I put it under the mineral source process so the FSSAI lens can rule; a person should confirm that process fits.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:water "water"; vegan: yes; vegetarian: yes"

**p47. Flavouring (source not stated).** Open Food Facts marks flavouring maybe vegan and maybe vegetarian: a flavouring can come from plant or animal sources.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:flavouring "flavouring"; vegan: maybe; vegetarian: maybe"

**p48. Natural flavouring (source not stated).** Open Food Facts files it under flavouring and lists these synonyms.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:natural-flavouring "natural flavouring" < en:flavouring; vegan: maybe; vegetarian: maybe"

**p49. FreshTurmeric.** "turmeric" can mean the fresh root or the powder. With this name on both, the studio asks which one instead of picking. Open Food Facts files turmeric under spice, which points to the powder.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:turmeric "turmeric" < en:spice; vegan: yes (from en:spice); vegetarian: yes (from en:spice)"

**p50. TurmericPowder.** The second sense of "turmeric"; see the proposal before this one.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:turmeric "turmeric" < en:spice; vegan: yes (from en:spice); vegetarian: yes (from en:spice)"

**p51. Celeriac.** Celeriac is the root of the celery plant, and the sheet lists it as a form of celery.

* Anaphylaxis UK, Celery Allergy fact sheet (https://www.anaphylaxis.org.uk/fact-sheet/celery-allergy/): "Celery is used in food in various forms, including: celery sticks celery leaves celery spice/salt celery seeds ... celery root (also known as celeriac)."

**p52. CeleryStalk.** The sheet lists celery sticks as a form of celery.

* Anaphylaxis UK, Celery Allergy fact sheet (https://www.anaphylaxis.org.uk/fact-sheet/celery-allergy/): "Celery is used in food in various forms, including: celery sticks celery leaves celery spice/salt celery seeds ... celery root (also known as celeriac)."

**p53. Whey.** The liquid left when milk is made into cheese. The same facts as Whey powder; whether animal rennet was used is not stated.

* Wikipedia, Whey (CC BY-SA 4.0) (https://en.wikipedia.org/wiki/Whey): "Whey is the liquid remaining after milk has been curdled and strained."
* Wikipedia, Whey (CC BY-SA 4.0) (https://en.wikipedia.org/wiki/Whey): "[Whey] The carbohydrates are mainly lactose."
* Open Food Facts ingredients and additives taxonomies (openfoodfacts-server, taxonomies/food/ingredients.txt and taxonomies/additives.txt) (https://github.com/openfoodfacts/openfoodfacts-server/tree/main/taxonomies): "en:whey "whey", "milk whey" < en:dairy; vegan: no; vegetarian: maybe"

**p54. Cocoa processed with alkali.** Cocoa treated with an alkali, also sold as Dutch process cocoa.

* Open Food Facts ingredients and additives taxonomies (openfoodfacts-server, taxonomies/food/ingredients.txt and taxonomies/additives.txt) (https://github.com/openfoodfacts/openfoodfacts-server/tree/main/taxonomies): "en:cocoa-processed-with-alkali "cocoa processed with alkali", "alkalized cocoa" < en:cocoa"

**p55. Fractionated palm kernel oil.** A part of palm kernel oil, separated by how it melts.

* Open Food Facts ingredients and additives taxonomies (openfoodfacts-server, taxonomies/food/ingredients.txt and taxonomies/additives.txt) (https://github.com/openfoodfacts/openfoodfacts-server/tree/main/taxonomies): "en:fractionated-palm-kernel-oil "fractionated palm kernel oil" < en:palm-kernel-oil"

**p56. Polysorbate 60 (INS 435).** Made with stearic acid, which can come from plants or animals. The same facts as Polysorbate 80.

* US Code of Federal Regulations, 21 CFR 172.836, Polysorbate 60 (https://www.ecfr.gov/current/title-21/section-172.836): "The food additive is manufactured by reacting stearic acid (usually containing associated fatty acids, chiefly palmitic) with sorbitol"
* Open Food Facts ingredients and additives taxonomies (openfoodfacts-server, taxonomies/food/ingredients.txt and taxonomies/additives.txt) (https://github.com/openfoodfacts/openfoodfacts-server/tree/main/taxonomies): "en:e435 "E435", "Polyoxyethylene sorbitan monostearate", "Polysorbate 60"; vegan: maybe; vegetarian: maybe"

**p57. Thiamine.** The United States spelling of thiamine mononitrate, which is already a name of Thiamine.

* Open Food Facts ingredients and additives taxonomies (Open Database License) (https://world.openfoodfacts.org/api/v2/taxonomy): "en:thiamin-mononitrate "thiamin mononitrate" < en:thiamin"

**p58. Oats.** Oats that keep the whole grain; "whole oats" is already a name of Oats.

* Wikipedia, Whole grain (CC BY-SA 4.0) (https://en.wikipedia.org/wiki/Whole_grain): "Whole grain sources include: ... Oats (including hull-less or naked oats)"

**p59. Soy milk.** Without its own entry the reader sees soybean and milk, and cannot say Yes to a vegan.

* Wikidata: plant milks and nut butters, their English names and what they are made from (P186) (https://www.wikidata.org/wiki/Q2640574): "Q192199 soy milk, "beverage made from soybeans"; subclass of plant milk (Q2640574)"

**p60. Almond milk.** Without its own entry the reader sees almond and milk, and cannot say Yes to a vegan.

* Wikidata: plant milks and nut butters, their English names and what they are made from (P186) (https://www.wikidata.org/wiki/Q2640574): "Q975953 almond milk, "plant milk manufactured from almonds"; made from almond, water"

**p61. Oat milk.** Without its own entry the reader sees oats and milk, and cannot say Yes to a vegan.

* Wikidata: plant milks and nut butters, their English names and what they are made from (P186) (https://www.wikidata.org/wiki/Q2640574): "Q20972637 oat milk, "type of plant milk"; made from oat, water"

**p62. Rice milk.** Without its own entry the reader sees rice and milk, and cannot say Yes to a vegan.

* Wikidata: plant milks and nut butters, their English names and what they are made from (P186) (https://www.wikidata.org/wiki/Q2640574): "Q715187 rice milk, "Plant milk made from rice"; made from rice, water"

**p63. Cashew milk.** Without its own entry the reader sees cashew and milk, and cannot say Yes to a vegan.

* Wikidata: plant milks and nut butters, their English names and what they are made from (P186) (https://www.wikidata.org/wiki/Q2640574): "Q108167316 cashew drink, also cashew milk, "plant milk made from cashew nuts""

**p64. Almond butter.** Ground almonds, filed like peanut butter. Without its own entry the reader sees almond and butter.

* Open Food Facts ingredients and additives taxonomies (openfoodfacts-server, taxonomies/food/ingredients.txt and taxonomies/additives.txt) (https://github.com/openfoodfacts/openfoodfacts-server/tree/main/taxonomies): "en:almond-butter "almond butter", "almond butters" < en:almond"
* Wikidata: plant milks and nut butters, their English names and what they are made from (P186) (https://www.wikidata.org/wiki/Q2640574): "Q4733896 almond butter, "nut butter made from almonds""

**p65. Cashew butter.** Ground cashews, filed like peanut butter.

* Wikidata: plant milks and nut butters, their English names and what they are made from (P186) (https://www.wikidata.org/wiki/Q2640574): "Q17113213 cashew butter, "nut butter made from cashews""

**p66. Coconut cream.** The thick part of coconut milk, filed like coconut milk.

* Wikidata: plant milks and nut butters, their English names and what they are made from (P186) (https://www.wikidata.org/wiki/Q2640574): "Q1139302 coconut cream, "thick coconut milk used as ingredient"; has part coconut"

**p67. DurumWheat.** "I do not eat wheat" then covers it. The Gluten free lens already says No to it.

* Open Food Facts ingredients and additives taxonomies (openfoodfacts-server, taxonomies/food/ingredients.txt and taxonomies/additives.txt) (https://github.com/openfoodfacts/openfoodfacts-server/tree/main/taxonomies): "en:durum-wheat "durum wheat" < en:wheat"

**p68. EinkornWheat.** "I do not eat wheat" then covers it. The Gluten free lens already says No to it.

* Open Food Facts ingredients and additives taxonomies (openfoodfacts-server, taxonomies/food/ingredients.txt and taxonomies/additives.txt) (https://github.com/openfoodfacts/openfoodfacts-server/tree/main/taxonomies): "en:einkorn-wheat "einkorn wheat" < en:wheat"

**p69. Emmer.** "I do not eat wheat" then covers it. The Gluten free lens already says No to it.

* Open Food Facts ingredients and additives taxonomies (openfoodfacts-server, taxonomies/food/ingredients.txt and taxonomies/additives.txt) (https://github.com/openfoodfacts/openfoodfacts-server/tree/main/taxonomies): "en:emmer "emmer" < en:wheat"

**p70. Couscous.** "I do not eat wheat" then covers it. The Gluten free lens already says No to it.

* Open Food Facts ingredients and additives taxonomies (openfoodfacts-server, taxonomies/food/ingredients.txt and taxonomies/additives.txt) (https://github.com/openfoodfacts/openfoodfacts-server/tree/main/taxonomies): "en:couscous "couscous" < en:wheat"

**p71. Seitan.** "I do not eat wheat" then covers it. The Gluten free lens already says No to it.

* Open Food Facts ingredients and additives taxonomies (openfoodfacts-server, taxonomies/food/ingredients.txt and taxonomies/additives.txt) (https://github.com/openfoodfacts/openfoodfacts-server/tree/main/taxonomies): "en:seitan "seitan" < en:wheat"

**p72. PorkGelatin.** "I do not eat pork" then covers it.

* Open Food Facts ingredients and additives taxonomies (openfoodfacts-server, taxonomies/food/ingredients.txt and taxonomies/additives.txt) (https://github.com/openfoodfacts/openfoodfacts-server/tree/main/taxonomies): "en:pork-gelatin "pork gelatin" < en:gelatin, en:pork"

**p73. LardIng.** "I do not eat pork" then covers it. Open Food Facts files lard under pork fat, and pork fat under animal fat, not under pork.

* TalkingDB, our own placement where no quoted line states it: "Lard is fat rendered from pigs, as its page in the studio already says."

## Published concepts checked against their sources

| concept | code | ours | source line | agrees |
|---|---|---|---|---|
| Carmine | E120 | type of insect colour, obtained by insect killing | E 120 COCHINEAL, CARMINIC ACID, CARMINES ... Definition: Carmines and carminic acid are obtained from aqueous, aqueous alcoholic or alcoholic extracts from Cochineal, which consists of the dried bodies of the female insect Dactylopius coccus Costa. | yes |
| Shellac | E904 | type of insect resin, obtained by lac harvest | E 904 SHELLAC ... Definition: Shellac is the purified and bleached lac, the resinous secretion of the insect Laccifer (Tachardia) lacca Kerr | yes |
| BeeswaxIng | E901 | type of beeswax, obtained by beekeeping | E 901 BEESWAX, WHITE AND YELLOW ... Definition: Yellow bees wax is the wax obtained by melting the walls of the honeycomb made by the honey bee, Apis mellifera L., with hot water | yes |
| Emulsifier | E322 | additive of unstated origin | E 322 LECITHINS ... Definition: Lecithins are mixtures or fractions of phosphatides obtained by physical procedures from animal or vegetable foodstuffs | yes |
| MonoDiglycerides | E471 | additive of unstated origin | E 471 MONO- AND DIGLYCERIDES OF FATTY ACIDS ... Definition: Mono- and diglycerides of fatty acids consist of mixtures of glycerol mono-, di- and triesters of fatty acids occurring in food oils and fats. | yes |
| GuarGum | E412 | plant or algae additive, obtained by plant harvest | E 412 GUAR GUM ... Definition: Guar gum is the ground endosperm of the seeds of strains of the guar plant, Cyamopsis tetragonolobus (L.) Taub. | yes |
| Pectin | E440 | plant or algae additive, obtained by plant harvest | E 440 (i) PECTIN ... It is obtained by extraction in an aqueous medium of strains of appropriate edible plant material, usually citrus fruits or apples. | yes |
| Sucralose | E955 | non sugar sweetener, obtained by plant harvest | E 955 SUCRALOSE ... Definition: Chemical name 1,6-Dichloro-1,6-dideoxy-β-D-fructofuranosyl-4-chloro-4-deoxy-α-D-galactopyranoside | not settled: The specification gives only the chemical name, so it neither confirms nor contradicts "obtained by plant harvest". I left the published fact alone. |

## Not proposed, and why

* acidity regulator, antioxidant, emulsifier, humectant, preservative, raising agent, flour treatment agent: A role word alone names no ingredient; the reader keeps it as the item's role when a name or code follows.
* niacin, riboflavin, thiamin mononitrate: Added vitamins: the ontology has no class for them yet, and the sources I read do not state their origin.
* tolic acid, rosemary pact, fat-reduced cocua powder: Words misread on the label photo: a name should not be added for a misreading.
* cooked chicken, degermed yellow cornmeal, enriched wheat flour, enriched unbleached flour wheat flour, leavening baking soda, mango pulp, honey powder, interesterified soybean oil, sodium acid pyrophosphate, edible vegetable oil, added flavours, contains permitted natural colour: No Open Food Facts entry by taxonomy id, and no other source I read names them. Each needs a person or a reader rule for its qualifier.
* dark chocolate paste, protein blend, seasoning, noodles: Compound items whose own list is on the label; the reader already reads their bracket lists.
* bacterial cultures, natural: Too vague to place without a source.
* eggs, sugars: Already known: two senses each, and both senses give the same answer, so the studio answers and says so.
