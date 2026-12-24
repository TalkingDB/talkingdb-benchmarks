// One name under one lens, without the web page: the same reasoner, words and seed as index.html.
//   node verdict.mjs "Soy free" "soy lecithin" ["another name" ...]     prints one JSON line per name
//   node verdict.mjs --file 1 "Milk free" names.txt                     prints a lens file, version 1: one row per line of names.txt
import { createRequire } from "module";
import { existsSync, readFileSync, realpathSync } from "fs";
import { fileURLToPath } from "url";
const require = createRequire(import.meta.url);
const { reasonStream } = require("eyeling"), Core = require("./onto-core.js"), NL = require("./onto-nl.js");

export const loadSeed = () => JSON.parse(readFileSync(new URL("./ontology-seed.json", import.meta.url), "utf8"));

export function ask(st, lensName, names, said = new Map()) { // said: each step, and where it was read
  st = { ...st, lenses: structuredClone(st.lenses) }; // the reasoner fills in the lenses that are built on another
  const ctx = NL.makeContext(st), L = st.lenses.find((x) => x.id === ctx.lens(lensName));
  if (!L) throw new Error(`No lens is called “${lensName}”. The lenses are: ${st.lenses.map((x) => x.short).join(", ")}.`);
  // a list ("potato, salt") or a dish name ("chicken curry") becomes a page of its own, as on the web page
  const extra = [], things = names.map((name, i) => {
    const th = NL.resolveThing(name, st), id = "ZzName" + i;
    if (th.dish || th.label) extra.push(...(th.dish ? NL.dishPages(th, id, name) : NL.labelPages(th.label, id, name)));
    return { name, ids: th.dish || th.label ? [id] : th.id ? [th.id] : th.ambiguous || [] };
  });
  const pages = st.pages.concat(extra), seeds = things.flatMap((t) => t.ids), byId = Object.fromEntries(pages.map((p) => [p.id, p]));
  // a group ("bread") is answered from everything under it, so it needs the whole ontology; the rest need only what they rest on
  const mayGroup = (id) => byId[id].def || pages.some((p) => p.facts.some((f) => f[1] === id && (f[0] === "typeOf" || f[0] === "obtainedBy")));
  const s = { ...st, pages: seeds.some(mayGroup) ? pages : Core.slice(pages, seeds) };
  const F = Core.parse(reasonStream(Core.toN3(s), { proof: false }).closureN3), V = Core.verdicts(s, F);
  const nameOf = (id) => byId[id].name, eats = (p) => ["ingredient", "page", "product"].includes(p.kind);
  const members = (id) => ["class", "page"].includes(byId[id].kind) && !byId[id].facts.some((f) => f[0] === "contains")
    ? s.pages.filter((p) => p.id !== id && eats(p) && (F.under[p.id] || []).includes(id)).map((p) => p.id) : [];

  const from = (text, a, rel, b) => { const f = byId[a].facts.find((x) => x[0] === rel && x[1] === b); if (f) { const k = f[2] || st.defaultSource, src = st.sources[k]; said.set(text, [{ by: src.by, url: src.url || null }]); } return text; };
  const rule = (r) => `${L.short} ${r.effect === "caution" ? "is careful with" : L.group ? "avoids" : "does not eat"} ${r.ruling ? "anything obtained by " : ""}${nameOf(r.target)}${r.with && r.with.length ? " together with " + r.with.map(nameOf).join(" or ") : ""}`;
  const ruled = (r) => { said.set(rule(r), (r.sources || []).map((url) => ({ by: r.why || L.name, url }))); return rule(r); };
  const because = (d) => `a ${nameOf(d.genus)} that ${Core.REL[d.prop]} ${nameOf(d.value)}`;
  // the rules that gave this verdict: a No does not also cite a "careful with" rule
  const gave = (v) => v.rules.filter((r) => (r.effect === "caution") === (v.verdict === "caution"));
  // the shortest way from the name to the rule, then through what it contains
  const steps = (id, v) => gave(v).slice(0, 1).flatMap((r) => {
    const parts = !r.with ? [] : [[r.target], r.with].map((cs) => ((F.contains || {})[id] || []).find((x) => cs.some((c) => (F.under[x] || []).includes(c)))).filter(Boolean);
    return [...parts.map((x) => from(`${nameOf(id)} contains ${nameOf(x)}`, id, "contains", x)),
      ...Core.chain(s, F, parts[0] || id, r.target, r.anyForm).map(([a, rel, b]) => from(rel === "classifiedAs" ? `${nameOf(a)} counts as ${nameOf(b)}, because it is ${because(byId[b].def)}` : `${nameOf(a)} ${Core.REL[rel]} ${nameOf(b)}`, a, rel, b)), ruled(r)];
  }).concat((v.via || []).filter((x) => x.v.verdict === v.verdict).slice(0, 1).flatMap((x) => [from(`${nameOf(id)} contains ${nameOf(x.item)}`, id, "contains", x.item), ...steps(x.item, x.v)]));
  const sources = (v) => gave(v).flatMap((r) => r.sources || []).concat((v.via || []).filter((x) => x.v.verdict === v.verdict).flatMap((x) => sources(x.v)));

  const one = (id) => {
    const under = members(id), v = V.of(id, L);
    if (under.length) {
      const all = under.map((x) => V.of(x, L)), first = all[0].verdict, same = all.every((x) => x.verdict === first), count = (k) => all.filter((x) => x.verdict === k).length;
      return { verdict: same ? first : "caution", steps: [], sources: same ? all.flatMap(sources) : [],
        why: `${nameOf(id)} is a group of ${under.length}: ${count("not_suitable")} not suitable, ${count("caution")} check first, ${count("suitable")} suitable` };
    }
    const walk = steps(id, v), also = (L.allowed || L.allows || []).find((a) => (F.under[id] || []).includes(a));
    const settle = v.verdict === "caution" ? Core.settle(s, v, id, L) : [], careful = (/ is careful with (.*?)(?: together with .*)?$/.exec(walk[walk.length - 1]) || [])[1];
    return { verdict: v.verdict, steps: walk, sources: sources(v),
      why: v.verdict === "caution" ? settle.find((x) => careful && x.includes(`check first for ${careful}`)) || settle[0]
        : v.verdict === "suitable" ? (also ? `${L.short} also eats ${nameOf(also)}` : `No rule of ${L.short} applies`) : walk[walk.length - 1] };
  };
  return things.map(({ name, ids }) => {
    const all = ids.map(one), a = all[0];
    const r = !a ? { verdict: "caution", why: `“${name}” is not in the ontology`, steps: [], sources: [] }
      : all.every((x) => x.verdict === a.verdict) ? a
      : { verdict: "caution", why: `“${name}” can mean ${ids.map(nameOf).join(" or ")}, and they get different answers`, steps: [], sources: [] };
    return { name, matched: ids.length > 1 ? ids : ids[0] && !/^ZzName/.test(ids[0]) ? ids[0] : null, lens: L.id, verdict: r.verdict, why: r.why, steps: r.steps, sources: [...new Set(r.sources)] };
  });
}

