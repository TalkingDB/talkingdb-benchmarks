// Adds open data to the ontology: ingredients and additives from the Open Food Facts taxonomies (ODbL 1.0) and
// dishes from Wikidata (CC0 1.0), each concept, fact and other name with its source.
//   node expand.mjs snapshot <ingredients.txt> <additives.txt> <wd-dishes.json>
//        read the raw downloads, keep only the entries used, save them in imports/expand-2026-12-11.json
//   node expand.mjs     rebuild the imported part of ontology-seed.json from that file, write imports/EXPAND.md
// Rebuilding is repeatable: everything an earlier run added (by its source ids) is taken out first.
// Exit 1 when the import would move a published HermiT verdict.
import { createRequire } from "module";
import { readFileSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";
const require = createRequire(import.meta.url);
const { reasonStream } = require("eyeling");
const Core = require("./onto-core.js");
const NL = require("./onto-nl.js");
const here = (f) => new URL("./" + f, import.meta.url);

const DATE = "2026-12-11", SNAP = "imports/expand-2026-12-11.json";
const S = { off: "off20261211", wd: "wd20261211", map: "tdbmap20261211", name: "tdbname20261211" };
const MINE = new Set(Object.values(S));
const SOURCES = {
  [S.off]: { kind: "imported", by: "Open Food Facts ingredients and additives taxonomies (openfoodfacts-server, taxonomies/food/ingredients.txt and taxonomies/additives.txt)", date: DATE,
    url: "https://github.com/openfoodfacts/openfoodfacts-server/tree/main/taxonomies", license: "ODbL 1.0 (Open Food Facts database), contents DbCL 1.0",
    note: "Names, other names, parents and the vegan and vegetarian flags of each entry, read on 11 Dec 2026 and kept in " + SNAP + ". Taxonomy entries only, never product records." },
  [S.wd]: { kind: "imported", by: "Wikidata: dishes, their English names and other names, and what they are made from (P186) or have as parts (P527)", date: DATE,
    url: "https://query.wikidata.org/", license: "CC0 1.0",
    note: "Wikidata lists what a dish can be made from, often several variants (biryani lists chicken, fish, egg and meat), so these are kept as may contain, never contains. Product types (candy, bread, ice cream and others) are Wikidata items too, and a dish whose Wikidata class is one of them is a type of it." },
  [S.map]: { kind: "written", by: "TalkingDB, the placement table in expand.mjs", date: DATE,
    note: "Puts each imported entry in an existing group and a way of obtaining food, from its Open Food Facts parents. A plant entry whose Jain status the source does not settle goes to Plant food not reviewed for Jain rules. It also names the product type of seven example products whose name states it (fruit gummies are candy), and adds the check first rules for what Open Food Facts marks maybe or no. On 29 December 2026 it put rapeseed under Seed, where Open Food Facts files it under root vegetables (https://en.wikipedia.org/wiki/Rapeseed)." },
  [S.name]: { kind: "derived", by: "The studio's name reader, on the English name of the entry or dish", date: DATE,
    note: "A name states a part: chicken curry names chicken, almond oil names almond. Names with veg, mock, eggless, free or flavour are not read." }
};

// ---------- reading the raw downloads ----------
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9\u0080-￿]+/g, "-").replace(/^-|-$/g, "");
function parseTaxonomy(text) {
  const out = {}, byName = {};
  for (const b of text.replace(/\r/g, "").split(/\n\s*\n/)) {
    const lines = b.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
    if (!lines.length || /^(synonyms|stopwords):/.test(lines[0])) continue;
    const e = { names: {}, parents: [], props: {} }; let id = null;
    for (const l of lines) {
      let m;
      if ((m = /^<\s*([a-z]{2,3}):\s*(.+)$/.exec(l))) e.parents.push(m[1] + ":" + m[2].trim());
      else if ((m = /^([a-z_0-9]+):([a-z]{2,3}):\s*(.*)$/.exec(l))) { if (m[2] === "en") e.props[m[1]] = m[3].trim(); }
      else if ((m = /^([a-z]{2,3}):\s*(.+)$/.exec(l))) {
        const names = m[2].split(/\s*,\s*/).map((x) => x.trim()).filter(Boolean);
        e.names[m[1]] = names;
        if (!id) id = m[1] + ":" + norm(names[0]);
      }
    }
    if (!id) continue;
    out[id] = e;
    for (const [lang, ns] of Object.entries(e.names)) for (const n of ns) if (!byName[lang + ":" + norm(n)]) byName[lang + ":" + norm(n)] = id;
  }
  for (const e of Object.values(out)) e.parents = e.parents.map((p) => { const i = p.indexOf(":"); return byName[p.slice(0, i) + ":" + norm(p.slice(i + 1))]; }).filter(Boolean);
  // keep English names and the properties the import reads
  const keep = ["vegan", "vegetarian", "wikidata", "e_number", "allergens", "ciqual_food_code", "usda_ndb_code", "ifct_food_code"];
  const kids = {}; Object.values(out).forEach((e) => e.parents.forEach((p) => { kids[p] = (kids[p] || 0) + 1; }));
  for (const [k, e] of Object.entries(out)) out[k] = { en: e.names.en || [], parents: e.parents, kids: kids[k] || 0, props: Object.fromEntries(keep.filter((x) => e.props[x]).map((x) => [x, e.props[x]])) };
  return out;
}

