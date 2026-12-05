// Check the ontology studio's reasoning headless, with the same eyeling build the page loads.
// 1) On the published seed, eyeling's verdicts must equal HermiT's for Vegetarian (FSSAI), Jain, Strict Jain and Vegan.
// 2) The demo story: a new packet that contains potato is not for a Jain, and the chain says why.
// 3) A new vegetable that grows underground is classified as anantkay with no rule written for it.
// 4) Changing a lens moves verdicts: "in any form" on anantkay reaches turmeric powder.
// Run: NODE_PATH=<dir with eyeling@2.35.30> node check_ontology.mjs   (exit 1 on any failure)
import { createRequire } from "module";
import { readFileSync } from "fs";
const require = createRequire(import.meta.url);
const { reasonStream } = require("eyeling");
const Core = require("./onto-core.js");

const seed = JSON.parse(readFileSync(new URL("./ontology-seed.json", import.meta.url), "utf8"));
let failed = 0;
const ok = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); if (!cond) failed++; };
const run = (st) => { const F = Core.parse(reasonStream(Core.toN3(st), { proof: false }).closureN3); return { F, V: Core.verdicts(st, F) }; };
const lens = (st, id) => st.lenses.find((L) => L.id === id);
const clone = () => JSON.parse(JSON.stringify(seed));

let t = Date.now();
const base = run(seed);
const cmp = Core.compare(seed, base.V, seed.hermit);
// HermiT stored a verdict for every product and every flagged ingredient; an ingredient it flagged nothing for counts as suitable.
const stored = [seed.hermit.ingredients, seed.hermit.products].reduce((n, h) => n + Object.values(h).reduce((m, o) => m + Object.keys(o).length, 0), 0);
ok(cmp.misses.length === 0, `eyeling agrees with HermiT on ${cmp.checked - cmp.misses.length} of ${cmp.checked} published verdicts: ${stored} that HermiT stored, and ${cmp.checked - stored} ingredient verdicts it flagged nothing for, which count as suitable (${Date.now() - t} ms)`);
cmp.misses.slice(0, 12).forEach((m) => console.log("     " + m.join(" | ")));

const jain = lens(seed, "Jain");
const ab = base.V.of("AlooBhujia", jain);
ok(ab.verdict === "not_suitable" && ab.via.some((x) => x.item === "Potato"), "Aloo bhujia is not for a Jain because it contains Potato");
const why = ab.via.find((x) => x.item === "Potato").v.rules[0];
const path = Core.chain(seed, base.F, "Potato", why.target, why.anyForm);
console.log("     Potato " + path.map((s) => `${s[1]} ${s[2]}`).join(", then ") + ` ; Jain rule: ${why.why.slice(0, 60)}...`);
ok(path.length > 0, "the chain from Potato to the rule's class is found");
ok(base.V.of("AlooBhujia", lens(seed, "Vegetarian")).verdict !== "not_suitable", "Aloo bhujia is not ruled non veg by FSSAI");

// 2) A new packet that contains potato
let st = clone();
st.pages.push({ id: "PotatoWafers", name: "Potato wafers", kind: "page", alt: [], text: "", src: [], facts: [["contains", "Potato"], ["contains", "Salt"], ["contains", "SunflowerOil"]] });
let r = run(st);
ok(r.V.of("PotatoWafers", lens(st, "Jain")).verdict === "not_suitable", "a new packet of potato wafers is not for a Jain");
ok(r.V.of("PotatoWafers", lens(st, "Vegetarian")).verdict === "suitable", "the same packet is veg under FSSAI");

// 3) A new vegetable (chicory root), told only that it is a vegetable and grows underground
st = clone();
ok(!st.pages.some((p) => p.id === "ChicoryRoot"), "chicory root is not in the published ontology yet");
st.pages.push({ id: "ChicoryRoot", name: "Chicory root", kind: "page", alt: [], text: "", src: [], facts: [["typeOf", "Vegetable"], ["grows", "Underground"]] });
st.pages.push({ id: "ChicorySticks", name: "Chicory coffee mix", kind: "page", alt: [], text: "", src: [], facts: [["contains", "ChicoryRoot"]] });
r = run(st);
ok((r.F.classifiedAs || {}).ChicoryRoot && r.F.classifiedAs.ChicoryRoot.includes("Anantkay"), "ChicoryRoot is classified as Anantkay from its definition");
ok(r.V.of("ChicorySticks", lens(st, "Jain")).verdict === "not_suitable", "a packet that contains chicory root is not for a Jain");
const fj = r.V.of("ChicoryRoot", lens(st, "Vegetarian"));
ok(fj.verdict === "caution" && fj.unknownOrigin, "FSSAI says caution for chicory root: how it is obtained is not known");
st.pages.find((p) => p.id === "Vegetable").facts.push(["obtainedBy", "PlantHarvest"]);
r = run(st);
ok(r.V.of("ChicoryRoot", lens(st, "Vegetarian")).verdict === "suitable", "once Vegetable is obtained by plant harvest, chicory root inherits it and is veg");
st.pages.push({ id: "Mystery", name: "Mystery flavour", kind: "page", alt: [], text: "", src: [], facts: [] });
r = run(st);
ok(r.V.of("Mystery", lens(st, "Jain")).unknown, "a page with nothing known is a caution for every lens, never suitable");

// 4) Customise the Jain lens: anantkay in any form reaches turmeric powder (made from fresh turmeric)
st = clone();
const before = run(st).V.of("TurmericPowder", lens(st, "Jain")).verdict;
lens(st, "Jain").rules.find((x) => x.target === "Anantkay").anyForm = true;
r = run(st);
ok(before === "suitable" && r.V.of("TurmericPowder", lens(st, "Jain")).verdict === "not_suitable", "\"in any form\" on anantkay moves turmeric powder from suitable to not suitable");
const moved = Core.compare(st, r.V, seed.hermit).misses.filter((m) => m[1] === "Jain").length;
console.log(`     that one change moved ${moved} published Jain verdicts`);

