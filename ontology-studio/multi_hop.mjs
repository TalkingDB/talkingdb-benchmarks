// How many facts does each published verdict chain together?
// For every one of the 916 published verdicts (194 ingredients and 35 products, four lenses) this counts the facts
// in the shortest explanation the studio can show: the "contains" links from a product down to the item that
// decides it, the "is a type of" / "is obtained by" / "is made from" / definition links from that item up to the
// class a lens rule names, and the lens rule itself. Verdicts that rest on the closed world (no rule reaches the
// item, or no allowed way of obtaining it is known) have no chain and are counted apart.
// Run: npm install && npm run multi-hop   (writes results/multi_hop.json; exits 1 if the verdicts no longer
// match HermiT, so the counts are never reported on a broken run)
import { createRequire } from "module";
import { readFileSync, writeFileSync, mkdirSync } from "fs";
const require = createRequire(import.meta.url);
const { reasonStream } = require("eyeling");
const Core = require("./onto-core.js");

const seed = JSON.parse(readFileSync(new URL("./ontology-seed.json", import.meta.url), "utf8"));
const F = Core.parse(reasonStream(Core.toN3(seed), { proof: false }).closureN3);
const V = Core.verdicts(seed, F);
const cmp = Core.compare(seed, V, seed.hermit);
if (cmp.misses.length) { console.log(`FAIL eyeling and HermiT differ on ${cmp.misses.length} verdicts; not counting`); process.exit(1); }

const byId = Object.fromEntries(seed.pages.map((p) => [p.id, p]));
const lensById = Object.fromEntries(seed.lenses.map((L) => [L.id, L]));
const name = (id) => (byId[id] && byId[id].name) || id;

// Shortest path of stated "contains" facts from a product to an item (1 for a direct ingredient).
function containsDepth(from, to) {
  const q = [[from, 0]], seen = new Set([from]);
  while (q.length) {
    const [n, d] = q.shift();
    if (n === to) return d;
    for (const f of (byId[n] ? byId[n].facts : [])) if (f[0] === "contains" && !seen.has(f[1])) { seen.add(f[1]); q.push([f[1], d + 1]); }
  }
  return null;
}

// Facts in the shortest chain that explains one item's own verdict under a lens, or null when it rests on the
// closed world or a pair rule rather than a chain.
function itemChain(id, v) {
  let best = null;
  for (const r of v.rules || []) {
    if (r.with && r.with.length) continue;
    const path = Core.chain(seed, F, id, r.target, r.anyForm);
    if (id !== r.target && !path.length) continue;
    const n = path.length + 1;                       // the links up to the rule's class, plus the rule
    if (!best || n < best.facts) best = { facts: n, steps: path.map((s) => `${name(s[0])} ${Core.REL[s[1]] || "is classified as"} ${name(s[2])}`), rule: r.why.split(".")[0] };
  }
  return best;
}

const ingredients = seed.pages.filter((p) => p.kind === "ingredient" && !p.from).map((p) => p.id);
const rows = [];
for (const L of Object.keys(seed.hermit.ingredients)) {
  const lens = lensById[L];
  const items = ingredients.map((id) => ["ingredient", id]).concat(Object.keys(seed.hermit.products[L]).map((id) => ["product", id]));
  for (const [kind, id] of items) {
    const v = V.of(id, lens);
    let explained = null;
    if (v.verdict !== "suitable") {
      const own = itemChain(id, v);
      if (own) explained = own;
      for (const x of v.via) {
        if (x.v.verdict !== v.verdict) continue;      // only items that set the product's verdict
        const c = itemChain(x.item, x.v), d = containsDepth(id, x.item);
        if (!c || d === null) continue;
        const n = d + c.facts;
        if (!explained || n < explained.facts) explained = { facts: n, steps: [`${name(id)} contains ${name(x.item)}${d > 1 ? ` (through ${d} contains links)` : ""}`].concat(c.steps), rule: c.rule };
      }
    }
    const pairRule = !explained && (v.rules || []).some((r) => r.with && r.with.length);
    rows.push({ lens: L, kind, id, verdict: v.verdict, facts: explained ? explained.facts : null, explanation: explained, ...(explained ? {} : { no_chain: pairRule ? "pair rule" : "closed world" }) });
  }
}

const chained = rows.filter((r) => r.facts !== null);
const dist = {};
chained.forEach((r) => { dist[r.facts] = (dist[r.facts] || 0) + 1; });
const atLeast3 = chained.filter((r) => r.facts >= 3).length;
const longest = chained.reduce((a, r) => (r.facts > a.facts ? r : a), chained[0]);
// A grouping class such as "Butter (kind)" adds a hop; counting a hop into one as no hop is the other defensible count.
const kindHops = (r) => r.explanation.steps.filter((s) => / \(kind\)$/.test(s)).length;
const viaGrouping = chained.filter((r) => kindHops(r) > 0).length;
const atLeast3WithoutGrouping = chained.filter((r) => r.facts - kindHops(r) >= 3).length;
const pairRule = rows.filter((r) => r.no_chain === "pair rule").length;
const summary = {
  published_verdicts: rows.length,
  hermit_agreement: `${cmp.checked - cmp.misses.length} of ${cmp.checked}`,
  by_verdict: rows.reduce((m, r) => ((m[r.verdict] = (m[r.verdict] || 0) + 1), m), {}),
  explained_by_a_chain: chained.length,
  no_chain: { closed_world: rows.length - chained.length - pairRule, pair_rule: pairRule },
  facts_per_chain: dist,
  chains_of_3_or_more_facts: atLeast3,
  chains_through_a_grouping_class: viaGrouping,
  chains_of_3_or_more_facts_not_counting_grouping_hops: atLeast3WithoutGrouping,
  longest_chain: { lens: longest.lens, id: longest.id, verdict: longest.verdict, facts: longest.facts, steps: longest.explanation.steps, rule: longest.explanation.rule },
  note: "Shortest chain the studio can show for each verdict, counting contains links, class links (a definition counts as one link) and the lens rule. Verdicts with no chain rest on the closed world (no rule reaches the item, or no allowed way of obtaining it is known) or on a pair rule (two items together, such as a pulse with curd)."
};
mkdirSync(new URL("./results/", import.meta.url), { recursive: true });
writeFileSync(new URL("./results/multi_hop.json", import.meta.url), JSON.stringify({ summary, verdicts: rows }, null, 1) + "\n");

console.log(`published verdicts: ${rows.length} (eyeling agrees with HermiT on ${summary.hermit_agreement})`);
console.log(`by verdict: ${JSON.stringify(summary.by_verdict)}`);
console.log(`explained by a chain of facts: ${chained.length}; no chain: ${summary.no_chain.closed_world} closed world, ${pairRule} pair rule`);
console.log("facts per chain: " + Object.keys(dist).sort((a, b) => a - b).map((k) => `${k}: ${dist[k]}`).join(", "));
console.log(`chains of 3 or more facts: ${atLeast3} of ${chained.length}`);
console.log(`chains through a grouping class such as "Butter (kind)": ${viaGrouping}; not counting those hops, ${atLeast3WithoutGrouping} of ${chained.length} chain 3 or more`);
console.log(`longest: ${longest.id} under ${longest.lens}, ${longest.facts} facts: ${longest.explanation.steps.join("; ")}; rule: ${longest.explanation.rule}`);
