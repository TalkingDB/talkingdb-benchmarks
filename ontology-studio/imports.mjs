// Import proposals: check them against the published verdicts, write the review for Aaron, add the accepted ones.
//   node imports.mjs           check every proposal; write imports/REVIEW.md and imports/off-compare.md
//   node imports.mjs --apply   add the proposals marked "accepted" to ontology-seed.json, each fact with its source
// Exit 1 when a proposal is malformed or adding the proposals would move a published HermiT verdict.
import { createRequire } from "module";
import { readFileSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";
const require = createRequire(import.meta.url);
const { reasonStream } = require("eyeling");
const Core = require("./onto-core.js");
const NL = require("./onto-nl.js");

const here = (f) => new URL("./" + f, import.meta.url);
const LENSES = [["Vegetarian", "FSSAI veg"], ["Jain", "Jain"], ["StrictJain", "Strict Jain"], ["Vegan", "Vegan"]];
const WORD = { suitable: "Yes", not_suitable: "No", caution: "Check first" };
const STATUS = ["open", "accepted", "rejected"];

export function load() { return JSON.parse(readFileSync(here("imports/proposals.json"), "utf8")); }
const subject = (p) => (p.change === "new concept" ? p.page.id : p.to);

// Add one proposal to a state. Facts carry the proposal's first source; a page records which proposal added it.
export function applyOne(st, file, p) {
  const key = (p.sources[0] || { source: "off" }).source, s = file.sources[key];
  st.sources = st.sources || {};
  if (!st.sources[key]) st.sources[key] = { kind: s.kind, by: s.by, date: s.date, url: s.url || undefined, note: s.note };
  const byId = (x) => st.pages.find((q) => q.id === x);
  if (p.change === "new concept") {
    const urls = [...new Set(p.sources.map((x) => file.sources[x.source].url).filter(Boolean))];
    st.pages.push({ id: p.page.id, name: p.page.name, kind: p.page.kind, alt: p.page.alt.slice(), text: p.why, src: urls,
      facts: p.page.facts.map((f) => [f[0], f[1], key]), from: p.id });
  } else if (p.change === "new fact") byId(p.to).facts.push([p.fact[0], p.fact[1], key]);
  else if (p.change === "new name") p.alt.forEach((a) => { if (!byId(p.to).alt.includes(a)) byId(p.to).alt.push(a); });
}

export function problems(seed, file) {
  const out = [], ids = new Set(seed.pages.map((x) => x.id)), mine = new Set();
  file.proposals.forEach((p) => {
    const say = (m) => out.push(p.id + ": " + m);
    if (!STATUS.includes(p.status)) say("status must be open, accepted or rejected");
    if (!p.sources.length) say("no source line");
    p.sources.forEach((x) => { if (!file.sources[x.source]) say("unknown source " + x.source); if (!x.line) say("a source without its line"); });
    if (p.change === "new concept") {
      if (!/^[A-Za-z][A-Za-z0-9]*$/.test(p.page.id)) say("unsafe id " + p.page.id);
      if (ids.has(p.page.id) || mine.has(p.page.id)) say("id already used: " + p.page.id);
      mine.add(p.page.id);
    } else if (!ids.has(p.to)) say("no such concept: " + p.to);
  });
  const known = new Set([...ids, ...mine]);
  file.proposals.forEach((p) => {
    const facts = p.change === "new concept" ? p.page.facts : p.change === "new fact" ? [p.fact] : [];
    facts.forEach((f) => { if (!Core.REL[f[0]]) out.push(p.id + ": unknown relation " + f[0]); if (!known.has(f[1])) out.push(p.id + ": no such concept " + f[1]); });
    (p.needs || []).forEach((n) => { if (!known.has(n)) out.push(p.id + ": needs " + n + ", which nothing provides"); });
  });
  return out;
}

const run = (st) => { const F = Core.parse(reasonStream(Core.toN3(st), { proof: false }).closureN3); return { F, V: Core.verdicts(st, F) }; };
const lensOf = (st, id) => st.lenses.find((L) => L.id === id);

// Every proposal added at once: no published verdict may move. If one does, find which proposal moves it.
export function review(seed, file) {
  const st = JSON.parse(JSON.stringify(seed));
  file.proposals.forEach((p) => applyOne(st, file, p));
  const r = run(st);
  const misses = Core.compare(seed, r.V, seed.hermit).misses;
  const culprits = [];
  if (misses.length) file.proposals.forEach((p) => {
    const one = JSON.parse(JSON.stringify(seed));
    (p.needs || []).forEach((n) => { const q = file.proposals.find((x) => x.change === "new concept" && x.page.id === n); if (q) applyOne(one, file, q); });
    applyOne(one, file, p);
    const m = Core.compare(seed, run(one).V, seed.hermit).misses;
    if (m.length) culprits.push({ id: p.id, misses: m });
  });
  const rows = file.proposals.map((p) => ({ p, v: LENSES.map(([L]) => r.V.of(subject(p), lensOf(st, L)).verdict) }));
  return { st, r, misses, culprits, rows };
}

const short = (file, x) => file.sources[x.source].short;
const factText = (p) => p.change === "new concept" ? p.page.facts.map((f) => Core.REL[f[0]] + " " + f[1]).join("; ")
  : p.change === "new fact" ? Core.REL[p.fact[0]] + " " + p.fact[1] : "also called " + p.alt.map((a) => "\"" + a + "\"").join(", ");
const cell = (s) => String(s).replace(/\|/g, "/").replace(/\n/g, " ");

function reviewMd(file, res) {
  const n = (s) => file.proposals.filter((p) => p.status === s).length;
  const L = [];
  L.push("# Import review, " + file.made, "");
  L.push(`Proposals: ${file.proposals.length}. Accepted ${n("accepted")}, rejected ${n("rejected")}, open ${n("open")}.`, "");
  L.push("How to decide: set `status` to `accepted` or `rejected` in `imports/proposals.json`, then run `node imports.mjs --apply` and `npm test`.",
    "Until then nothing here is used for a verdict. The verdict columns show what each lens would say if the proposal were accepted (No, Yes or Check first).",
    `Published verdicts: adding all ${file.proposals.length} proposals at once moves ${res.misses.length} of HermiT's published verdicts.`, "");
  L.push("| id | change | concept | facts | FSSAI veg | Jain | Strict Jain | Vegan | Open Food Facts vegan / vegetarian | sources | needed by | status |");
  L.push("|---|---|---|---|---|---|---|---|---|---|---|---|");
  res.rows.forEach(({ p, v }) => L.push("| " + [p.id, p.change, p.change === "new concept" ? p.page.name : p.to, factText(p), ...v.map((x) => WORD[x] || x),
    p.off ? p.off.vegan + " / " + p.off.vegetarian : "", [...new Set(p.sources.map((x) => short(file, x)))].join("; "), p.neededBy.join(", "), p.status].map(cell).join(" | ") + " |"));
  L.push("", "## Why, and the source lines", "");
  file.proposals.forEach((p) => {
    L.push(`**${p.id}. ${p.change === "new concept" ? p.page.name : p.to}.** ${p.why}`, "");
    p.sources.forEach((x) => L.push(`* ${file.sources[x.source].by}${file.sources[x.source].url ? " (" + file.sources[x.source].url + ")" : ""}: "${x.line}"`));
    L.push("");
  });
  L.push("## Published concepts checked against their sources", "", "| concept | code | ours | source line | agrees |", "|---|---|---|---|---|");
  file.checked.forEach((c) => L.push("| " + [c.id, c.code, c.ours, c.line, c.agrees === true ? "yes" : c.agrees === false ? "no" : "not settled: " + c.note].map(cell).join(" | ") + " |"));
  L.push("", "## Not proposed, and why", "");
  file.notProposed.forEach((x) => L.push(`* ${x.items}: ${x.why}`));
  return L.join("\n") + "\n";
}

// Our Vegan and FSSAI verdicts against the Open Food Facts flags, for every concept that has an Open Food Facts entry.
function offCompareMd(seed, file, res) {
  const OFF = JSON.parse(readFileSync(here("imports/off-taxonomy-2026-12-08.json"), "utf8"));
  const get = (t) => OFF.ingredients[t] || OFF.additives[t];
  const flag = (tag, k) => { const seen = new Set(), q = [tag]; while (q.length) { const t = q.shift(); if (seen.has(t)) continue; seen.add(t); const e = get(t); if (!e || e.missing) continue; if (e[k]) return [e[k].en, t]; q.push(...(e.parents || [])); } return [null, null]; };
  const tagFor = (p) => {
    for (const n of [p.name, ...(p.alt || [])]) for (const t of OFF.asked[n] || []) if (get(t) && !get(t).missing) return t;
    const c = /\bINS (\d{3,4}[a-z]?)/.exec(p.name);
    return c && get("en:e" + c[1]) ? "en:e" + c[1] : null;
  };
  const ours = { suitable: "yes", not_suitable: "no", caution: "maybe" };
  const rows = [], skipped = [];
  const pages = res.st.pages.filter((p) => p.kind === "ingredient");
  pages.forEach((p) => {
    const prop = file.proposals.find((x) => x.change === "new concept" && x.page.id === p.id);
    const tag = prop ? (prop.off && prop.off.tag) : tagFor(p);
    if (!tag) return;
    [["Vegan", "vegan"], ["Vegetarian", "vegetarian"]].forEach(([L, k]) => {
      const [f, from] = flag(tag, k);
      if (!f) { skipped.push(p.id + " " + k); return; }
      const v = ours[res.r.V.of(p.id, lensOf(res.st, L)).verdict];
      rows.push({ id: p.id, name: p.name, proposed: prop ? prop.id : "", lens: L === "Vegan" ? "Vegan" : "FSSAI veg / OFF vegetarian", ours: v, off: f, tag, from, agree: v === f });
    });
  });
  const dis = rows.filter((x) => !x.agree);
  const L = ["# Our verdicts against the Open Food Facts flags, " + file.made, "",
    `Compared ${rows.length} verdicts on ${new Set(rows.map((x) => x.id)).size} ingredients that have an Open Food Facts entry (published ones and the proposals). ${dis.length} disagree. ${skipped.length} had no flag on the entry or its parents and were not compared.`,
    "", "Our words map to theirs as Yes = yes, No = no, Check first = maybe. Their vegetarian is the Western one (eggs allowed); ours is FSSAI's, where egg is non veg, so egg items disagree by definition. I did not change any rule to match.",
    "Run `node imports.mjs` to rebuild this from `imports/off-taxonomy-2026-12-08.json`.", "",
    "| ingredient | proposal | lens | ours | Open Food Facts | their entry (flag from) |", "|---|---|---|---|---|---|"];
  dis.forEach((x) => L.push("| " + [x.name, x.proposed, x.lens, x.ours, x.off, x.tag + (x.from !== x.tag ? " (" + x.from + ")" : "")].map(cell).join(" | ") + " |"));
  return { md: L.join("\n") + "\n", compared: rows.length, disagree: dis.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const seedFile = here("ontology-seed.json");
  const seed = JSON.parse(readFileSync(seedFile, "utf8"));
  const file = load();
  const bad = problems(seed, file);
  bad.forEach((m) => console.log("FAIL " + m));
  if (bad.length) process.exit(1);
  if (process.argv.includes("--apply")) {
    const acc = file.proposals.filter((p) => p.status === "accepted");
    const have = new Set(seed.pages.map((x) => x.id));
    acc.forEach((p) => (p.needs || []).forEach((n) => { if (!have.has(n) && !acc.some((q) => q.change === "new concept" && q.page.id === n)) { console.log(`FAIL ${p.id} needs ${n}: accept that proposal too`); process.exit(1); } }));
    const res = review(seed, { ...file, proposals: acc });
    if (res.misses.length) { console.log("FAIL the accepted proposals would move published verdicts:"); res.misses.forEach((m) => console.log("     " + m.join(" | "))); process.exit(1); }
    acc.filter((p) => !(p.change === "new concept" && have.has(p.page.id))).forEach((p) => applyOne(seed, file, p));
    writeFileSync(seedFile, JSON.stringify(seed));
    console.log(`added ${acc.length} accepted proposals to ontology-seed.json; now run npm test and node inline.mjs`);
  } else {
    const t = Date.now();
    const res = review(seed, file);
    writeFileSync(here("imports/REVIEW.md"), reviewMd(file, res));
    const oc = offCompareMd(seed, file, res);
    writeFileSync(here("imports/off-compare.md"), oc.md);
    console.log(`${file.proposals.length} proposals; adding all of them moves ${res.misses.length} published verdicts (${Date.now() - t} ms)`);
    res.culprits.forEach((c) => console.log(`FAIL ${c.id} moves: ` + c.misses.map((m) => m.join(" ")).join("; ")));
    console.log(`wrote imports/REVIEW.md and imports/off-compare.md: ${oc.compared} verdicts compared with Open Food Facts, ${oc.disagree} disagree`);
    process.exit(res.misses.length ? 1 : 0);
  }
}