// ---------- placement ----------
// Open Food Facts entry -> where it goes. t: groups, o: ways of obtaining, g: grows, m: made from. Nearest ancestor wins.
const B = (t, o, more) => { const x = Object.assign({ t, o: o ? [o] : [] }, more || {}); if (x.m) { x.mm = x.m; delete x.m; } return x; };
const UNSTATED = B(["UnstatedSource"]);
const BRANCH = {
  "en:root-vegetable": B(["RootVegetableWikipedia"], "PlantHarvest", { g: ["Underground"] }),
  // filed under root vegetables too, but the plant is grown for its seed: https://en.wikipedia.org/wiki/Rapeseed (benchmarks#37)
  "en:rapeseed": B(["Seed"], "PlantHarvest"),
  "en:onion-family-vegetable": B(["AlliumBulb"], "PlantHarvest"),
  "en:mushroom": B(["Fungus"], "FungusCulture"), "en:yeast": B(["Fungus"], "FungusCulture"),
  "en:leaf-vegetable": B(["LeafyVegetable"], "PlantHarvest", { g: ["AboveGround"] }),
  "en:vegetable": B(["Vegetable", "JainUnreviewed"], "PlantHarvest"), "en:fruit-vegetable": B(["FruitVegetable", "JainUnreviewed"], "PlantHarvest"),
  "en:fruit": B(["Fruit", "JainUnreviewed"], "PlantHarvest"),
  "en:juice": B(["JainUnreviewed"], "PlantHarvest"), "en:fruit-juice": B(["Fruit", "JainUnreviewed"], "PlantHarvest"),
  "en:herb": B(["JainUnreviewed"], "PlantHarvest"), "en:spice": B(["Spice", "JainUnreviewed"], "PlantHarvest"),
  "en:plant": B(["JainUnreviewed"], "PlantHarvest"),
  "en:poultry": B(["Poultry"], "SlaughterFlesh"), "en:pork-meat": B(["Pork"], "SlaughterFlesh"),
  "en:beef-meat": B(["RedMeat"], "SlaughterFlesh"), "en:lamb-meat": B(["RedMeat"], "SlaughterFlesh"), "en:goat-meat": B(["RedMeat"], "SlaughterFlesh"),
  "en:mutton": B(["RedMeat"], "SlaughterFlesh"), "en:veal-meat": B(["RedMeat"], "SlaughterFlesh"),
  "en:meat": B(["Meat"], "SlaughterFlesh"), "en:animal-fat": B(["AnimalFat"], "SlaughterFlesh"), "en:lard": B(["Lard"], "SlaughterFlesh"),
  "en:fish": B(["Fish"], "Fishing"), "en:crustacean": B(["Crustacean"], "Fishing"), "en:mollusc": B(["Mollusc"], "Fishing"), "en:shellfish": B(["Shellfish"], "Fishing"),
  "en:egg": B(["Egg"], "EggProduction"),
  "en:butter": B(["Butter"], "Milking", { m: ["Milk"] }), "en:butterfat": B(["Dairy"], "Milking", { m: ["Milk"] }),
  "en:dairy": B(["Dairy"], "Milking", { m: ["Milk"] }), "en:lactose": B(["Dairy"], "Milking", { m: ["Milk"] }),
  "en:gelatin": B(["GelatinOfUnstatedSource"], "SlaughterByProduct"), "en:collagen": B(["GelatinOfUnstatedSource"], "SlaughterByProduct"),
  "en:alcohol": B(["AlcoholicIngredient"], "Fermentation"),
  "en:wheat": B(["GlutenCereal"], "PlantHarvest"), "en:barley": B(["GlutenCereal"], "PlantHarvest"), "en:rye": B(["GlutenCereal"], "PlantHarvest"),
  "en:spelt": B(["GlutenCereal"], "PlantHarvest"), "en:triticale": B(["GlutenCereal"], "PlantHarvest"), "en:khorasan-wheat": B(["GlutenCereal"], "PlantHarvest"),
  "en:gluten": B(["GlutenCereal"], "PlantHarvest", { m: ["Wheat"] }),
  "en:oat": B(["OatCereal"], "PlantHarvest"), "en:rice": B(["GlutenFreeCereal"], "PlantHarvest"), "en:corn": B(["GlutenFreeCereal"], "PlantHarvest"),
  "en:millet": B(["Millet"], "PlantHarvest"), "en:sorghum": B(["Millet"], "PlantHarvest"), "en:teff": B(["Millet"], "PlantHarvest"),
  "en:buckwheat": B(["PseudoCereal"], "PlantHarvest"), "en:amaranth": B(["PseudoCereal"], "PlantHarvest"), "en:quinoa": B(["PseudoCereal"], "PlantHarvest"),
  "en:cereal": B(["Cereal"], "PlantHarvest"), "en:flour": UNSTATED,
  "en:pulse": B(["Pulse"], "PlantHarvest"), "en:legume": B(["Pulse"], "PlantHarvest"), "en:soya": B(["Pulse"], "PlantHarvest", { m: ["Soybean"] }),
  "en:tree-nut": B(["TreeNut"], "PlantHarvest"), "en:nut": B(["NutOrSeed"], "PlantHarvest"), "en:seed": B(["NutOrSeed"], "PlantHarvest"),
  "en:vegetable-oil": B(["PlantOil"], "PlantHarvest"), "en:vegetable-fat": B(["PlantOil"], "PlantHarvest"),
  "en:palm-oil-and-fat": B(["TropicalOil"], "PlantHarvest"), "en:palm-kernel-oil-and-fat": B(["TropicalOil"], "PlantHarvest"),
  "en:oil-and-fat": UNSTATED, "en:oil": UNSTATED, "en:fat": UNSTATED,
  "en:added-sugar": B(["SugarSweetener"], "PlantHarvest"), "en:sugar": B(["SugarSweetener"], "PlantHarvest"),
  "en:water": B(["Ingredient"], "MineralSource"),
  "en:starch": UNSTATED, "en:modified-starch": UNSTATED,
  "en:potato-starch": B(["TuberStarch"], "PlantHarvest", { m: ["Potato"] }), "en:tapioca": B(["TuberStarch"], "PlantHarvest", { m: ["Cassava"] }),
  "en:sago": B(["TuberStarch"], "PlantHarvest"), "en:arrowroot-powder": B(["TuberStarch"], "PlantHarvest", { m: ["Arrowroot"] }),
  "en:wheat-starch": B(["GlutenCereal"], "PlantHarvest", { m: ["Wheat"] }), "en:rice-starch": B(["GlutenFreeCereal"], "PlantHarvest"), "en:pea-starch": B(["Pulse"], "PlantHarvest"),
  "en:coffee": B(["CaffeineSource"], "PlantHarvest"), "en:tea": B(["CaffeineSource"], "PlantHarvest"), "en:cocoa": B(["CaffeineSource"], "PlantHarvest"),
  "en:algae": B(["PlantAdditive"], "PlantHarvest"), "en:vinegar": B(["JainUnreviewed"], "Fermentation"),
  "en:flavouring": UNSTATED, "en:protein": UNSTATED, "en:fiber": UNSTATED, "en:enzyme": UNSTATED, "en:extract": UNSTATED,
  "en:essential-oil": UNSTATED, "en:ferment": UNSTATED, "en:prebiotics": UNSTATED, "en:puree": UNSTATED, "en:concentrate": UNSTATED,
  "en:animal": B(["AnimalIngredient"]),
  // compound or undecided: composition not stated, or cheese, whose rennet is not stated
  ...Object.fromEntries(["en:cheese", "en:preparation", "en:dough", "en:bread", "en:biscuit", "en:filling", "en:coating", "en:sauce", "en:condiment",
    "en:chocolate", "en:jam", "en:broth", "en:fond", "en:margarine", "en:varietal"].map((k) => [k, { skip: true }]))
};
// Open Food Facts entries that are the targets the EU allergen lenses already name
const FORCE_ID = { "en:wheat": "Wheat", "en:crustacean": "Crustacean", "en:tree-nut": "TreeNut", "en:hazelnut": "Hazelnut", "en:celery": "Celery", "en:mollusc": "Mollusc", "en:lupin-bean": "Lupin" };
// Open Food Facts allergen tags -> the concept a part is made from
const ALLERGEN = { "en:milk": "Milk", "en:gluten": "Wheat", "en:soybeans": "Soybean", "en:peanuts": "Peanut", "en:sesame-seeds": "Sesame", "en:mustard": "MustardSeed",
  "en:celery": "Celery", "en:lupin": "Lupin", "en:fish": "Fish", "en:crustaceans": "Crustacean", "en:molluscs": "Mollusc", "en:eggs": "Egg", "en:nuts": "TreeNut",
  "en:sulphur-dioxide-and-sulphites": "Sulphite" };