// 5) A brand new lens written from scratch
st = clone();
st.lenses.push({ id: "NoRoots", name: "No root vegetables", short: "No roots", about: "", sources: [], rulings: null, why: {}, rules: [{ effect: "avoid", target: "RootVegetableWikipedia", except: [], why: "my rule", sources: [] }] });
r = run(st);
ok(r.V.of("Carrot", lens(st, "NoRoots")).verdict === "not_suitable" && r.V.of("Spinach", lens(st, "NoRoots")).verdict === "suitable", "a new lens avoids carrot and keeps spinach");

// 6) The guava story: a drink that contains guava. Guava is a multi seeded fruit (bahubija).
const gd = base.V.of("GuavaDrink", lens(seed, "StrictJain"));
ok(gd.verdict === "not_suitable" && gd.via.some((x) => x.item === "Guava"), "Guava drink is not for a strict Jain because it contains Guava");
ok(base.V.of("GuavaDrink", lens(seed, "Jain")).verdict === "caution", "for a lay Jain the same drink is check first, as the sources say");
ok((base.F.hit.Guava || []).some((r) => r.startsWith("RStrictJain")), "eyeling derived the triple :Guava :hit <a Strict Jain rule>");

// 7) Plain sentences and questions (onto-nl.js), with Tushar ji's examples from the goal doc
const NL = require("./onto-nl.js");
const write = (st, lines) => lines.map((l) => { const s = NL.parseStatement(l, NL.makeContext(st)); if (s.ok) NL.apply(s, st); return s; });
const ask = (st, q) => {
  const pq = NL.parseQuestion(q, NL.makeContext(st));
  if (pq.kind !== "diet") return { pq };
  const th = NL.resolveThing(pq.thing, st), rr = run(st);
  return { pq, th, verdict: th.id ? rr.V.of(th.id, lens(st, pq.lens)).verdict : null, rr };
};
st = clone();
const w1 = write(st, ["Dandelion is-a root-vegetable", "Jain diet allows ghee", "Jain diet denies root-vegetable"]);
ok(w1.every((s) => s.ok) && w1[2].kind === "rule" && w1[2].lens === "Jain", "goal doc statements are understood: is-a, allows, denies");
let a = ask(st, "Dandelian in Jain diet?");
ok(a.pq.kind === "diet" && a.th.unknown === "Dandelian", "a misspelt word is reported as unknown, never guessed");
a = ask(st, "Dandelion in Jain diet?");
ok(a.verdict === "not_suitable", "Dandelion in Jain diet? Not suitable, because dandelion is a root vegetable");
write(st, ["Minty herbal tea contains dandelion"]);
a = ask(st, "As a Jain, can I have Minty herbal tea?");
ok(a.verdict === "not_suitable", "As a Jain, can I have the tea that contains dandelion? No");
ok(a.rr.V.of("Ghee", lens(st, "Jain")).verdict === "suitable", "Jain diet allows ghee keeps ghee suitable");

st = clone();
const w2 = write(st, ["Papaya is a fruit.", "Fruits can be ripe or unripe.", "Unripe papaya is a type of papaya.", "Unripe papaya contains papain.",
  "Papain is a type of milky latex.", "Expecting mother shouldn't consume milky latex.", "Papaya fruit bar contains unripe papaya."]);
ok(!w2[1].ok && w2.filter((s) => s.ok).length === 6, "6 of 7 papaya lines understood; 'can be ripe or unripe' is reported, not guessed");
a = ask(st, "Can an expecting mother eat Papaya fruit bar?");
ok(a.verdict === "not_suitable", "expecting mother lens: Papaya fruit bar contains unripe papaya, which contains papain, a milky latex");

st = clone();
const qs = [["Can a Jain eat aloo bhujia?", "Jain", "AlooBhujia", "not_suitable"], ["Is guava ok for a strict Jain?", "StrictJain", "Guava", "not_suitable"],
  ["Is honey vegan?", "Vegan", "HoneyIng", "not_suitable"], ["Can a vegetarian eat paneer tikka?", "Vegetarian", "PaneerTikka", null],
  ["Can a strict Jain drink a guava drink?", "StrictJain", "GuavaDrink", "not_suitable"]];
for (const [q, L, id, v] of qs) {
  const x = ask(st, q);
  ok(x.pq.lens === L && x.th.id === id && (v === null || x.verdict === v), `question read right: ${q}`);
}
const iq = NL.parseQuestion("Is potato a root vegetable?", NL.makeContext(st));
ok(iq.kind === "isa" && base.F.under.Potato.includes(NL.makeContext(st).concept(iq.cls)), "Is potato a root vegetable? yes, from the reasoner's under facts");
ok(NL.parseQuestion("What contains potato?", NL.makeContext(st)).kind === "contains", "What contains potato? is a contains question");
ok(NL.parseQuestion("Which products are not for a Jain?", NL.makeContext(st)).kind === "notfor", "Which products are not for a Jain? is understood");
ok(!NL.parseStatement("Butterfly eats nectar", NL.makeContext(st)).ok, "'Butterfly eats nectar' is not taken as a diet rule");
const def = NL.parseStatement("An anantkay is a vegetable that grows underground.", NL.makeContext(st));
ok(def.ok && def.kind === "define" && def.genus === "vegetable" && def.value === "Underground", "a definition sentence becomes genus plus differentia");

process.exit(failed ? 1 : 0);
