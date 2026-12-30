// Adds the Sustainable Shopping ingredient list (663 packaged food ingredients, 23 Dec 2026) to the ontology: what each
// one is, what it is a type of, what it is made from, how it is obtained, its form, plant part and job in a food.
//   node ingredient-list.mjs   add imports/ingredient-list-2026-12-23.json to ontology-seed.json, write imports/INGREDIENT-LIST.md
// Running it again changes nothing. An ingredient that an open proposal covers waits for that proposal.
// Exit 1, and nothing is written, when a row is malformed or the list would move a published HermiT verdict.
import { createRequire } from "module";
import { readFileSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";
const require = createRequire(import.meta.url);
const { reasonStream } = require("eyeling");
const Core = require("./onto-core.js");
const NL = require("./onto-nl.js");
const here = (f) => new URL("./" + f, import.meta.url);

// the short source names the list uses -> the source ids in the seed
export const SRC = { list: "ss20261223", off: "off20261223", eu231: "eu231", tdb: "tdb20261223" };
const SOURCES = {
  ss20261223: { kind: "imported", by: "Sustainable Shopping ingredient list, 663 packaged food ingredients", date: "2026-12-23",
    note: "Names, other names, additive codes and allergen flags. Its product examples and its colours are not used here: a diet's answer comes from that diet's own rules." },
  off20261223: { kind: "imported", by: "Open Food Facts ingredients and additives taxonomies (openfoodfacts-server, taxonomies/food/ingredients.txt and taxonomies/additives.txt)", date: "2026-12-23",
    url: "https://github.com/openfoodfacts/openfoodfacts-server/tree/main/taxonomies", license: "ODbL 1.0 (Open Food Facts database), contents DbCL 1.0",
    note: "Parents, additive jobs and the vegan and vegetarian flags, read on 23 Dec 2026. Taxonomy entries only, never product records." }
};
// Put right after the list was in, with a source and a date of its own. benchmarks#50: which plant these are from is not
// stated, and "canBe" names the group of what they can be. Not "source not stated": that would move published verdicts.
const LATER = "tdb20261229";
SOURCES[LATER] = { kind: "written", by: "TalkingDB, our own placement where no quoted line states it", date: "2026-12-29", note: "The oils and fats whose plant their name does not state." };
const NO_PLANT = { id: "PlantNotStated", name: "Oil or fat whose plant is not stated", kind: "class", canBe: "PlantOil", text: "The name does not say which plant it is from, so it can be any plant oil.", facts: [] };
const NO_PLANT_NAMED = ["HydrogenatedOil", "VegetableFat", "FullyHydrogenatedVegetableOil", "VegetableShortening", "InteresterifiedVegetableFat", "CocoaButterSubstitute", "Shortening", "Margarine", "IndustrialTransFat", "Fat", "Oil"];
const CLASSES = [
  { id: "ModifiedStarch", name: "Modified starch (plant not stated)", kind: "class", text: "", facts: [["typeOf", "UnstatedSource"]] },
  { id: "Vitamin", name: "Added vitamin", kind: "class", text: "A vitamin added to a food. It can be made in a factory, by microbes, or taken from plants or animals, and the label rarely says which.", facts: [["typeOf", "AdditiveOfUnstatedOrigin"]] },
  { id: "ChemicalSynthesis", name: "Chemical synthesis", kind: "process", text: "Made from other chemicals in a factory. The starting materials are not named, so no lens has a ruling on it.", facts: [] }
];
// properties an ingredient can have, each value a page of its own
export const FORM = ["whole", "pieces", "flour", "bran or germ", "starch", "powder", "liquid", "oil or fat", "syrup", "crystals", "paste", "protein", "fibre", "extract", "culture"];
export const PART = ["grain or seed", "nut", "bean or pulse", "fruit", "leaf", "stem", "bark", "flower", "root", "rhizome", "tuber", "bulb", "sap or gum", "seaweed", "whole plant"];
export const ROLE = ["colour", "preservative", "antioxidant", "acidity regulator", "raising agent", "anticaking agent", "flour treatment agent", "emulsifier", "stabiliser", "thickener", "gelling agent", "sweetener", "bulking agent",
  "humectant", "flavour enhancer", "sequestrant", "glazing agent", "firming agent", "foaming agent", "antifoaming agent", "carrier", "propellant or packaging gas", "nutrient", "enzyme", "flavouring", "curing agent"];
const PROPS = [["form", "Form", FORM], ["part", "Plant part", PART], ["role", "Role", ROLE]];
const PROP_TEXT = { Form: "The form an ingredient is in when it goes into a food.", "Plant part": "The part of the plant an ingredient comes from.", Role: "The job an ingredient does in a food." };
const propId = (label, v) => label.replace(" part", "Part") + v.replace(/[^a-z ]/g, "").replace(/(^| )([a-z])/g, (m, s, c) => c.toUpperCase());

const clone = (x) => JSON.parse(JSON.stringify(x));
const run = (st) => Core.verdicts(st, Core.parse(reasonStream(Core.toN3(st), { proof: false }).closureN3));
// a description that only repeats the facts shown under it: "Oats is a type of Oats (kind). It is obtained by Plant harvest."
const REPEATS = /(?:^[^.]*?|\bIt) (?:is a type of|is made from|is obtained by|is also called|grows|contains) [^.]*\.\s*/g;
const saysMore = (p) => (p.text || "").startsWith(p.name + " ") ? p.text.replace(REPEATS, "") : p.text || "";
const bare = (n) => n.replace(/\s*\([^)]*\)\s*/g, " ");