// a plant food that an allergen lens names; its name in another entry's name states it ("almond oil" names almond)
const NAMED_PLANTS = ["Almond", "Cashew", "Hazelnut", "Peanut", "Soybean", "Sesame", "MustardSeed", "Wheat", "Celery", "Lupin", "Coconut"];

const NEW_CLASSES = [
  { id: "JainUnreviewed", name: "Plant food not reviewed for Jain rules", facts: [["typeOf", "PlantIngredient"]],
    text: "A plant food added from Open Food Facts, which does not say which part of the plant it is or how many seeds it has. The Jain lenses say check first for it until someone places it." },
  { id: "UnstatedSource", name: "Ingredient whose source is not stated", facts: [["typeOf", "AdditiveOfUnstatedOrigin"]],
    text: "An ingredient named without its source, such as flour, starch, fat or flavouring. Every lens that cares about the source says check first." },
  { id: "TreeNut", name: "Tree nut", facts: [["typeOf", "NutOrSeed"]], text: "Nuts that grow on trees, as Open Food Facts groups them.", off: "en:tree-nut" },
  { id: "Crustacean", name: "Crustacean", facts: [["typeOf", "Shellfish"]], text: "Crabs, lobsters, prawns and their kind, as Open Food Facts groups them.", off: "en:crustacean" },
  { id: "Mollusc", name: "Mollusc", facts: [["typeOf", "Shellfish"]], text: "Mussels, clams, squid and their kind, as Open Food Facts groups them.", off: "en:mollusc" },
  { id: "Sulphite", name: "Sulphites", facts: [["typeOf", "MineralAdditive"]], text: "Sulphur dioxide and sulphites, EU allergen 12 (Regulation 1169/2011, Annex II).",
    src: ["https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011R1169-20180101"] },
  { id: "Dish", name: "Dish (recipe varies)", facts: [["typeOf", "Product"]],
    text: "A dish from Wikidata. Recipes vary, so a dish is never answered Yes: its name can rule it out, and what recipes for it can use is a may contain." },
  // Open Food Facts flags an entry vegan or vegetarian "maybe" or "no" without saying why. The entry is kept, and the
  // lenses that care say check first, citing the flag, so the import never adds a Yes the source disputes.
  { id: "OffVeganUnsure", name: "Not marked vegan by Open Food Facts", facts: [],
    text: "Ingredients that Open Food Facts marks vegan: maybe or vegan: no, such as cane sugar and fruit juice. It does not say why. The Vegan lens says check first for them." },
  { id: "OffVegetarianUnsure", name: "Not marked vegetarian by Open Food Facts", facts: [],
    text: "Ingredients that Open Food Facts marks vegetarian: maybe or vegetarian: no, such as juice concentrate and kefir. It does not say why. The Vegetarian, Jain and Strict Jain lenses say check first for them." }
];
const UNSURE = [["vegan", "OffVeganUnsure", ["Vegan"]], ["vegetarian", "OffVegetarianUnsure", ["Vegetarian", "Jain", "StrictJain"]]];

// Product types from Wikidata (CC0). A dish whose Wikidata class is one of these items is a type of it, and so are the
// example products named in TYPE_OF. "I eat candies with gelatin" needs Candy to exist.
const PRODUCT_TYPES = [["candy", "Candy"], ["chewing gum", "ChewingGum"], ["marshmallow", "Marshmallow"], ["ice cream", "IceCream"],
  ["biscuit", "Biscuit"], ["cake", "Cake"], ["bread", "Bread"], ["breakfast cereal", "BreakfastCereal"], ["dessert", "Dessert"]];