// One lens as a file an app can load: no date in it, so the same names give the same file (tdb-symbolic-ai#67)
export function lensFile(st, version, lensName, names) {
  const said = new Map(), rows = ask(st, lensName, names, said);
  return { fileVersion: String(version), ontologyVersion: st.version, lens: st.lenses.find((L) => L.id === (rows[0] || {}).lens)?.name || lensName,
    rows: rows.map((r) => ({ name: r.name, verdict: r.verdict, why: r.why, steps: r.steps.map((says) => ({ says, sources: said.get(says) || [] })) })) };
}

// started by itself, also through a linked folder: comparing the typed path alone would print nothing and report success
const typed = process.argv[1];
if (typed && existsSync(typed) && realpathSync(typed) === realpathSync(fileURLToPath(import.meta.url))) {
  const [lensName, ...names] = process.argv.slice(2);
  try {
    if (lensName === "--file") {
      const [version, lens, path] = names, list = path ? readFileSync(path, "utf8").split(/\r?\n/).map((x) => x.trim()).filter(Boolean) : [];
      if (!list.length) throw new Error('Usage: node verdict.mjs --file 1 "Milk free" names.txt, with one name per line');
      console.log(JSON.stringify(lensFile(loadSeed(), version, lens, list), null, 1));
    } else {
    if (!names.length) throw new Error('Usage: node verdict.mjs "Soy free" "soy lecithin" ["another name" ...]');
    ask(loadSeed(), lensName, names).forEach((x) => console.log(JSON.stringify(x)));
    }
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