// Returns the new state and what happened to every row. Nothing is guessed here: a row that cannot go in is an error.
export function apply(seed, list, proposals) {
  const st = clone(seed), errors = [], log = [];
  const byId = Object.fromEntries(st.pages.map((p) => [p.id, p]));
  const say = (r, m) => errors.push(`${r.id}: ${m}`);
  Object.entries(SOURCES).forEach(([k, v]) => { st.sources[k] = clone(v); });
  const page = (p) => { st.pages.push(p); byId[p.id] = p; return p; };
  CLASSES.forEach((c) => { if (!byId[c.id]) page({ id: c.id, name: c.name, kind: c.kind, alt: [], text: c.text, facts: c.facts.map((f) => [...f, SRC.tdb]), from: SRC.tdb }); });

  // what open proposals cover waits for a yes on them: the concept, and every row that points at it
  const open = proposals.filter((p) => p.status === "open"), waits = {};
  open.forEach((p) => { if (p.change === "new concept" && !byId[p.page.id]) waits[p.page.id] = p.id; });
  const idOf = (r) => r.to || r.new.id, promised = {}; // names an open proposal gives to a concept
  open.forEach((p) => (p.page ? [p.page.name, bare(p.page.name), ...p.page.alt] : p.alt || []).forEach((n) => { promised[NL.key(n)] = { id: p.page ? p.page.id : p.to, by: p.id }; }));
  // so does a new entry whose own name is promised to another concept, or already means one
  const before = NL.makeContext(st);
  list.rows.filter((r) => r.new && !byId[r.new.id] && !waits[r.new.id]).forEach((r) => {
    const hit = promised[NL.key(bare(r.new.name))], other = before.senses(bare(r.new.name))[0];
    if (hit && hit.id !== r.new.id) waits[r.new.id] = hit.by; else if (other) waits[r.new.id] = "the name already means " + byId[other].name;
  });
  for (let more = true; more;) {
    more = false;
    list.rows.forEach((r) => {
      const hit = r.facts.map((f) => f[1]).find((x) => waits[x]);
      if (hit && r.new && !waits[r.new.id]) { waits[r.new.id] = waits[hit]; more = true; }
    });
  }

  const todo = [];
  list.rows.forEach((r) => {
    if (waits[idOf(r)]) return log.push({ r, how: "waits", by: waits[idOf(r)] });
    if (r.new && !byId[r.new.id]) page({ id: r.new.id, name: r.new.name, kind: "ingredient", alt: [], text: "", src: [], facts: [], from: SRC.list });
    todo.push(r);
  });
  const prop = (label, v) => byId[propId(label, v)] || page({ id: propId(label, v), name: `${label}: ${v}`, kind: "value", alt: [], text: PROP_TEXT[label], facts: [], from: SRC.tdb });

  const done = new Set();
  todo.forEach((r) => {
    const p = byId[idOf(r)];
    if (!p) return say(r, "no such concept " + idOf(r));
    const isNew = p.from === SRC.list || CLASSES.some((c) => c.id === p.id), had = p.facts.length, add = (f) => { if (!p.facts.some((g) => g[0] === f[0] && g[1] === f[1])) p.facts.push(f); };
    (r.drop || []).forEach((d) => { p.facts = p.facts.filter((f) => !(f[0] === d[0] && f[1] === d[1])); });
    r.facts.forEach(([rel, to, src]) => {
      if (!Core.REL[rel]) return say(r, "unknown relation " + rel);
      if (!byId[to]) return waits[to] ? (r.later = r.later || []).push([rel, to, waits[to]]) : say(r, "no such concept " + to);
      if (to === p.id) return say(r, "points at itself");
      if (!SRC[src]) return say(r, `no source for "${rel} ${to}"`);
      add([rel, to, SRC[src]]);
    });
    PROPS.forEach(([k, label, allowed]) => [].concat(r[k] || []).forEach((v) => {
      if (!allowed.includes(v)) return say(r, `unknown ${k} "${v}"`);
      add(["has", prop(label, v).id, k === "role" && r.roleSrc ? SRC[r.roleSrc] : SRC.tdb]);
    }));
    const what = r.what + (r.open ? " " + r.open : "");
    if (!r.what) say(r, "does not say what it is");
    else if (!done.has(p.id) && !(p.text || "").startsWith(what)) p.text = (what + " " + saysMore(p)).trim();
    done.add(p.id); // two rows can be one ingredient: the first one describes it
    if (isNew && !p.facts.some((f) => f[0] === "typeOf")) say(r, "no group");
    if (r.src) p.src = [...new Set([...(p.src || []), ...r.src])];
    log.push({ r, how: isNew ? "added" : "completed", id: p.id, facts: p.facts.length - had });
  });

  if (!byId[NO_PLANT.id]) page({ ...clone(NO_PLANT), alt: [], from: LATER });
  NO_PLANT_NAMED.filter((id) => !byId[id].facts.some((f) => f[1] === NO_PLANT.id)).forEach((id) => byId[id].facts.push(["typeOf", NO_PLANT.id, LATER]));

  // names that sat on the wrong entry: taken off, and given to the right one when there is one
  (list.names || []).forEach((n) => {
    const from = byId[n.from], to = n.to && byId[n.to];
    if (!from || (n.to && !to)) return errors.push(`${n.name}: no such concept ${from ? n.to : n.from}`);
    from.alt = from.alt.filter((a) => a !== n.name); if (from.altSrc) delete from.altSrc[n.name];
    if (to && !to.alt.includes(n.name)) { to.alt.push(n.name); to.altSrc = { ...to.altSrc, [n.name]: SRC.tdb }; }
  });

  // other names last, so none takes a word that is the name of an ingredient added above; a word that already means
  // something else keeps its meaning, unless the row says it means both ("also"): then the studio asks which one
  const mine = {}; let ctx = NL.makeContext(st);
  todo.forEach((r) => {
    const p = byId[idOf(r)]; if (!p) return;
    r.names.forEach((n) => {
      const k = NL.key(n);
      if (!k || p.alt.some((a) => NL.key(a) === k) || NL.key(p.name) === k || NL.key(bare(p.name)) === k) return;
      const other = ctx.senses(n).filter((x) => x !== p.id).concat(mine[k] && mine[k] !== p.id ? mine[k] : [], promised[k] && promised[k].id !== p.id ? promised[k].id : []);
      if (other.length && !(r.also || []).includes(n)) return (r.taken = r.taken || []).push([n, other[0]]);
      mine[k] = p.id; p.alt.push(n); p.altSrc = { ...p.altSrc, [n]: SRC.list };
    });
  });
  // the reader makes plurals itself, but not a singular: "chickpea" for the entry Chickpeas
  ctx = NL.makeContext(st);
  st.pages.filter((p) => p.from === SRC.list && !/ of /.test(p.name)).forEach((p) => {
    const n = bare(p.name).trim().toLowerCase(), one = n.replace(/leaves$/, "leaf").replace(/([^s\s])s$/, "$1");
    if (one !== n && !ctx.senses(one).length) { p.alt.push(one); p.altSrc = { ...p.altSrc, [one]: SRC.tdb }; }
  });
  return { st, log, errors };
}