const TYPE_OF = { FruitGummies: "Candy", VegGummies: "Candy", CandyChocolates: "Candy", WhiteBread: "Bread", GarlicBread: "Bread", RagiCookies: "Biscuit", TiramisuCup: "Dessert" };
// Well known: Wikipedia and its sister sites have a page on it in at least this many languages (Wikidata sitelinks,
// read 11 Dec 2026), or, for an ingredient, the Indian Food Composition Tables list it (an IFCT code in Open Food Facts).
const WELL_KNOWN = { ingredient: 30, dish: 20, indianDish: 8 };
// Wikidata items of Indian origin that came back as food but are an ingredient, not a dish
const NOT_KINDS = { "en:kimchi": "a dish, not a kind of white cabbage as the taxonomy files it: kimchi recipes add garlic, ginger and often salted seafood" };
const NOT_DISHES = { Q426850: "a chili pepper, not a dish", Q1987316: "a flour, not a dish", Q6789588: "a rice variety, not a dish" };

const SKIP_WORDS = /\b(?:organic|bio|from|category|free[- ]range|barn|caged|in variable proportion)\b/i;

export function build(seed, snap) {
  const st = JSON.parse(JSON.stringify(seed));
  // take out what an earlier run added
  st.pages = st.pages.filter((p) => !MINE.has(p.from));
  st.pages.forEach((p) => {
    p.facts = p.facts.filter((f) => !MINE.has(f[2]));
    if (p.altSrc) { p.alt = p.alt.filter((a) => !MINE.has(p.altSrc[a])); Object.keys(p.altSrc).forEach((a) => { if (MINE.has(p.altSrc[a])) delete p.altSrc[a]; }); if (!Object.keys(p.altSrc).length) delete p.altSrc; }
  });
  st.lenses.forEach((L) => { L.rules = L.rules.filter((r) => !MINE.has(r.prov)); });
  MINE.forEach((k) => delete st.sources[k]);
  Object.assign(st.sources, JSON.parse(JSON.stringify(SOURCES)));
  const log = { skipped: [], names: [], dishes: [], placed: 0,
    before: { all: st.pages.length, ingredient: st.pages.filter((p) => p.kind === "ingredient").length, product: st.pages.filter((p) => p.kind === "product").length } };
  const byId = {}; st.pages.forEach((p) => { byId[p.id] = p; });
  const OFF = snap.off, taken = {};
  st.pages.forEach((p) => { taken[p.id] = 1; }); st.lenses.forEach((L) => { taken[L.id] = 1; });

  // words already in use, so no new name gives an old word a second meaning
  const words = {};
  const say = (w, id) => { const k = NL.key(w); if (!k) return; (words[k] = words[k] || new Set()).add(id); };
  // the seed as the reader sees it, plural forms included: "eggs" already means Egg and Egg (kind), so it cannot become
  // another name of one of them
  const seedCtx = NL.makeContext(st);
  const free = (w, id) => { const k = NL.key(w); return k && (!words[k] || (words[k].size === 1 && words[k].has(id))) && seedCtx.senses(w).every((x) => x === id); };
  st.pages.forEach((p) => [p.name, p.name.replace(/\s*\([^)]*\)\s*/g, " "), ...p.alt].forEach((w) => say(w, p.id)));
  st.lenses.forEach((L) => [L.name, L.short, ...(L.aka || [])].forEach((w) => say(w, "lens:" + L.id)));

  // the earlier proposals stay Aaron's to decide: skip the entries they cover
  const props = JSON.parse(readFileSync(here("imports/proposals.json"), "utf8")).proposals;
  const proposed = new Set(), proposedWords = new Set();
  props.forEach((p) => { if (p.off && p.off.tag) proposed.add(p.off.tag); if (p.page) [p.page.name, p.page.name.replace(/\s*\([^)]*\)\s*/g, " "), ...(p.page.alt || [])].forEach((w) => proposedWords.add(NL.key(w))); });
  // a new class that an open proposal also proposes waits for it, and so does every entry that would go under it
  const held = {};
  NEW_CLASSES.forEach((c) => { const pr = props.find((p) => (c.off && p.off && p.off.tag === c.off) || (p.page && p.page.id === c.id)); if (pr) held[c.id] = pr.id; });

  // Open Food Facts entries that are concepts we already have, by name
  const exact = {};
  st.pages.filter((p) => p.kind !== "product").forEach((p) => [p.name, p.name.replace(/\s*\([^)]*\)\s*/g, " "), ...p.alt].forEach((w) => {
    const k = NL.key(w); if (!k) return; (exact[k] = exact[k] || []).push(p);
  }));
  const matchOf = {};
  Object.entries(OFF).forEach(([tag, e]) => {
    for (const n of e.en) {
      const c = (exact[NL.key(n)] || []), ing = c.filter((p) => p.kind === "ingredient"), pick = ing.length ? ing : c;
      const ids = [...new Set(pick.map((p) => p.id))];
      if (ids.length === 1) { matchOf[tag] = ids[0]; break; }
    }
  });
  NEW_CLASSES.forEach((c) => { if (c.off && !held[c.id]) matchOf[c.off] = c.id; });

  const rootsOf = {};
  const roots = (tag, seen = new Set()) => {
    if (rootsOf[tag]) return rootsOf[tag];
    const e = OFF[tag]; if (!e || seen.has(tag)) return new Set(); seen.add(tag);
    const r = e.parents.length ? new Set(e.parents.flatMap((p) => [...roots(p, seen)])) : new Set([tag]);
    return (rootsOf[tag] = r);
  };
  const allergensOf = (tag, seen = new Set()) => {
    const e = OFF[tag]; if (!e || seen.has(tag)) return []; seen.add(tag);
    return [...(e.props.allergens || "").split(/\s*,\s*/).filter(Boolean), ...e.parents.flatMap((p) => allergensOf(p, seen))];
  };
  const flag = (tag, k, seen = new Set()) => {
    const e = OFF[tag]; if (!e || seen.has(tag)) return null; seen.add(tag);
    if (e.props[k]) return e.props[k];
    for (const p of e.parents) { const f = flag(p, k, seen); if (f) return f; }
    return null;
  };

  // new classes first, so entries can be placed under them
  NEW_CLASSES.forEach((c) => {
    if (held[c.id]) { log.skipped.push([c.id, "open proposal " + held[c.id] + " proposes this group"]); return; }
    const p = { id: c.id, name: c.name, kind: "class", alt: [], text: c.text, src: c.src || (c.off ? [offUrl(c.off)] : []), facts: c.facts.map((f) => [f[0], f[1], S.map]), from: S.map };
    if (c.off) p.ref = c.off;
    st.pages.push(p); byId[p.id] = p; taken[p.id] = 1; say(c.name, p.id);
  });

  // which entries become pages: an English name, placeable, not covered by a proposal, and a real food word
  // (an entry another database also lists, a parent of others, or one with flags or allergens)
  const isAdd = (t) => !!(OFF[t] && OFF[t].props.e_number);
  const chosen = new Set();
  const placement = {}; // tag -> { t, o, g, m, kindOf: [ids] } or null
  function place(tag, seen = new Set()) {
    if (tag in placement) return placement[tag];
    if (seen.has(tag)) return null; seen.add(tag);
    const e = OFF[tag];
    let res = null;
    if (BRANCH[tag]) res = BRANCH[tag].skip ? null : { t: BRANCH[tag].t.slice(), o: BRANCH[tag].o.slice(), g: (BRANCH[tag].g || []).slice(), m: [], mm: (BRANCH[tag].mm || []).slice(), kindOf: [] };
    else if (e) {
      const parts = e.parents.map((p) => {
        if (BRANCH[p] && BRANCH[p].skip) return "skip";
        const mid = matchOf[p] || (chosen.has(p) ? pageId(p) : null);
        if (mid && byId[mid]) {
          const q = byId[mid];
          // a seed class such as Spice says nothing about which part of the plant or how many seeds, so the review
          // flag and the growth fact of that branch still apply (ginger is a spice that grows underground)
          if (q.kind === "class") return { t: [mid].concat(BRANCH[p] && BRANCH[p].t.includes("JainUnreviewed") ? ["JainUnreviewed"] : []), o: procOf(mid), g: BRANCH[p] ? (BRANCH[p].g || []).slice() : [], m: [], mm: [], kindOf: [] };
          const madeFrom = ![...roots(tag)].every((r) => roots(p).has(r));
          return madeFrom ? { t: classesOf(q), o: q.facts.filter((f) => f[0] === "obtainedBy").map((f) => f[1]), g: q.facts.filter((f) => f[0] === "grows").map((f) => f[1]), m: [mid], mm: [], kindOf: [] }
            : { t: [], o: [], g: [], m: [], mm: [], kindOf: [mid] };
        }
        return place(p, seen);
      });
      if (parts.includes("skip")) res = null;
      else {
        const ok = parts.filter(Boolean);
        const u = (k) => [...new Set(ok.flatMap((x) => x[k]))];
        if (ok.length) res = { t: u("t"), o: u("o"), g: u("g"), m: u("m"), mm: u("mm"), kindOf: u("kindOf") };
      }
    }
    placement[tag] = res;
    return res;
  }
  const classesOf = (q) => q.facts.filter((f) => f[0] === "typeOf").map((f) => f[1]);
  const procOf = (cid) => {
    const P = { PlantIngredient: "PlantHarvest", Meat: "SlaughterFlesh", Fish: "Fishing", Shellfish: "Fishing", Egg: "EggProduction", Dairy: "Milking", Honey: "Beekeeping",
      Fungus: "FungusCulture", AlcoholicIngredient: "Fermentation", SaltOrMineral: "MineralSource", Gelatin: "SlaughterByProduct", AnimalFat: "SlaughterFlesh" };
    const seen = new Set(), q = [cid];
    while (q.length) { const c = q.shift(); if (seen.has(c)) continue; seen.add(c); if (P[c]) return [P[c]]; (byId[c] ? classesOf(byId[c]) : []).forEach((x) => q.push(x)); }
    return [];
  };
  const pidOf = {};
  const nameOf = (tag) => {
    const e = OFF[tag];
    if (isAdd(tag)) { const n = e.en.find((x) => !/^e\s?\d/i.test(x)) || e.en[0]; return cap(n) + " (INS " + e.props.e_number + ")"; }
    return cap(e.en[0]);
  };
  const pageId = (tag) => pidOf[tag] || (pidOf[tag] = FORCE_ID[tag] && !taken[FORCE_ID[tag]] ? (taken[FORCE_ID[tag]] = 1, FORCE_ID[tag]) : (() => { const id = NL.idFor(nameOf(tag), taken); taken[id] = 1; return id; })());

  // pass 1: choose the entries
  const SL = snap.sitelinks || {};
  const wellKnown = (e, tag) => (SL[e.props.wikidata] || 0) >= WELL_KNOWN.ingredient || !!e.props.ifct_food_code || !!FORCE_ID[tag];
  log.notWellKnown = 0;
  Object.entries(OFF).forEach(([tag, e]) => {
    if (!e.en.length || matchOf[tag]) return;
    if (NOT_KINDS[tag]) { log.skipped.push([tag, NOT_KINDS[tag]]); return; }
    if (!wellKnown(e, tag)) { log.notWellKnown++; return; }
    if (proposed.has(tag) || e.en.some((n) => proposedWords.has(NL.key(n)))) { log.skipped.push([tag, "an open proposal in imports/proposals.json covers it"]); return; }
    if (isAdd(tag)) { if (/^\d{3,4}[a-z]?$/.test(e.props.e_number)) chosen.add(tag); return; }
    const real = e.props.wikidata || e.props.ciqual_food_code || e.props.usda_ndb_code || e.props.ifct_food_code || e.props.allergens || e.props.vegan || e.kids || FORCE_ID[tag];
    if (!real) return;
    if (SKIP_WORDS.test(e.en[0]) && !FORCE_ID[tag]) return;
    chosen.add(tag);
  });
  // pass 2: place them (parents first, so a child can point at its parent's page)
  const order = [...chosen].sort((a, b) => depth(a) - depth(b) || a.localeCompare(b));
  function depth(t, seen = new Set()) { const e = OFF[t]; if (!e || seen.has(t)) return 0; seen.add(t); return 1 + Math.max(0, ...e.parents.map((p) => depth(p, seen))); }
  const made = [];
  for (const tag of order) {
    const e = OFF[tag];
    let pl;
    if (isAdd(tag)) {
      const vg = e.props.vegan, vt = e.props.vegetarian, name = e.en.join(" ").toLowerCase();
      const one = (t, o) => ({ t: [t], o: o ? [o] : [], g: [], m: [], mm: [], kindOf: [] });
      if (/gelatin/.test(name)) pl = one("GelatinOfUnstatedSource", "SlaughterByProduct");
      else if (/sulphite|sulfite|sulphur dioxide|sulfur dioxide/.test(name)) pl = one("Sulphite", "MineralSource");
      else if (vg === "no") pl = one("AnimalIngredient");
      else pl = one("AdditiveOfUnstatedOrigin");
    } else pl = place(tag);
    if (!pl || (!pl.t.length && !pl.kindOf.length)) { chosen.delete(tag); continue; }
    const waits = [...pl.t, ...allergensOf(tag).map((a) => ALLERGEN[a])].find((x) => held[x]);
    if (waits) { log.skipped.push([tag, "it would go under " + waits + ", which open proposal " + held[waits] + " proposes"]); chosen.delete(tag); continue; }
    const id = pageId(tag), names = [nameOf(tag), ...e.en.filter((n) => n.toLowerCase() !== nameOf(tag).toLowerCase())];
    if (!free(names[0], id) || !free(names[0].replace(/\s*\([^)]*\)\s*/g, " "), id)) { log.skipped.push([tag, "its name \"" + names[0] + "\" is already a word for another concept"]); chosen.delete(tag); delete pidOf[tag]; continue; }
    const facts = [];
    pl.kindOf.forEach((k) => facts.push(["typeOf", k, S.off]));
    pl.t.forEach((t) => { if (!facts.some((f) => f[1] === t)) facts.push(["typeOf", t, S.map]); });
    pl.m.forEach((m) => { if (!facts.some((f) => f[1] === m)) facts.push(["madeFrom", m, S.off]); });
    pl.mm.forEach((m) => { if (!facts.some((f) => f[1] === m)) facts.push(["madeFrom", m, S.map]); });
    allergensOf(tag).forEach((a) => { const to = ALLERGEN[a]; if (to && to !== id && !facts.some((f) => f[1] === to)) facts.push(["madeFrom", to, S.off]); });
    UNSURE.forEach(([k, cls]) => { const f = flag(tag, k); if (f === "maybe" || f === "no") facts.push(["typeOf", cls, S.off]); });
    pl.o.forEach((o) => facts.push(["obtainedBy", o, S.map]));
    pl.g.forEach((g) => facts.push(["grows", g, S.map]));
    const p = { id, name: names[0], kind: "ingredient", alt: [], altSrc: {}, text: "", src: [offUrl(tag)], facts, from: S.off, ref: tag };
    if (e.props.wikidata) p.wikidata = e.props.wikidata;
    byId[id] = p; st.pages.push(p); made.push(p);
    say(names[0], id); say(names[0].replace(/\s*\([^)]*\)\s*/g, " "), id);
    names.slice(1).forEach((n) => addAlt(p, n, S.off));
    if (isAdd(tag)) addAlt(p, "E" + e.props.e_number, S.off);
    log.placed++;
  }
  function addAlt(p, n, src) {
    n = NL.clean(n);
    if (!n || p.alt.some((a) => NL.key(a) === NL.key(n)) || NL.key(n) === NL.key(p.name)) return;
    if (!free(n, p.id)) { log.names.push([p.id, n, "already a word for " + [...new Set([...(words[NL.key(n)] || []), ...seedCtx.senses(n)])].filter((x) => x !== p.id).join(", ")]); return; }
    p.alt.push(n); p.altSrc = p.altSrc || {}; p.altSrc[n] = src; say(n, p.id);
  }
  // other names Open Food Facts gives for concepts we already have
  Object.entries(matchOf).forEach(([tag, id]) => { const p = byId[id]; if (!p || p.from) return; OFF[tag].en.forEach((n) => addAlt(p, n, S.off)); if (OFF[tag].props.e_number) addAlt(p, "E" + OFF[tag].props.e_number, S.off); });
  // a plant an allergen lens names, stated in the entry's own name ("almond oil")
  const ctx0 = NL.makeContext(st);
  made.forEach((p) => {
    if (p.facts.some((f) => /^(AnimalIngredient|AdditiveOfUnstatedOrigin|Sulphite)$/.test(f[1]))) return;
    const np = NL.namedParts(p.name.replace(/\s*\([^)]*\)\s*/g, " "), ctx0);
    np.parts.forEach((x) => { if (x.ids.length === 1 && NAMED_PLANTS.includes(x.ids[0]) && x.ids[0] !== p.id && !p.facts.some((f) => f[1] === x.ids[0])) p.facts.push(["madeFrom", x.ids[0], S.name]); });
  });

  st.pages.push(byId.RecipeRest = { id: "RecipeRest", name: "Rest of the recipe (not stated)", kind: "page", alt: [], text: "What a dish contains beyond what its name states. No source states it, so it keeps a dish from ever being answered Yes.",
    src: [], facts: [], from: S.map, settle: "Recipes for a dish vary and no source states the whole recipe. The recipe, or the cook, settles it." });
  ["Jain", "StrictJain"].forEach((L) => st.lenses.find((x) => x.id === L).rules.push({ effect: "caution", target: "JainUnreviewed", except: [], anyForm: false,
    why: "the source does not say which part of the plant this is or how many seeds it has", sources: [], prov: S.map }));
  UNSURE.forEach(([k, cls, lenses]) => lenses.forEach((L) => st.lenses.find((x) => x.id === L).rules.push({ effect: "caution", target: cls, except: [], anyForm: false,
    why: "Open Food Facts marks it " + k + ": maybe or no, and does not say why", sources: [SOURCES[S.off].url], prov: S.off })));

  // product types, each citing its Wikidata item; the example products whose type their name states
  const typeQ = {};
  PRODUCT_TYPES.forEach(([w, id]) => {
    const it = ((snap.types || {})[w] || [])[0];
    if (!it || taken[id] || !free(cap(w), id)) { log.skipped.push([w, "the product type word is already a word for another concept, or Wikidata has no item for it"]); return; }
    const p = { id, name: cap(w), kind: "class", alt: [], text: cap(w) + " (Wikidata " + it.id + (it.desc ? ", " + it.desc : "") + "), a product type.",
      src: ["https://www.wikidata.org/wiki/" + it.id], facts: [["typeOf", "Product", S.map]], from: S.wd, ref: it.id };
    st.pages.push(p); byId[id] = p; taken[id] = 1; say(p.name, id); typeQ[it.id] = id;
  });
  Object.entries(TYPE_OF).forEach(([pid, t]) => { if (byId[pid] && byId[t]) byId[pid].facts.push(["typeOf", t, S.map]); });

  // dishes from Wikidata: what the name states is contains, the rest of what Wikidata lists is may contain
  const ctx = NL.makeContext(st);
  const qid = {}; st.pages.forEach((p) => { if (p.wikidata) qid[p.wikidata] = p.id; });
  Object.entries(matchOf).forEach(([tag, id]) => { const w = OFF[tag].props.wikidata; if (w && !qid[w]) qid[w] = id; });
  const BAD_CLASS = new Set(["Q851782", "Q1778821", "Q219239"]);
  const ranked = Object.values(snap.wd).filter((d) => d.label && !d.brand && !Object.keys(d.P31).some((c) => BAD_CLASS.has(c)))
    .sort((a, b) => (+Object.values(b.P495).includes("India") - +Object.values(a.P495).includes("India")) || b.sl - a.sl || a.id.localeCompare(b.id));
  let dishes = 0;
  for (const d of ranked) {
    const india = d.india || Object.values(d.P495).includes("India");
    if (d.sl < (india ? WELL_KNOWN.indianDish : WELL_KNOWN.dish)) continue;
    if (NOT_DISHES[d.id]) { log.dishes.push([d.id, cap(d.label), NOT_DISHES[d.id]]); continue; }
    const name = cap(d.label);
    if (!free(name, "?")) { log.dishes.push([d.id, name, "its name is already a word for " + [...new Set([...(words[NL.key(name)] || []), ...seedCtx.senses(name)])].join(", ")]); continue; }
    const mats = Object.entries(d.parts).map(([q, m]) => {
      const ids = qid[q] ? [qid[q]] : m.label ? ctx.senses(m.label) : [];
      return { q, label: m.label || q, id: ids.length === 1 ? ids[0] : null, how: qid[q] ? "id" : "name" };
    });
    const np = NL.namedParts(d.label, ctx);
    const stated = np.parts.filter((x) => x.ids.length === 1).map((x) => x.ids[0]);
    const known = mats.filter((m) => m.id);
    if (!known.length && !stated.length) { log.dishes.push([d.id, name, "none of what Wikidata lists is in the ontology"]); continue; }
    const id = NL.idFor(name, taken); taken[id] = 1;
    const facts = [["typeOf", "Dish", S.map]];
    [...Object.keys(d.P31), ...Object.keys(d.P279)].forEach((q) => { if (typeQ[q] && !facts.some((f) => f[1] === typeQ[q])) facts.push(["typeOf", typeQ[q], S.wd]); });
    stated.forEach((x) => facts.push(["contains", x, S.name]));
    known.forEach((m) => { if (!facts.some((f) => f[1] === m.id)) facts.push(["mayContain", m.id, S.wd]); });
    facts.push(["contains", "RecipeRest", S.map]);
    const unknownMats = mats.filter((m) => !m.id).map((m) => m.label);
    const p = { id, name, kind: "product", dish: true, alt: [], altSrc: {}, src: ["https://www.wikidata.org/wiki/" + d.id], facts, from: S.wd, ref: d.id,
      text: name + " is a dish (Wikidata " + d.id + (d.desc ? ", " + d.desc : "") + ")." + (stated.length ? " Its name states " + list(stated.map((x) => byId[x] ? byId[x].name : x)) + "." : "") +
        (known.length ? " Wikidata says it can be made from " + list(known.map((m) => byId[m.id].name)) + "." : "") + (unknownMats.length ? " Wikidata also lists " + list(unknownMats) + ", not in the ontology yet." : "") };
    st.pages.push(p); byId[id] = p; say(name, id);
    d.alias.forEach((a) => addAlt(p, a, S.wd));
    dishes++;
  }
  log.dishCount = dishes;
  // a fact that points at a concept that was not imported is dropped, and listed
  st.pages.forEach((p) => { if (MINE.has(p.from)) p.facts = p.facts.filter((f) => byId[f[1]] || (log.names.push([p.id, f[0] + " " + f[1], "not added: no such concept"]), false)); });
  return { st, log, chosen, made, matchOf };
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (xs) => xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1];
const offUrl = (tag) => "https://world.openfoodfacts.org/api/v2/taxonomy?tagtype=" + (/^en:e\d/.test(tag) ? "additives" : "ingredients") + "&tags=" + encodeURIComponent(tag) + "&fields=name,parents,vegan,vegetarian";

