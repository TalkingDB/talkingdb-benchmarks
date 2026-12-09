// Score a label reader on the label set (labels/label-set.json), item by item.
// Each expected item is right (returned as printed), wrong split (returned only merged with or cut from other
// text) or missed; each returned item that matches nothing expected is extra. Names are compared the way
// ingredient-extraction's evaluate.py compares them: lowercase letters, digits, % and . only.
// Usage: node labels.mjs today results/labels-baseline.json   (today's splitList on the label text)
//        node labels.mjs reader results/labels-after.json     (the label reader, readLabel)
// Both also score results/labels-ie-parser.json, the ingredient-extraction parser's output on the same labels.
import { createRequire } from "module";
import { readFileSync, writeFileSync, existsSync } from "fs";
const require = createRequire(import.meta.url);
const NL = require("./onto-nl.js");
const here = (p) => new URL(p, import.meta.url);
const [which = "reader", out] = process.argv.slice(2);
const set = JSON.parse(readFileSync(here("./labels/label-set.json"), "utf8")).labels;
const seed = JSON.parse(readFileSync(here("./ontology-seed.json"), "utf8"));
const ctx = NL.makeContext(seed);

const key = (s) => String(s).normalize("NFKD").toLowerCase().replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9%.]+/g, "");

export function score(expected, returned) {
  const ret = returned.map((r) => ({ text: r, k: key(r), used: false, part: false }));
  const items = expected.map((e) => ({ expected: e, k: key(e) }));
  for (const it of items) {
    const r = ret.find((x) => !x.used && x.k === it.k);
    if (r) { r.used = true; it.score = "right"; }
  }
  for (const it of items.filter((x) => !x.score)) {
    const r = ret.find((x) => !x.used && x.k && it.k && (x.k.includes(it.k) || it.k.includes(x.k)));
    if (r) { r.part = true; it.score = "wrong split"; it.returned = r.text; } else it.score = "missed";
  }
  const extra = ret.filter((x) => !x.used && !x.part).map((x) => x.text);
  const n = (s) => items.filter((x) => x.score === s).length;
  return { right: n("right"), wrong_split: n("wrong split"), missed: n("missed"), extra: extra.length, items, extra_items: extra };
}

function scoreLabel(lab, got) {
  if (got.status === "not run offline") return { id: lab.id, status: got.status };
  if (lab.expect === "not read") {
    const refused = got.status === "not read" || got.items.length === 0;
    return { id: lab.id, expect: "not read", status: got.status, why: got.why, correct: refused, extra: refused ? 0 : got.items.length, extra_items: refused ? [] : got.items };
  }
  return Object.assign({ id: lab.id, status: got.status, expected: lab.expected.length, returned: got.items.length }, got.why ? { why: got.why } : {}, score(lab.expected, got.items));
}

function total(rows) {
  const t = { labels: rows.length, measured: 0, expected: 0, right: 0, wrong_split: 0, missed: 0, extra: 0, refusals_expected: 0, refusals_correct: 0 };
  for (const r of rows) {
    if (r.status === "not run offline") continue;
    t.measured++;
    if (r.expect === "not read") { t.refusals_expected++; t.refusals_correct += r.correct ? 1 : 0; t.extra += r.extra; continue; }
    t.expected += r.expected; t.right += r.right; t.wrong_split += r.wrong_split; t.missed += r.missed; t.extra += r.extra;
  }
  return t;
}

const readers = {
  today: (lab) => ({ status: "read", items: NL.splitList(lab.text) }),
  reader: (lab) => {
    const r = NL.readLabel(lab.text, ctx);
    return r.ok ? { status: "read", items: NL.labelNames(r) } : { status: "not read", why: r.why, items: [] };
  }
};
const ours = set.map((lab) => scoreLabel(lab, readers[which](lab)));
const ieFile = here("./results/labels-ie-parser.json");
const ie = existsSync(ieFile) ? JSON.parse(readFileSync(ieFile, "utf8")) : null;
const theirs = ie ? set.map((lab) => {
  const g = ie.labels.find((x) => x.id === lab.id);
  return scoreLabel(lab, { status: g.status === "SUCCESS" ? "read" : g.status === "FAILED" ? "not read" : g.status, why: g.failure_reason, items: g.items });
}) : [];
const result = {
  run: `node labels.mjs ${which}${out ? " " + out : ""}`,
  scoring: "per expected item: right, wrong split or missed; per returned item that matches nothing expected: extra",
  ours: { reader: which === "today" ? "studio splitList (onto-nl.js) on the label text as pasted" : "studio readLabel (onto-nl.js) with the seed's names", total: total(ours), labels: ours },
  ingredient_extraction: ie ? { reader: ie.reader, total: total(theirs), labels: theirs } : null
};
if (out) writeFileSync(here("./" + out), JSON.stringify(result, null, 1) + "\n");
const line = (name, t) => console.log(`${name}: ${t.measured} of ${t.labels} labels measured; of ${t.expected} expected items ${t.right} right, ${t.wrong_split} wrong split, ${t.missed} missed; ${t.extra} extra; ${t.refusals_correct} of ${t.refusals_expected} refusals right`);
line(result.ours.reader, result.ours.total);
if (ie) line("ingredient-extraction parser", result.ingredient_extraction.total);
for (const r of ours) console.log(`  ${r.id}: ${r.status}${r.expect ? (r.correct ? ", refused as expected" : ", should have been refused") : `, ${r.right} right, ${r.wrong_split} wrong split, ${r.missed} missed, ${r.extra} extra`}${r.why ? " (" + r.why + ")" : ""}`);