export const load = () => JSON.parse(readFileSync(here("imports/ingredient-list-2026-12-23.json"), "utf8"));
const LENSES = [["Vegetarian", "FSSAI veg"], ["Jain", "Jain"], ["StrictJain", "Strict Jain"], ["Vegan", "Vegan"]];
const WORD = { suitable: "Yes", not_suitable: "No", caution: "Check first" };

// Every answer that differs between two states, for the entries both have.
export function moved(a, b) {
  a = clone(a); b = clone(b); // the reasoner fills in the rules of lenses based on another: not for the seed
  const A = run(a), B = run(b), lens = Object.fromEntries(b.lenses.map((L) => [L.id, L])), have = new Set(b.pages.map((p) => p.id));
  const out = a.pages.filter((p) => have.has(p.id)).flatMap((p) => a.lenses.map((L) => [p, L, A.of(p.id, L).verdict, B.of(p.id, lens[L.id]).verdict])).filter((x) => x[2] !== x[3]);
  return { out, V: B, lens, misses: Core.compare(b, B, a.hermit).misses };
}

function report(seed, st, log, list, m) {
  const cell = (s) => String(s || "").replace(/\|/g, "/").replace(/\n/g, " "), byId = Object.fromEntries(st.pages.map((p) => [p.id, p])), of = (h) => log.filter((x) => x.how === h);
  const facts = (r) => r.facts.map(([rel, to, s]) => `${Core.REL[rel]} ${(byId[to] || { name: to }).name} [${s}]`).concat(PROPS.flatMap(([k, l]) => [].concat(r[k] || []).map((v) => `${l.toLowerCase()}: ${v}`))).join("; ");
  const row = (x) => `| ${cell(byId[x.id].name)} | ${cell(x.r.what)} | ${cell(facts(x.r))} | ${LENSES.map(([L]) => WORD[m.V.of(x.id, m.lens[L]).verdict]).join(" | ")} | ${cell(x.r.open)} |`;
  const head = `| Entry | What it is | Facts [source] | ${LENSES.map((l) => l[1]).join(" | ")} | Not stated |\n|---|---|---|---|---|---|---|---|`;
  const groups = [];
  m.out.forEach(([p, L, a, b]) => { const key = `${cell(p.name)} | ${WORD[a]} | ${WORD[b]}`, g = groups.find((x) => x.key === key); if (g) g.lenses.push(L.short); else groups.push({ key, lenses: [L.short] }); });
  const added = of("added"), done = of("completed"), waits = of("waits"), taken = list.rows.filter((r) => r.taken);
  return `# The ingredient list of 23 December 2026

Written by \`node ingredient-list.mjs\`. The ${list.rows.length + list.skipped.length} ingredients of the Sustainable Shopping list, and what happened to each one.

| | Rows |
|---|---|
| New entries (${new Set(added.map((x) => x.id)).size} concepts) | ${added.length} |
| Already in the ontology, missing facts added | ${done.length} |
| Waiting for a yes on an open proposal that covers it, or that uses its name | ${waits.length} |
| Left out, with the reason | ${list.skipped.length} |

The ontology goes from ${seed.pages.length} to ${st.pages.length} concepts and from ${seed.pages.reduce((n, p) => n + p.facts.length, 0)} to ${st.pages.reduce((n, p) => n + p.facts.length, 0)} facts. HermiT's published verdicts moved: ${m.misses.length}.

Sources: \`list\` is the ingredient list (names, codes, allergen flags), \`eu231\` is a definition in Regulation (EU) No 231/2012, \`off\` is the Open Food Facts taxonomy, \`tdb\` is our own placement of something generally known, not checked against a quoted line. The sentences under "What it is" are ours.

## Answers that changed for entries that were already there (${groups.length} entries)

${groups.length ? "| Entry | Was | Is | For |\n|---|---|---|---|\n" + groups.map((g) => `| ${g.key} | ${g.lenses.join(", ")} |`).join("\n") : "None."}

## Names that sat on the wrong entry

${(list.names || []).map((n) => `* "${n.name}" was on ${byId[n.from].name}${n.to ? `, now on ${byId[n.to].name}` : ", taken off"}. ${n.why}`).join("\n") || "None."}

## New entries

${head}
${added.map(row).join("\n")}

## Already in the ontology

${head}
${done.map(row).join("\n")}

## Waiting for a proposal

${waits.map((x) => `* ${x.r.name}: ${x.by}`).join("\n") || "None."}

## Left out

${list.skipped.map((x) => `* ${x.name}: ${x.why}`).join("\n") || "None."}

## Other names not added, because the word already means something else

${taken.map((r) => `* ${r.name}: ${r.taken.map(([n, id]) => `${n} (${(byId[id] || { name: id }).name})`).join(", ")}`).join("\n") || "None."}
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = readFileSync(here("ontology-seed.json"), "utf8"), seed = JSON.parse(text), list = load();
  const { st, log, errors } = apply(seed, list, JSON.parse(readFileSync(here("imports/proposals.json"), "utf8")).proposals);
  const m = errors.length ? null : moved(seed, st);
  if (m) m.misses.forEach((x) => errors.push("moves a published verdict: " + x.join(" | ")));
  if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
  st.version = "2.7 (29 December 2026)";
  const out = JSON.stringify(st) + (text.endsWith("\n") ? "\n" : "");
  if (out === text) console.log("the list is already in");
  else {
    writeFileSync(here("ontology-seed.json"), out);
    writeFileSync(here("imports/INGREDIENT-LIST.md"), report(seed, st, log, list, m));
    const n = (h) => log.filter((x) => x.how === h).length;
    console.log(`${seed.pages.length} -> ${st.pages.length} concepts. Rows: ${n("added")} new, ${n("completed")} completed, ${n("waits")} waiting for a proposal, ${list.skipped.length} left out. ${new Set(m.out.map((x) => x[0].id)).size} existing entries have a changed answer, 0 published verdicts.`);
  }
}