// Our verdicts against the Open Food Facts flags: an imported entry we would call Yes where Open Food Facts says no or
// maybe is taken out, so the import never adds a Yes the source disputes.
// on a copy: toN3 and verdicts fill each custom lens from its base, which must not be written back into the seed
function run(st) { st = JSON.parse(JSON.stringify(st)); const F = Core.parse(reasonStream(Core.toN3(st), { proof: false }).closureN3); return { F, V: Core.verdicts(st, F) }; }
function disputed(st, snap, r) {
  const out = [], lens = (id) => st.lenses.find((L) => L.id === id);
  const flag = (tag, k, seen = new Set()) => { const e = snap.off[tag]; if (!e || seen.has(tag)) return null; seen.add(tag); if (e.props[k]) return e.props[k]; for (const p of e.parents) { const f = flag(p, k, seen); if (f) return f; } return null; };
  st.pages.filter((p) => p.from === S.off && p.ref).forEach((p) => {
    [["Vegan", "vegan"], ["Vegetarian", "vegetarian"]].forEach(([L, k]) => {
      const f = flag(p.ref, k);
      if (f && f !== "yes" && r.V.of(p.id, lens(L)).verdict === "suitable") out.push({ id: p.id, ref: p.ref, lens: L, off: f });
    });
  });
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const seedFile = here("ontology-seed.json"), seed = JSON.parse(readFileSync(seedFile, "utf8"));
  if (process.argv[2] === "snapshot") {
    const [ing, add, wd] = process.argv.slice(3).map((f) => readFileSync(f, "utf8"));
    const off = Object.assign(parseTaxonomy(ing), parseTaxonomy(add));
    const wdAll = JSON.parse(wd), old = JSON.parse(readFileSync(here(SNAP), "utf8"));
    const full = { about: "The Open Food Facts taxonomy entries (ODbL 1.0) and Wikidata dishes (CC0 1.0) that expand.mjs uses, read on " + DATE + ". Taxonomy entries only, never product records.",
      sources: SOURCES, off, wd: wdAll, sitelinks: old.sitelinks || {}, types: old.types || {} };
    const { chosen, st, matchOf } = build(seed, full);
    // keep the chosen entries, the entries matched to concepts we already have, every ancestor, and the dishes used
    const keep = new Set(), up = (t) => { if (keep.has(t) || !off[t]) return; keep.add(t); off[t].parents.forEach(up); };
    chosen.forEach(up); Object.keys(matchOf).forEach(up);
    const usedDishes = new Set(st.pages.filter((p) => p.from === S.wd).map((p) => p.ref));
    const small = { ...full, off: Object.fromEntries([...keep].sort().map((t) => [t, off[t]])), wd: Object.fromEntries([...usedDishes].sort().map((q) => [q, wdAll[q]])) };
    writeFileSync(here(SNAP), JSON.stringify(small, null, 0));
    const again = build(seed, small).st;
    console.log(`snapshot: ${Object.keys(small.off).length} taxonomy entries, ${Object.keys(small.wd).length} dishes; rebuild from it ${JSON.stringify(again.pages.map((p) => p.id)) === JSON.stringify(st.pages.map((p) => p.id)) ? "matches" : "DIFFERS"}`);
    process.exit(0);
  }
  const snap = JSON.parse(readFileSync(here(SNAP), "utf8"));
  const t = Date.now(), res = build(seed, snap), r = run(res.st), drop = disputed(res.st, snap, r);
  // the gate: an imported entry we would answer Yes where Open Food Facts says no or maybe stops the build
  if (drop.length) { console.log("FAIL the import would say Yes where Open Food Facts says no or maybe:"); drop.slice(0, 20).forEach((x) => console.log("     " + x.ref + " " + x.lens + " " + x.off)); process.exit(1); }
  const unsure = res.st.pages.filter((p) => p.from === S.off && p.facts.some((f) => /^Off(Vegan|Vegetarian)Unsure$/.test(f[1])));
  const misses = Core.compare(res.st, r.V, seed.hermit).misses;
  if (misses.length) { console.log("FAIL the import moves published verdicts:"); misses.slice(0, 20).forEach((m) => console.log("     " + m.join(" | "))); process.exit(1); }
  const n = (k, f) => res.st.pages.filter((p) => p.kind === k && (!f || p.from === f)).length;
  res.st.version = "2.5 (11 December 2026)";
  writeFileSync(seedFile, JSON.stringify(res.st));
  const L = ["# Import from Open Food Facts and Wikidata, " + DATE, "",
    `Built by \`node expand.mjs\` from \`${SNAP}\`. Before: ${res.log.before.all} concepts (${res.log.before.ingredient} ingredients, ${res.log.before.product} products). After: ${res.st.pages.length} concepts (${n("ingredient")} ingredients, ${n("product")} products).`,
    `Added ${n("ingredient", S.off)} ingredients and additives from Open Food Facts, ${n("product", S.wd)} dishes from Wikidata, ${res.st.pages.filter((p) => p.from === S.map).length} groups or helper pages. Published HermiT verdicts moved: ${misses.length}.`,
    `Other names added to concepts we already had: ${res.st.pages.filter((p) => !p.from).reduce((k, p) => k + Object.values(p.altSrc || {}).filter((s) => MINE.has(s)).length, 0)}.`, "",
    `Well known means Wikipedia and its sister sites have a page on it in at least ${WELL_KNOWN.ingredient} languages (an ingredient), ${WELL_KNOWN.dish} (a dish) or ${WELL_KNOWN.indianDish} (a dish from India), by the Wikidata sitelink count read on 11 Dec 2026, or the ingredient is in the Indian Food Composition Tables. ${res.log.notWellKnown} Open Food Facts entries were left out as not well known.`, "",
    "## Check first because Open Food Facts says maybe or no", "",
    "Open Food Facts marks these vegan or vegetarian maybe or no without a reason. They are imported, and the lenses that care say check first, citing that flag.", "",
    ...unsure.map((p) => `* ${p.ref} ${p.name}: ${p.facts.filter((f) => /Unsure$/.test(f[1])).map((f) => f[1] === "OffVeganUnsure" ? "vegan" : "vegetarian").join(" and ")}`), "",
    "## Not imported, and why", "", ...res.log.skipped.map(([t, w]) => `* ${t}: ${w}`), "",
    "## Other names not added, because the word already means another concept", "", ...res.log.names.map(([id, w, why]) => `* ${id}: "${w}" is ${why}`), "",
    "## Dishes not imported", "", ...res.log.dishes.map(([q, nm, why]) => `* ${q} ${nm}: ${why}`), ""];
  writeFileSync(here("imports/EXPAND.md"), L.join("\n"));
  console.log(`${res.st.pages.length} concepts (was ${res.log.before.all}): +${n("ingredient", S.off)} ingredients, +${n("product", S.wd)} dishes; ${unsure.length} check first because Open Food Facts says maybe or no; published verdicts moved ${misses.length}; ${Date.now() - t} ms`);
}
