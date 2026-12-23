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
const factsOf = (p) => (p.change === "new concept" ? p.page.facts : p.change === "new fact" ? [p.fact] : []);
const namesOf = (p) => (p.change === "new concept" ? p.page.alt : p.change === "new name" ? p.alt : []);
const nameSrc = (p) => (p.change === "new concept" ? p.page.altSrc : p.altSrc) || {};
const isIn = (st, p) => !!(st.accepted || {})[p.id];

// Add one proposal to a state. Each fact is [relation, to, the source that states it, the proposal], and the state's
// "accepted" register says who accepted each proposal and when. An open proposal has no source per fact yet, so the
// review, which is never saved, falls back to its first source.
export function applyOne(st, file, p) {
  const first = (p.sources[0] || { source: "off" }).source;
  const cite = (key) => {
    const s = file.sources[key];
    st.sources = st.sources || {};
    if (!st.sources[key]) st.sources[key] = { kind: s.kind, by: s.by, date: s.date, url: s.url || undefined, note: s.note };
    return key;
  };
  const facts = factsOf(p).map((f) => [f[0], f[1], cite(f[2] || first), p.id]);
  let page = st.pages.find((q) => q.id === subject(p));
  if (p.change === "new concept") {
    const urls = [...new Set(p.sources.map((x) => file.sources[x.source].url).filter(Boolean))];
    page = { id: p.page.id, name: p.page.name, kind: p.page.kind, alt: [], text: p.why, src: urls, facts: [], from: cite(first), proposal: p.id };
    if (p.off && p.off.tag) page.ref = p.off.tag;
    st.pages.push(page);
  }
  page.facts.push(...facts);
  namesOf(p).filter((a) => !page.alt.includes(a)).forEach((a) => { page.alt.push(a); page.altSrc = { ...page.altSrc, [a]: cite(nameSrc(p)[a] || first) }; });
  st.accepted = { ...st.accepted, [p.id]: { ...p.accepted } };
}

// Why a yes is not enough yet: nobody or no date is recorded, or a fact or a name does not say which source states it.
// That source is one the proposal quotes, or one of our own ("written"), dated.
function refusals(file, p) {
  const a = p.accepted || {}, out = [];
  const states = (key) => p.sources.some((x) => x.source === key) || (file.sources[key] || {}).kind === "written";
  if (!String(a.by || "").trim() || !/^\d{4}-\d{2}-\d{2}$/.test(a.on || "")) out.push('accepted, but not by who and when: add "accepted": {"by": name, "on": "YYYY-MM-DD"}');
  factsOf(p).filter((f) => !states(f[2])).forEach((f) => out.push(`no quoted source for "${subject(p)} ${Core.REL[f[0]]} ${f[1]}"`));
  namesOf(p).filter((n) => !states(nameSrc(p)[n])).forEach((n) => out.push(`no quoted source for the name "${n}"`));
  return out.map((m) => p.id + ": " + m);
}

// Proposals that went in and no longer match: edited, or the yes taken back, after that. Named, so nobody reads an
// answer the ontology does not give. A name keeps no proposal id, so only a name that is gone from the page shows here.
export function stale(st, file) {
  return file.proposals.filter((p) => isIn(st, p)).filter((p) => {
    const page = st.pages.find((x) => x.id === subject(p)) || { facts: [], alt: [] }, was = st.accepted[p.id], now = p.accepted || {};
    return p.status !== "accepted" || was.by !== now.by || was.on !== now.on || namesOf(p).some((n) => !page.alt.includes(n)) ||
      JSON.stringify(page.facts.filter((f) => f[3] === p.id).map((f) => f.slice(0, 3))) !== JSON.stringify(factsOf(p));
  }).map((p) => p.id + ": it is in the ontology, but this file now says something else; change the ontology too, or put the proposal back");
}

// Add every accepted proposal that is not in yet, all or none. Changes the state only when there is no error.
export function applyAccepted(st, file) {
  const acc = file.proposals.filter((p) => p.status === "accepted" && !isIn(st, p));
  const have = new Set(st.pages.map((x) => x.id).concat(acc.filter((p) => p.change === "new concept").map((p) => p.page.id)));
  const errors = stale(st, file).concat(acc.flatMap((p) => refusals(file, p).concat((p.needs || []).filter((n) => !have.has(n)).map((n) => `${p.id}: needs ${n}, accept that proposal too`))));
  if (acc.length && !errors.length) errors.push(...review(st, { ...file, proposals: acc }).misses.map((m) => "would move a published verdict: " + m.join(" | ")));
  if (!errors.length) acc.forEach((p) => applyOne(st, file, p));
  return { errors, added: errors.length ? [] : acc.map((p) => p.id) };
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
      if ((ids.has(p.page.id) && !isIn(seed, p)) || mine.has(p.page.id)) say("id already used: " + p.page.id);
      mine.add(p.page.id);
    } else if (!ids.has(p.to)) say("no such concept: " + p.to);
  });
  const known = new Set([...ids, ...mine]);
  file.proposals.forEach((p) => {
    factsOf(p).forEach((f) => { if (!Core.REL[f[0]]) out.push(p.id + ": unknown relation " + f[0]); if (!known.has(f[1])) out.push(p.id + ": no such concept " + f[1]); });
    (p.needs || []).forEach((n) => { if (!known.has(n)) out.push(p.id + ": needs " + n + ", which nothing provides"); });
  });
  return out;
}

const run = (st) => { const F = Core.parse(reasonStream(Core.toN3(st), { proof: false }).closureN3); return { F, V: Core.verdicts(st, F) }; };
const lensOf = (st, id) => st.lenses.find((L) => L.id === id);

// Every proposal that is not in yet, added at once: no published verdict may move. If one does, find which one moves it.
export function review(seed, file) {
  const st = JSON.parse(JSON.stringify(seed));
  const todo = file.proposals.filter((p) => !isIn(seed, p));
  todo.forEach((p) => applyOne(st, file, p));
  const r = run(st);
  const misses = Core.compare(seed, r.V, seed.hermit).misses;
  const culprits = [];
  if (misses.length) todo.forEach((p) => {
    const one = JSON.parse(JSON.stringify(seed));
    (p.needs || []).forEach((n) => { const q = todo.find((x) => x.change === "new concept" && x.page.id === n); if (q) applyOne(one, file, q); });
    applyOne(one, file, p);
    const m = Core.compare(seed, run(one).V, seed.hermit).misses;
    if (m.length) culprits.push({ id: p.id, misses: m });
  });
  const rows = file.proposals.map((p) => ({ p, v: LENSES.map(([L]) => r.V.of(subject(p), lensOf(st, L)).verdict) }));
  return { st, r, misses, culprits, rows };
}

const short = (file, x) => file.sources[x.source].short;
const factText = (p) => factsOf(p).length ? factsOf(p).map((f) => Core.REL[f[0]] + " " + f[1] + (f[2] ? " [" + f[2] + "]" : "")).join("; ") : "also called " + p.alt.map((a) => "\"" + a + "\"").join(", ");
const cell = (s) => String(s).replace(/\|/g, "/").replace(/\n/g, " ");

function reviewMd(file, res) {
  const n = (s) => file.proposals.filter((p) => p.status === s).length;
  const L = [];
  L.push("# Import review, " + file.made, "");
  L.push(`Proposals: ${file.proposals.length}. Accepted ${n("accepted")}, rejected ${n("rejected")}, open ${n("open")}.`, "");
  L.push("How to decide: in `imports/proposals.json` set `status` to `accepted` with `\"accepted\": {\"by\": name, \"on\": \"YYYY-MM-DD\"}`, or to `rejected`, and name the source that states each fact (third value) and each other name (`altSrc`). Then run `node imports.mjs --apply`, `node inline.mjs` and `npm test`.",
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
    const was = file.proposals.filter((p) => isIn(seed, p)).length, { errors, added } = applyAccepted(seed, file);
    errors.forEach((m) => console.log("FAIL " + m));
    if (errors.length) { console.log("nothing was added"); process.exit(1); }
    if (added.length) writeFileSync(seedFile, JSON.stringify(seed));
    console.log(`added ${added.length} accepted proposals to ontology-seed.json (${added.join(", ") || "none"}), ${was} already in; now run node inline.mjs and npm test`);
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
