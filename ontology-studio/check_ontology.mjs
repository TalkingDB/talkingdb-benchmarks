// Check the ontology studio's reasoning headless, with the same eyeling build the page loads.
// 1) On the published seed, eyeling's verdicts must equal HermiT's for Vegetarian (FSSAI), Jain, Strict Jain and Vegan.
// 2) The demo story: a new packet that contains potato is not for a Jain, and the chain says why.
// 3) A new vegetable that grows underground is classified as anantkay with no rule written for it.
// 4) Changing a lens moves verdicts: "in any form" on anantkay reaches turmeric powder.
// Run: NODE_PATH=<dir with eyeling@2.35.30> node check_ontology.mjs   (exit 1 on any failure)
import { createRequire } from "module";
import { readFileSync } from "fs";
import { gunzipSync } from "zlib";
import { openPage } from "./page.mjs";
const require = createRequire(import.meta.url);
const { reasonStream } = require("eyeling");
const Core = require("./onto-core.js");

const seed = JSON.parse(readFileSync(new URL("./ontology-seed.json", import.meta.url), "utf8"));
let failed = 0;
const ok = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); if (!cond) failed++; };
const run = (st) => { const F = Core.parse(reasonStream(Core.toN3(st), { proof: false }).closureN3); return { F, V: Core.verdicts(st, F) }; };
const lens = (st, id) => st.lenses.find((L) => L.id === id);
const clone = () => JSON.parse(JSON.stringify(seed));
const pageOf = (st, id) => st.pages.find((p) => p.id === id);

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
// "Is oat flour vegan?": the lens is the longest lens name at the end, and the rest is the food, however many words it has
const isAsked = NL.makeContext(seed), longNames = seed.pages.filter((p) => p.kind !== "class" && p.kind !== "process").map((p) => [p.name.replace(/ \(.*\)$/, "").toLowerCase(), p.id]).filter(([n, id]) => / /.test(n) && !/[,;:()]| an? /.test(n) && isAsked.concept(n) === id);
const isMissed = [["vegan", "Vegan"], ["strict jain", "StrictJain"], ["gluten free", "AllergenGluten"]].flatMap(([w, L]) => longNames.filter(([n, id]) => { const p = NL.parseQuestion(`Is ${n} ${w}?`, isAsked); return p.kind !== "diet" || p.lens !== L || isAsked.concept(p.thing) !== id; }).map(([n]) => n + " " + w));
ok(longNames.length > 700 && !isMissed.length, `"Is ... vegan?", "strict jain?" and "gluten free?" are read for each of ${longNames.length} names of two words or more: ` + (isMissed.length + " missed, " + isMissed.slice(0, 4).join("; ")));
const isOthers = [["Is a tomato vegan?", "diet"], ["Is honey a vegan?", "diet"], ["Is honey not vegan?", "unknown"], ["Is honey never vegan?", "unknown"], ["Is honey rarely vegan?", "unknown"], ["Is honey barely vegan?", "unknown"], ["Is honey harmful for vegans?", "unknown"], ["Is honey excluded for vegans?", "unknown"], ["Is red meat (not pork) vegan?", "diet"], ["Is it true that honey isn't vegan?", "unknown"], ["Is it false that honey is vegan?", "unknown"], ["Is honey anything but vegan?", "unknown"], ["Is honey avoided by vegans?", "unknown"], ["Is honey forbidden for a vegan?", "unknown"], ["Is honey not suitable for vegans?", "unknown"], ["Why is honey not ok for vegans?", "diet"], ["Is honey ok for vegans?", "diet"], ["Is dandelion a root vegetable?", "isa"], ["Is vegan?", "unknown"]].map(([q, k]) => [q, NL.parseQuestion(q, isAsked).kind, k]);
ok(isOthers.every((x) => x[1] === x[2]), "an article is not part of the food, and a question with not is not answered the wrong way round: " + isOthers.map((x) => x[0] + " " + x[1]).join("; "));
const iq = NL.parseQuestion("Is potato a root vegetable?", NL.makeContext(st));
ok(iq.kind === "isa" && base.F.under.Potato.includes(NL.makeContext(st).concept(iq.cls)), "Is potato a root vegetable? yes, from the reasoner's under facts");
ok(NL.parseQuestion("What contains potato?", NL.makeContext(st)).kind === "contains", "What contains potato? is a contains question");
ok(NL.parseQuestion("Which products are not for a Jain?", NL.makeContext(st)).kind === "notfor", "Which products are not for a Jain? is understood");
ok(!NL.parseStatement("Butterfly eats nectar", NL.makeContext(st)).ok, "'Butterfly eats nectar' is not taken as a diet rule");
const def = NL.parseStatement("An anantkay is a vegetable that grows underground.", NL.makeContext(st));
ok(def.ok && def.kind === "define" && def.genus === "vegetable" && def.value === "Underground", "a definition sentence becomes genus plus differentia");

// A name that is also a word JavaScript gives every object, "constructor", is looked up like any other name.
st = clone();
let nameError = "";
try {
  ok(NL.makeContext(st).senses("constructor").length === 0 && NL.makeContext(st).lens("constructor") === null, "a name nobody wrote, constructor, is not known, as an entry or as a lens");
  NL.apply(NL.parseStatement("Constructor is a type of ingredient.", NL.makeContext(st)), st, { kind: "written", by: "check", date: "2026-12-23" });
  ok(NL.makeContext(st).senses("constructor").join() === "Constructor", "written once, constructor is found");
} catch (e) { nameError = e.message; }
ok(!nameError, "looking up the name constructor does not stop the page: " + (nameError || "no error"));
// A rule the studio cannot check, with an amount or about something missing, is refused and saves nothing (benchmarks#35)
const wrote = (line) => { const x = clone(), ch = NL.apply(NL.parseStatement(line, NL.makeContext(x)), x, { kind: "written", by: "check", date: "2026-12-23" }); return { ch, same: JSON.stringify([x.pages, x.lenses]) === JSON.stringify([seed.pages, seed.lenses]) }; };
const cannot = [["Low sugar diet avoids sugar above 10 g.", "“sugar above 10 g”", "“sugar”"], ["Coastal job avoids thread below 10 mm.", "“thread below 10 mm”", "“thread”"], ["Website avoids product without a unit.", "“product without a unit”", "“product”"],
  ["I do not eat more than 5 grams of salt.", "more than 5 grams"], ["Lowfat is vegan without oil over 3%.", "oil over 3%"], ["I am vegan but I eat honey under twelve grams.", "honey under twelve grams"], ["Jain does not eat onion except onion under 1 g.", "onion under 1 g"],
  ["Coastal job avoids bolts smaller than M8.", "“bolts smaller than M8”", "“bolts”"], ["Keto avoids 10 oz of steak.", "10 oz of steak"], ["Website avoids product that does not have a unit.", "that does not have a unit", "“product”"], ["Website avoids product that has no unit.", "that has no unit", "“product”"], ["Keto limits sugar to 10 g.", "sugar to 10 g", "“sugar”"],
  ["Coastal job avoids 10 mm of thread.", "10 mm of thread"], ["Coastal job avoids bolts 10 mm long.", "bolts 10 mm long", "“bolts”"], ["Coastal job avoids bolts 10 mm.", "bolts 10 mm", "“bolts”"], ["Low sugar diet avoids drinks with 10% sugar.", "“drinks with 10% sugar”", "“drinks”"], ["Low sugar diet avoids food containing 20 % sugar.", "containing 20 % sugar", "“food”"], ["Low salt diet avoids salt above .5 g.", "salt above .5 g"], ["Low salt diet avoids fifteen grams of salt.", "fifteen grams of salt"], ["Website avoids product having no unit.", "having no unit", "“product”"],
  ["Low sugar diet limits sugar to half a teaspoon.", "sugar to half a teaspoon"], ["Low salt diet avoids salt above a teaspoon.", "salt above a teaspoon"], ["Low sugar diet limits sugar to 1 tsp.", "sugar to 1 tsp"], ["Low egg diet limits eggs to 2.", "eggs to 2"], ["Low salt diet avoids salt above sixty grams.", "salt above sixty grams"], ["I do not eat a lot of sugar", "a lot of sugar"], ["I do not eat too much sugar", "too much sugar"], ["Low sugar diet avoids at least 10 g of sugar.", "at least 10 g of sugar"], ["Low sugar diet avoids sugar >= 10 g.", "sugar >= 10 g"],
  ["Website avoids price above $10.", "price above $10", "“price”"], ["Coastal job avoids bolts below grade 8.8.", "bolts below grade 8.8", "“bolts”"], ["Website avoids pages slower than 3 seconds.", "pages slower than 3 seconds", "“pages”"], ["Website avoids product that lacks a unit.", "that lacks a unit", "“product”"], ["Website avoids product that doesn't state a unit.", "a unit", "“product”"], ["Website avoids product with missing unit.", "missing unit", "“product”"], ["Website avoids product not containing a unit.", "not containing a unit", "“product”"]]
  .map(([line, ...names]) => { const w = wrote(line); return [line, w.same && names.every((n) => (w.ch.refused || "").includes(n)), w.ch.refused]; });
ok(cannot.every((x) => x[1]), "a rule with an amount or about something missing is refused, named, and saves nothing: " + cannot.map((x) => x[1] ? x[2] : "NOT REFUSED " + x[0] + " " + x[2]).join("; "));
// amounts without a number, how often, and an exception to what a lens allows: the rest alone would allow more than was written
const vague = ["Vegan allows honey but not a lot", "Vegan allows honey, a little", "Vegan allows honey, but only a little", "Vegan allows honey, in moderation", "Vegan allows honey, one spoonful", "Vegan allows honey, a drop", "Vegan allows honey and ghee in small amounts", "Vegan allows honey except in large amounts", "Vegan allows honey twice a week", "Vegan allows honey occasionally", "Vegan allows honey up to", "Vegan avoids sugar over", "Vegan avoids sugar in large amounts", "Vegan avoids lots of sugar", "Vegan avoids high amounts of sugar", "Vegan allows 2 drops of honey", "Vegan allows one glass of milk", "Vegan allows \u00bd cup of honey", "Vegan limits sugar to a pinch", "Coastal job avoids bolts 10 mm maximum", "Coastal job avoids bolts 10 mm max", "Coastal job avoids bolts 10 mm diameter", "Coastal job avoids rods 2 inch across", "Coastal job avoids thread 10 mm apart", "Vegan allows dairy except butter", "Vegan allows honey, on Sundays", "Vegan allows honey, if it is organic", "Vegan allows honey, but only raw"].map((line) => [line, wrote(line)]);
ok(vague.every((x) => x[1].ch.refused && x[1].same), "a rule with an amount in words, how often, or an exception that would be lost is refused and saves nothing: " + vague.map((x) => (x[1].ch.refused ? "" : "NOT REFUSED ") + x[0]).join("; "));
const hints = [["Coastal job avoids thread 10 mm at most.", "\u201cthread\u201d"], ["Low sugar diet avoids 1/2 cup of sugar.", "1/2 cup of sugar"]].map(([line, want]) => { const r = wrote(line).ch.refused || ""; return [r, r.includes(want) && !/example \u201c(?:1\/|thread 10)/.test(r)]; });
ok(hints.every((x) => x[1]), "the example it gives is the kind of thing, without half of the amount: " + hints.map((x) => x[0]).join("; "));
const can = ["Vegan allows honey and propolis.", "Vegan allows oat milk and honey.", "Vegan avoids food left over.", "Vegan avoids high dose vitamins.", "Coastal job avoids 10 mm long bolts.", "Coastal job avoids 10 mm thick plate.", "Vegan avoids glass noodles.", "Vegan avoids chocolate drops.", "Vegan avoids lemon drops.", "Coastal job avoids carbon steel in any form.", "Low sugar diet avoids sugar.", "Jain does not eat foods that grow below ground", "Jain does not eat INS 471", "Vegan avoids E920 L-cysteine.", "Keto avoids 2% milk.", "Keto avoids 70% dark chocolate.", "Jain does not eat 5 spice powder", "Camper avoids food cooked over a fire", "Beegan is vegan without wheat", "Plain diet avoids vitamin B12", "Coastal job avoids 316L stainless steel.", "Website avoids 5G phones.", "Coastal job avoids 10 mm bolts.", "Coastal job avoids 1/4 inch bolts."].map((line) => [line, wrote(line).ch]);
ok(can.every((x) => !x[1].refused && x[1].changes.length), "a rule about a kind of thing is still saved, a number in its name or not: " + can.map((x) => x[0] + " " + (x[1].refused || "saved")).join("; "));
// what an exception allows gets no example: following "write butter instead" would switch the allergy rule off
const loose = ["Milk free allows butter up to 5 g.", "I am vegan but I eat honey under 5 g", "Jain does not eat onion except onion under 1 g."].map((line) => [line, wrote(line).ch.refused || ""]);
ok(loose.every((x) => /^I cannot check/.test(x[1]) && !/instead|example/.test(x[1])), "a refused exception suggests no wider one: " + loose.map((x) => x[1]).join("; "));
const pork = wrote("I do not eat pork").ch.changes.map((c) => c[2]).join();
ok(pork === "Pork" && base.F.under.Bacon.includes("Pork"), "\"I do not eat pork\" covers bacon: the rule is about " + pork);
const asked = openPage(), sure = [["I do not eat peanuts because I am allergic", 1], ["I do not eat foods that grow below ground", 0], ["I am vegan with a nut allergy", 0], ["I do not eat meat but I eat fish", 0], ["I do not eat wibble", 0], ["I do not eat onion or garlic", 1], ["I am vegan but I eat honey", 1]].map(([q, use]) => [q, asked.answer(q), use]);
ok(sure.every((x) => x[2] ? /Use this as my diet/.test(x[1]) : /^I do not know “/.test(x[1]) && !/Use this/.test(x[1])), "a diet with a word the ontology does not know is not offered for use: " + sure.map((x) => x[0] + " " + x[1].slice(0, 45)).join("; "));
const notUsed = [["I do not eat onions because they make me sick so no garlic", /I leave out a reason/], ["I grow potatoes", /Start with a diet I know/], ["Hello there", /I could not read that question/]].map(([q, says]) => [q, says.test(asked.answer(q))]);
notUsed.push(["I am Jain and vegan", /one diet at a time/.test(asked.answer("I am Jain and vegan"))]);
ok(notUsed.every((x) => x[1]), "a sentence about you that is not used says why: " + notUsed.map((x) => x[0] + " " + x[1]).join("; "));
// the name rule holds in every spelling, and on a pasted label, also for a copy an older version saved (its rules have no words)
const spelled = [["I do not eat gelatine", "Can I eat pork gelatin?"], ["I do not eat chillies", "Can I eat red chilli powder?"], ["I do not eat ginger root", "Can I eat fresh ginger?"], ["I do not eat chilis", "Can I eat red chilli powder?"], ["I do not eat rice", "Can I eat white rice, salt?"], ["Jain avoids rice", "Can a Jain eat white rice, salt?"]].map(([d, q]) => {
  const p = openPage(); p.write(d); const s = p.saved(), old = JSON.parse(JSON.stringify(s)); old.lenses.forEach((L) => L.rules.forEach((r) => { delete r.words; }));
  return [d, q, [p, openPage(old)].map((x) => (/ (Yes|No|Check first)\. /.exec(x.answer(q)) || [])[1]).join()]; });
ok(spelled.every((x) => !/Yes|^,|,$/.test(x[2])), "a food named after what you avoid is never Yes, in any spelling, on a label, or from an older saved copy: " + spelled.map((x) => x.join(" ")).join("; "));
// a shorter other name is the general kind: "I do not eat rajma" (Kidney beans) says nothing of soy beans, and the reason names what was really found
const kindPage = openPage(), kindOf = [["Aba", "rajma", "soybean", "Yes"], ["Abb", "cornflour", "potato starch", "Yes"], ["Abc", "palm olein", "sunflower oil", "Yes"], ["Abd", "kidney beans", "moong dal", "Yes"], ["Abe", "beans", "moong dal", "Check first"], ["Abf", "chile", "red chilli powder", "Check first"], ["Abg", "chilli pepper", "red chilli powder", "Check first"], ["Abh", "wheat flour", "rice flour", "Check first"],
  ["Aca", "cooking oil", "sunflower oil", "Check first"], ["Acb", "edible flour", "rice flour", "Check first"], ["Acc", "mixed seeds", "sesame oil", "Check first"], ["Acd", "food starch", "corn starch", "Check first"], ["Ace", "cornflour", "salt, modified starch", "Check first"], ["Acf", "corn starch", "starch", "Check first"], ["Acg", "palmolein", "oil", "Check first"], ["Ach", "makhan", "peanut butter", "Check first"], ["Aci", "gelatine", "pork gelatin", "Check first"]];
kindPage.write(kindOf.map(([who, no]) => `${who} avoids ${no}.`).join("\n"));
const kinds = kindOf.map(([who, no, food, want]) => {
  const a = kindPage.answer(`Can a ${who} eat ${food}?`), said = /“([^”]+)”, which has “([^”]+)” in it|The name of [^“]*? has “([^”]+)” in it/.exec(a) || [];
  return [no, food, (/ (Yes|No|Check first)\. /.exec(a) || [a.slice(0, 80)])[1] || a.slice(0, 80), want, said[1] ? said[1] + " has " + said[2] : said[3] || "", want === "Yes" || (said[1] ? seed.pages.some((g) => (g.alt || []).includes(said[1])) : !!said[3] && !/\(/.test(said[3]))]; });
ok(kinds.every((x) => x[2] === x[3] && x[5]), "what you avoid is looked for by its general kind only in a food that does not say which one it is, and the reason shows the name it was found in: " + kinds.map((x) => `no ${x[0]}, ${x[1]}: ${x[2]} ${x[4]}`).join("; "));
// through the Write page's own button, and after a reload: what a sentence takes back is saved
const keptLater = [["Jain allows honey", "Jain avoids honey", "Can a Jain eat honey?", /No\. /], ["I do not eat nuts", "I am allergic to nuts", "Can I eat potato?", /Check first\. /], ["Vegan allows dairy", "Vegan does not eat animal ingredients", "Can a vegan eat milk?", /No\. /], ["I do not eat onion", "I do not eat rice", "Can I eat white rice?", /Check first\. .*“rice” in it/]]
  .map(([a, b, q, want]) => { const p = openPage(); p.write(a); p.write(b); return [b, want.test(p.answer(q)) && want.test(openPage(p.saved()).answer(q))]; });
ok(keptLater.every((x) => x[1]), "the Write page keeps a later sentence, also after a reload: " + keptLater.map((x) => x.join(" ")).join("; "));
const preview = (text) => { const h = readFileSync(new URL("./index.html", import.meta.url), "utf8"); return new Function("OntoNL", "clone", "st", "esc", "cap", "nameOf", "describe", h.slice(h.indexOf("function readLines(text) {"), h.indexOf("function describe(s, scratch) {")) + "return readLines;")(NL, (x) => JSON.parse(JSON.stringify(x)), clone(), String, String, String, () => "")(text).map((r) => /applies only to/.test(r.text) ? 1 : 0).join(""); };
// the page's own answer, start to end: the word it shows, and what it must say with it
const onPage = [["Can a vegetarian eat Ham (E250), Salt?", "No.", /Ham/], ["Can a vegetarian eat INGREDIENTS: Ham (E250), Salt", "No.", /Ham/], ["Can a vegan eat Marshmallow (E162), Salt?", "Check first.", /not on record/], ["Can a Jain and nut free person eat almond?", "No.", /Nut free/], ["Can a vegan and nut free person eat tree nut?", "No.", /Nut free alone: No/],
  ["Can a vegetarian eat biscuit?", "Check first.", /What is in Biscuit is not on record/], ["Can a vegan eat biscuit?", "Check first.", /not for a vegan.*Ragi/], ["Can a vegan eat rice, salt. Contains: soy, 10.0% milk", "No.", /10\.0% milk/], ["Can a vegan eat rice. May contain milk.", "Check first.", /may contain/i], ["Can a vegan eat bread?", "It depends.", /Garlic bread/], ["Can a vegetarian eat anantkay?", "Yes.", /group/], ["Can a nut free and vegan person eat brown sugar?", "Check first.", /What would settle it Vegan says check first/], ["Is oat flour vegan?", "Yes.", /oat flour/i]].map(([q, word, says]) => { const t = asked.answer(q), got = (/(?:^|\s)(No|Yes|Check first|It depends)\.(?=\s)/.exec(t) || [])[1] + "."; return [q, got === word && says.test(t), got, t.slice(0, 260)]; });
ok(onPage.every((x) => x[1]), "the page itself answers: " + onPage.map((x) => x[1] ? x[0] + " " + x[2] : "WRONG " + x[0] + " " + x[2] + " [" + x[3] + "]").join("; "));
// a food you defined and then said more about answers from its own facts too, on the page and in the lens file; two lenses together keep the No of one
const defined = clone(); ["Zorb is a vegetable that grows underground.", "Zorb contains milk.", "Toffee crunch is a candy that contains milk.", "Toffee crunch contains egg.", "Milk candy is a candy that contains milk.", "Jain avoids biscuit."].forEach((x) => NL.apply(NL.parseStatement(x, NL.makeContext(defined)), defined, { kind: "written", by: "check", date: "2026-12-24" }));
const wrotePage = openPage({ ...defined, defs: 1 }), ownFacts = [["Can a vegan eat zorb?", "No"], ["Can a milk free person eat zorb?", "No"], ["Can a vegetarian eat toffee crunch?", "No"], ["Can a Jain eat milk candy?", "No|It depends"], ["Can a Jain and vegan person eat biscuit?", "No"], ["Can a vegan eat biscuit?", "Check first"]].map(([q, want]) => [q, (/(?:^|\s)(No|Yes|Check first|It depends)\.(?=\s)/.exec(wrotePage.answer(q)) || [])[1], want]);
ok(ownFacts.every((x) => x[2].split("|").includes(x[1])), "a defined food answers from its own facts too, and a No of one lens stays with two: " + ownFacts.map((x) => x[0] + " " + x[1]).join("; "));
const notes = [["Coastal job avoids carbon steel in any form.\nInland job avoids carbon steel.", "11"], ["Coastal job avoids carbon steel.\nBolt is a type of carbon steel.", "00"], ["Coastal job avoids carbon steel.\nBolt is made from carbon steel.", "10"], ["Coastal job avoids carbon steel in any form.\nBolt is made from carbon steel.", "00"], ["Coastal job avoids carbon steel.\nBolt contains carbon steel.", "00"], ["Beegan is vegan without wibble", "1"], ["Low sugar diet avoids sugar.\nJain does not eat onion.", "00"]].map(([t, want]) => [t.replace("\n", " "), preview(t), want]);
ok(notes.every((x) => x[1] === x[2]), "a rule about a thing with nothing under it says it applies only to that thing: " + notes.map((x) => x[0] + " " + x[1]).join("; "));

// 8) Reading real ingredient labels (onto-nl.js readLabel): a tree, never a guess
const lctx = NL.makeContext(seed);
const readL = (text) => { try { return NL.readLabel(text, lctx); } catch (e) { return { ok: false, why: "readLabel threw: " + e.message, items: [], allergens: [] }; } };
const names = (items) => (items || []).map((n) => n.text);
let L1 = readL("Ingredients: Sugars (sugar, strawberry puree) • Milk protein concentrate");
ok(L1.ok && names(L1.items).join("|") === "Sugars|Milk protein concentrate" && names(L1.items[0].children).join("|") === "sugar|strawberry puree", "a bullet separates items, and a bracket holds the sub-items");
L1 = readL("Wheat flour (wheat, iron (ferric citrate), niacin), sugar; salt");
ok(L1.ok && names(L1.items).join("|") === "Wheat flour|sugar|salt" && names(L1.items[0].children).join("|") === "wheat|iron|niacin" && names(L1.items[0].children[1].children).join("|") === "ferric citrate", "nested brackets nest, and a semicolon separates items");
L1 = readL("Salt and vinegar seasoning (salt, acetic acid)");
ok(L1.ok && names(L1.items).join("|") === "Salt and vinegar seasoning" && L1.items[0].keptAnd, "\"Salt and vinegar seasoning\" stays one name: the ontology does not know both parts");
L1 = readL("wheat flour, butter and garlic powder");
ok(L1.ok && names(L1.items).join("|") === "wheat flour|butter|garlic powder", "\"butter and garlic powder\" splits: the ontology knows both parts");
L1 = readL("Roasted Peanuts (54.5%), Emulsifier [INS 322 (i)], Thickener (412), flavour enhancer (E621)");
ok(L1.ok && L1.items[0].percent === 54.5 && L1.items[1].codes.join() === "INS 322(i)" && L1.items[1].id === "Emulsifier" && L1.items[2].id === "GuarGum" && L1.items[3].codes.join() === "E621" && L1.items.every((n) => !n.children.length), "a percent and an additive code belong to their item; INS 412 is read as guar gum through its code");
L1 = readL("INGREDIENTS: ENRICHED WHEAT FLOUR (NIACIN), TURMERIC (COLOR), SILICON DIOXIDE AS AN ANTICAKING AGENT, Humectant: Glycerol.");
ok(L1.ok && L1.items[1].role === "colour" && !L1.items[1].children.length && L1.items[2].text === "SILICON DIOXIDE" && L1.items[2].role === "anti-caking agent" && L1.items[3].text === "Humectant" && names(L1.items[3].children).join() === "Glycerol", "a function name in brackets, after \"as\" or before a colon is the item's role (EU additive classes)");
const noodles = "INSTANT NOODLES\ningredients: noodles (84%) [wheat flour, palm oil, salt, thickener (412)], seasoning (16%) [salt, sugar, spices & condiments (onion, garlic, chilli), flavour enhancer (E621)].\nMay contain traces of egg and soy.\nNet Wt 70 g";
L1 = readL(noodles);
ok(L1.ok && names(L1.items).join("|") === "noodles|seasoning" && L1.allergens.length === 1 && L1.allergens[0].kind === "may contain" && L1.allergens[0].items.map((x) => x.text).join("|") === "egg|soy", "\"May contain traces of egg and soy\" is an allergen statement, not an ingredient");
const spanOk = (n) => NL.clean(noodles.slice(n.span[0], n.span[1])) === n.text && n.children.every(spanOk);
ok(L1.ok && L1.items.every(spanOk), "every item keeps the span of its printed text");
L1 = readL("Ingredients: Whole milk, Sugar.\nContains: Milk.\nMay contain milk, eggs, soy and tree nuts.");
ok(L1.ok && L1.allergens.map((a) => a.kind + ":" + a.items.map((x) => x.text).join("+")).join("|") === "contains:Milk|may contain:milk+eggs+soy+tree nuts", "\"Contains:\" and \"May contain\" lines both become allergen statements");
L1 = readL("CRUNCHY OATS\nHigh in fibre\nMade with wholesome natural ingredients\n500 g");
ok(!L1.ok && /ingredient list/i.test(L1.why || ""), "front of pack text is not read as a list, and says why: " + (L1.why || ""));
L1 = readL("INGREDIENTS: Sugar, Cocoa Butter, Whole Milk Powder (18%), Cocoa Mass, Emulsifier (Soy Lecithin,");
ok(!L1.ok && /cut off|close/i.test(L1.why || ""), "a list cut off inside a bracket is not read, and says why: " + (L1.why || ""));
ok(readL("Ingredients: sugar, salt").heading === true && readL("Is it safe?").heading === false, "the reader says whether it found an Ingredients heading, so a one line question is not taken for a label");
// one real label end to end: the noodles label under the Jain lens
st = clone();
const lab = NL.readLabel(noodles, NL.makeContext(st));
const lp = NL.labelPages(lab, "ZzLabel", "Noodles label");
r = run({ pages: st.pages.concat(lp), lenses: st.lenses });
const nv = r.V.of("ZzLabel", lens(st, "Jain"));
ok(nv.verdict === "not_suitable" && nv.via.some((x) => x.item === "Onion" || x.item === "Garlic"), "the noodles label is not for a Jain: it contains onion and garlic, read from the nested seasoning");
ok(r.V.of("ZzLabel", lens(st, "Vegetarian")).verdict === "caution", "the same label is check first for FSSAI: wheat, chilli and E621 are not in the ontology");
// a label never loses a name: what the reader cannot place stays in the verdict as unknown, so the closed world says check first
const lpOf = (text) => NL.labelPages(readL(text), "ZzT", "T");
const unknownNames = (pages) => pages.filter((p) => p.id !== "ZzT").map((p) => p.name.toLowerCase());
const contained = (pages) => pages[0].facts.filter((f) => f[0] === "contains").map((f) => f[1]);
ok(unknownNames(lpOf("Ingredients: sugar, chicken seasoning (salt, sugar)")).includes("chicken seasoning"), "an unknown name with sub-items still counts as unknown: \"chicken seasoning (salt, sugar)\" is not just salt and sugar");
ok(contained(lpOf("Ingredients: sugar, thickeners (412, 904)")).includes(lctx.concept("E904")) && contained(lpOf("Ingredients: sugar, thickeners (412, 904)")).includes(lctx.concept("E412")), "every additive code in a bracket counts, not only the first: 412 and 904");
ok(names(readL("Ingredients: cashew, nutritional yeast, garlic powder, salt").items).join("|") === "cashew|nutritional yeast|garlic powder|salt", "\"nutritional yeast\" is an ingredient, not the start of the nutrition table");
ok(unknownNames(lpOf("Ingredients: sugar, घी")).length === 1, "a name the reader could not read counts as unknown, so it cannot pass as fine");
// what a label says is never dropped without a word: it counts, or the answer is check first and names it
const labelRun = (texts) => {
  const labs = texts.map((t) => readL(t)), lps = labs.map((l, i) => l.ok ? NL.labelPages(l, "ZzR" + i, "Label") : []);
  const got = run({ pages: Core.slice(seed.pages.concat(lps.flat()), lps.filter((p) => p.length).map((p) => p[0].id)), lenses: seed.lenses, sources: seed.sources, defaultSource: seed.defaultSource });
  return texts.map((t, i) => ({ t, lab: labs[i], of: (short) => labs[i].ok ? got.V.of("ZzR" + i, seed.lenses.find((L) => L.short === short)).verdict : "not read", named: lps[i].map((p) => p.name).join(" | ") }));
};
const lostRows = [["Ham (E250), Salt", "Vegetarian", "not_suitable"], ["Prawns (E223), Salt", "Vegetarian", "not_suitable"], ["Cheese (E160b), Salt", "Vegan", "not_suitable"], ["Potato (E220), Salt", "Jain", "not_suitable"], ["Wheat flour (E1105), Salt", "Vegan", "caution"],
  ["potato, salt. Allergens: milk", "Vegan", "not_suitable"], ["potato, salt. Allergen information: contains milk", "Milk free", "not_suitable"], ["potato, salt. Allergy advice: contains milk, nuts (almonds)", "Nut free", "not_suitable"], ["potato, salt. Allergen information: may contain traces of milk.", "Vegan", "caution"],
  ["gelatin (gelling agent) (sugar, salt)", "Vegan", "not_suitable"], ["Sugar, Salt.\nMade in a facility that also processes milk.", "Vegan", "caution"], ["Sugar, Salt.\nManufactured in a plant which handles products containing soy, milk and nuts.", "Milk free", "caution"], ["Sugar, Salt.\nIngredients for the filling: milk, sugar.", "Vegan", "caution"], ["Contains: milk\nHill Foods Ltd", "Milk free", "not_suitable", "before"],
  // and what is not an ingredient changes nothing
  ["potato, salt. Allergy advice: for allergens, see ingredients in bold.", "Vegan", "suitable"], ["potato, salt. Allergens: none.", "Vegan", "suitable"], ["potato, salt.\nMade in a facility that does not process nuts, only milk.", "Vegan", "caution"], ["potato, thickeners & stabilisers (412, 440), permitted natural colour (E160b), salt.\nContains no artificial colours.\nSuitable for vegetarians.\nStore in a cool, dry place.\nBest before 6 months\nNutrition information per 100 g\nEnergy 200 kcal\nProtein 5 g\nMade in India", "Vegan", "suitable"]];
const lostRead = labelRun(lostRows.map(([t, , , before]) => before ? t + "\nIngredients: potato, salt" : "Ingredients: " + t));
const lostBad = lostRows.filter(([, L, want], i) => lostRead[i].of(L) !== want).map(([t, L, want]) => t + " for " + L + ": " + lostRead[lostRows.findIndex((x) => x[0] === t)].of(L) + ", not " + want);
ok(!lostBad.length, "a food beside a code or a bracket, an unknown code, an allergens line and a facility line all count, and storage or nutrition lines do not: " + (lostBad.join("; ") || lostRows.length + " labels"));
// what stands outside the list and matters is never lost, after the list, after the nutrition table or before the heading
const outside = [["Contains organic egg yolk and milk", "not_suitable"], ["Contains: Organic Milk"], ["Contains: Milk, Soy, see bold text", "not_suitable"], ["Contains milk, soy (see bold).", "not_suitable"], ["Allergens in bold: milk", "not_suitable"], ["Milk is highlighted in bold."], ["Not suitable for vegans."], ["No longer suitable for vegans."], ["No longer free from milk."], ["No longer milk free."], ["20.0% Milk"], ["Not suitable for milk allergy sufferers."], ["Allergens milk, soy", "not_suitable"], ["Can contain traces of milk."],
  ["Topping: organic milk, sugar."], ["* made with organic milk"], ["*Organic milk powder"], ["No added sugar but includes milk."], ["Free from gluten, made with milk."], ["We cannot guarantee this product is free from milk."], ["Packed in a factory where nuts are handled and milk is used."], ["Milk is processed in this facility, which also handles sesame."], ["Milk may be present."], ["Best before 6 months, contains milk"], ["Net Wt. 200 g gelatin capsule"], ["दूध, जिलेटिन"], ["Contient : lait."],
  ["Not vegan"], ["Non-vegetarian"], ["Suitable for vegetarians, not vegans."], ["Allergen information: Free from gluten but contains milk.", "not_suitable"], ["Contains: no gluten but milk", "not_suitable"], ["For allergens (milk, egg) see ingredients in bold.", "not_suitable"], ["Coating: sodium caseinate 2%"], ["Coating: animal fat 10%"], ["Not free from milk."], ["Cannot be guaranteed milk free"], ["Batch No. 12 gelatin capsule"], ["Quality beef coating."], ["Peut contenir : lait"], ["Kann Spuren von Milch enthalten"], ["Serve with the milk sachet inside."], ["Allergens: no gluten, milk"],
  ["Free from gluten, includes milk."], ["Free from gluten includes milk."], ["Does not contain nuts, uses milk powder"], ["No preservatives, coated in milk or dark chocolate"], ["Contains: wheat, free from nuts, milk", "not_suitable"], ["For allergens (whey, beef) see ingredients in bold."], ["Stir-in sauce made with cream"], ["Enjoy our gelatin sweets"], ["Serve chilled\nmade with milk and gelatin"], ["Stir in the cheese powder"], ["Add contents of the cheese pouch"]];
const saidAt = [(x) => "Ingredients: potato, salt.\n" + x, (x) => "Ingredients: potato, salt\nNutrition facts\nEnergy 200 kcal\n" + x, (x) => "Ingredients: potato, salt.\nMfd. by: Hill Foods\n" + x];
const front = ["Can contain milk", "Allergens present: milk, egg", "Not suitable for milk allergy sufferers", "Made in a facility that handles milk", "This product contains milk.", "WARNING: CONTAINS MILK", "• Contains milk", "We cannot say this is free of milk"].map((x) => [x + "\ningredients: potato, salt"]);
const inside = [["Ingredients: beans prepared in a ham stock, salt"], ["Ingredients: cheese (made in a traditional way with rennet), salt", "not_suitable"], ["Ingredients: potato, salt, made on equipment that also processes milk"], ["Ingredients: potato, salt processed in a factory with milk"], ["For allergen advice call us\nINGREDIENTS potato, gelatin, salt\nBest before see base", "not_suitable"], ["Ingredients: noodles (wheat flour, packed in a facility with milk), ham", "not_suitable"]];
const saidAll = outside.flatMap(([x, want]) => saidAt.map((f) => [f(x), want])).concat(front, inside), saidRead = labelRun(saidAll.map((x) => x[0]));
const saidBad = saidAll.map(([t, want], i) => [t, saidRead[i].of("Vegan"), want]).filter(([, got, want]) => got === "suitable" || (want && got !== want));
ok(!saidBad.length, `${saidAll.length} labels that name milk, egg or gelatin outside the plain list, or say who should not eat it, are never a vegan Yes: ` + (saidBad.map((x) => JSON.stringify(x[0]) + " " + x[1]).join("; ") || "none lost"));
// a whole ordinary label still gets its Yes, and the page can say what it left out
const plainLines = ["Allergy advice: For allergens, including cereals containing gluten, see ingredients in bold.", "For allergens, see\nIngredients in bold.", "Allergens: None known.", "Allergen information: does not contain any of the 14 allergens.", "Made in an allergen-free facility.", "Hill Foods Ltd, 12 High Street, London W1 2AB", "Mfd. by: Hill Foods Pvt. Ltd., Plot 5, MIDC, Pune 411001", "Mfg. by Hill Foods, Unit 5, Industrial Estate, Pune", "Distributed by Hill Foods Inc., Austin, TX", "Lic. No. 10012022000123", "Net Wt. 200 g", "M.R.P. Rs. 50 (incl. of all taxes)", "Best before 6 months from manufacture.", "Use by date: see front of pack", "EXP: 12/2027", "Lot 123", "Store in a cool, dry place.", "Keep refrigerated. Do not freeze.", "Once opened, consume within 3 days.", "Serving size 30 g", "Cooking instructions: boil for 5 minutes.", "Suitable for vegetarians and vegans.", "100% Vegetarian", "Gluten free", "Dairy free", "No added preservatives or colours", "Trans fat free", "High in fibre", "Country of origin: India", "Made in the UK for Hill Foods Ltd", "Packaged in a protective atmosphere.", "Customer care: care@hill.example 1800 123 456", "Typical values per 100g", "Energy 200 kcal", "Fat 2g, of which saturates 1g", "Salt 0.5 g", "*Percent daily values are based on a 2,000 calorie diet.", "Warning: choking hazard.", "Not suitable for children under 3 years.", "Please recycle", "This pack contains 6 servings", "Cook from frozen.", "Thiamin 4%", "Niacin 6%", "Guaranteed fresh until printed date", "Distributed by: Hill Foods, Orange, CA 92868", "Exp. Date: 12/2027", "Heat oil in a pan and fry for 2 minutes.", "Packaged under protective atmosphere", "Allergen information: Free from milk, egg and nuts.", "Does not contain milk, egg or nuts.", "No milk, egg or nuts.", "Free from: gluten, milk, egg", "Free from artificial colours, flavours and preservatives.", "Free from tree nuts and peanuts", "100% veg"];
const plainRead = labelRun(plainLines.map((x) => "Ingredients: potato, salt.\n" + x).concat("Ingredients: potato, salt.\n" + plainLines.join("\n")));
ok(plainRead.every((x) => x.of("Vegan") === "suitable"), plainLines.length + " ordinary label lines, one by one and all together, change nothing: " + (plainRead.filter((x) => x.of("Vegan") !== "suitable").map((x) => JSON.stringify(x.t.slice(27, 120)) + " not read " + x.lab.notRead.map((n) => n.text).join("/")).join("; ") || "all Yes"));
ok(plainRead.slice(-1)[0].lab.skipped.length > 25, "and what it left out is kept for the page: " + plainRead.slice(-1)[0].lab.skipped.length + " lines");
// a group does not say which one is in it: Yes only while none in the group is a No
const grouped = labelRun(["vegetables, salt", "spices, salt", "vegetables (tomato, cabbage), salt", "potato starch, vegetables, salt", "salt. May contain vegetables"].map((x) => "Ingredients: " + x)), groupSays = (l) => grouped.map((x) => x.of(l)).join();
ok(groupSays("Jain") === "caution,caution,suitable,not_suitable,caution" && groupSays("Vegan") === "suitable,suitable,suitable,suitable,suitable", "\"vegetables\" on a label is check first for a Jain, since potato is one, and Yes for a vegan; one that lists them is answered from the list: " + groupSays("Jain") + " / " + groupSays("Vegan"));
// the brackets settle it only when they name one of the group; what a type of product holds beside them nobody says; a trace line says nothing of which one; a member counts with what it contains
const settled = [["vegetables (salt), sugar", "Jain", "caution"], ["fruit (sulphur dioxide), salt", "Jain", "caution"], ["masala (salt), sugar", "Jain", "caution"], ["vegetables (tomato, cabbage), salt, vegetables", "Jain", "caution"], ["vegetables (tomato, cabbage), salt. May contain vegetables", "Jain", "caution"], ["bread, salt", "Vegan", "caution"], ["biscuit, salt", "Vegan", "caution"],
  ["biscuit (wheat flour, sugar, palm oil), salt", "Vegan", "caution"], ["biscuit (wheat flour, beetroot red), salt", "Vegan", "caution"], ["biscuit (wheat flour, sugar, palm oil), salt", "Vegetarian", "caution"], ["vegetables (tomato, cabbage), salt", "Vegetarian", "suitable"], ["enzymes (water, salt)", "Vegetarian", "caution"], ["cereals, salt", "Gluten free", "caution"],
  // flavours say nothing of the rest; "..." says there is more, and so do parts that add up to less
  ["marshmallow (strawberry, vanilla), sugar", "Vegetarian", "caution"], ["ice cream (vanilla, strawberry), sugar", "Vegetarian", "caution"], ["biscuit (almond, cocoa), sugar", "Vegetarian", "caution"], ["ice cream (cream, sugar, vanilla)", "Vegetarian", "caution"], ["vegetables (tomato, ...), salt", "Jain", "caution"], ["vegetables (tomato ..), salt", "Jain", "caution"], ["rice, sugar...", "Vegan", "caution"],
  ["vegetables 40% (tomato 5%), salt", "Jain", "caution"], ["vegetables 40% (tomato 25%, cabbage 14%), salt", "Jain", "suitable"], ["vegetables 40% (tomato 60%, cabbage 40%), salt", "Jain", "suitable"], ["vegetables (tomato 2%), salt", "Jain", "suitable"], ["vegetables 2% (tomato 1%), salt", "Jain", "caution"], ["vegetables 10% (tomato 3%, cabbage 2%, spinach 2%, pumpkin 0.5%), salt", "Jain", "caution"],
  // a type of product stays Check first: gelatin in the marshmallow is what the brackets may leave out
  ["biscuit (oats, raisins), salt", "Vegetarian", "caution"], ["ice cream (honey, almond), salt", "Vegetarian", "caution"], ["ice cream (corn, coconut), salt", "Vegetarian", "caution"], ["bread (wheat flour, yeast, salt), sugar", "Vegetarian", "caution"], ["biscuit (oats, honey), salt", "Vegetarian", "caution"], ["marshmallow (sugar, corn starch), oats", "Vegetarian", "caution"], ["biscuit (wheat flour, egg), salt", "Vegan", "not_suitable"],
  ["vegetables 5% (tomato 1%, cabbage 1%, spinach 1%, pumpkin 0.5%), salt", "Jain", "caution"]];
const settledRun = labelRun(settled.map((x) => "Ingredients: " + x[0])).map((x, i) => [...settled[i], x.of(settled[i][1])]);
ok(settledRun.every((x) => x[2] === x[3]), "a group on a label is settled only by brackets that name one of it, and a type of product never: " + settledRun.map((x) => `${x[0]} for ${x[1]} ${x[3]}${x[2] === x[3] ? "" : " NOT " + x[2]}`).join("; "));
const freeFrom = labelRun(["rice, salt. Free from: milk, egg", "Ingredients: rice, salt. Free from milk and egg.", "Ingredients: rice, salt\nFree from: milk, egg", "Ingredients: rice, milk, salt. Free from: egg"]).map((x) => [x.t, x.of("Vegan"), x.lab.items.map((i) => i.text).join("+")]);
ok(freeFrom.map((x) => x[1]).join() === "suitable,suitable,suitable,not_suitable" && freeFrom[0][2] === "rice+salt", "what a label is free from is not in it, on the same line too: " + freeFrom.map((x) => x.join(" | ")).join("; "));
// "no" and "0%" in an allergen line speak of what stands on the same line, and an item that starts with "no" and names a food is never dropped
const noLines = ["Contains: soy, no-longer milk free", "Contains: soy, no vegan product", "Contains: soy, no veg", "Contains: Soy, Nuts: without\nMilk", "Contains: Soy, Nuts - No\nMilk", "Contains: Soy, Nuts No\nMilk", "Contains: Soy, Nuts: No Milk", "Contains: soy 0%\nEGG", "Contains: 5\u00b70% EGG", "Contains: 10. 0% EGG", "Contains: soy, no longer milk powder free", "Contains: soy, not milk free", "No longer certified vegan", "No longer plant based", "No longer approved for vegans", "Contains: soy, nuts: zero\nMilk", "No more milk free", "Contains: soy, no longer milk free", "Contains: soy, no longer free from milk", "Contains: 10 .0% egg", "Contains: soy, no longer 100% milk free", "Contains: soy, no longer guaranteed free from milk", "Contains: soy, no longer gluten and milk free", "Contains: soy, no longer vegan", "Contains: soy, not applicable for vegans", "Contains: soy, not known to be milk free", "Contains: soy, non vegan", "Contains:\nSoy\nYes\nNuts\nNo\nMilk\nYes"];
const noSaid = labelRun(noLines.map((x) => "Ingredients: rice, salt.\n" + x)).map((x, i) => [noLines[i], x.of("Vegan"), x.lab.notRead.length || x.lab.allergens.length]);
ok(noSaid.every((x) => x[1] !== "suitable" && x[2]), "a line with no or 0% that can be read in two ways is never Yes: " + noSaid.map((x) => `${JSON.stringify(x[0])} ${x[1]}`).join("; "));
const noneOf = labelRun(["Contains: soy, 0% dairy", "Contains: soy, 0 % egg", "Contains: soy, no milk", "0% dairy, 100% taste", "Contains soy, no\nmilk", "Contains soy, but no\nadded milk", "Contains soy without\nmilk", "Contains: soy, E162. 0% egg", "Contains: soy, no egg, none of xyzol", "Contains: soy, no egg, 0% dairy"].map((x) => "Ingredients: rice, salt.\n" + x));
ok(noneOf.every((x) => x.of("Vegan") === "suitable" && /dairy|egg|milk/i.test(x.lab.skipped.map((s) => s.text).join())) && noneOf.slice(-2).map((x) => x.lab.skipped.map((s) => s.text).join()).join(" | ") === "no egg, none of xyzol | no egg, 0% dairy", "a clear none stays a none, and the page can say which claim it left out: " + noneOf.map((x) => JSON.stringify(x.t.slice(25)) + " " + x.of("Vegan")).join("; "));
// "free from gluten, milk powder" right behind the list: is the milk powder absent, or the next item? Only a colon or a closed list settles it
const twoWays = [["Ingredients: sugar, oats\nfree from gluten, milk powder, salt", "not_suitable"], ["Ingredients: sugar, oats\nfree from gluten, milk powder and salt.", "not_suitable"], ["INGREDIENTS: SUGAR, OATS\nFREE FROM GLUTEN, MILK POWDER, SALT", "caution"], ["Ingredients: rice, salt. Free from artificial colours, milk powder, sugar", "caution"], ["Ingredients: rice, salt\nFree from gluten; milk powder; sugar", "caution"], ["Ingredients: rice, salt.\nContains: wheat\nFREE FROM GLUTEN, MILK POWDER", "caution"],
  ["Ingredients: rice, salt.\nFree from milk, egg and nuts.", "suitable"], ["INGREDIENTS: RICE, SALT\nFREE FROM: MILK, EGG", "suitable"], ["Ingredients: rice, salt\nFree from gluten", "suitable"]];
const twoRead = labelRun(twoWays.map((x) => x[0])).map((x, i) => [...twoWays[i], x.of("Vegan"), /milk/i.test(x.named)]);
ok(twoRead.every((x) => x[1] === x[2] && (x[1] !== "caution" || x[3])), "what follows \"free from\" right behind the list is never lost: " + twoRead.map((x) => `${JSON.stringify(x[0])} ${x[2]}${x[1] === x[2] ? "" : " NOT " + x[1]}`).join("; "));
// one item with a line of its own about allergens is a label, not a name: "rice. May contain milk." for a vegan is Check first, not No
const oneItem = [["rice. May contain milk.", true], ["Ingredients: rice.\nMay contain milk.", true], ["Ingredients: rice.\nContains: milk", true], ["milk free chocolate", false], ["rice with milk", false], ["drink containing milk", false]].map(([t, want]) => [t, !!NL.resolveThing(t, seed).label, want]);
ok(oneItem.every((x) => x[1] === x[2]), "one item with an allergen line is read as a label, a name with a food in it is not: " + oneItem.map((x) => JSON.stringify(x[0]) + (x[1] ? " label" : " name")).join("; "));
const ownName = labelRun(["Lactose-free milk", "soy, lactose-free milk", "Non-hydrolysed lecithin", "Gluten free, milk", "Milk and non-GMO soy", "wheat and fat free milk powder", "milk and 0% nuts", "wheat and lactose-free milk", "2.0% milk", "3,0 % milk", "0% milk", "0% fat yogurt", "10.0% milk powder", "soy, milk fat-free", "soy, trans fat free", "Soy, Nuts: No\nMilk, Wheat"].map((x) => "Ingredients: salt.\nContains: " + x)).map((x) => x.lab.allergens.flatMap((s) => s.items.map((i) => i.text)).join("+"));
ok(ownName.join() === "Lactose-free milk,soy+lactose-free milk,Non-hydrolysed lecithin,milk,Milk+soy,wheat+milk powder,milk,wheat+lactose-free milk,2.0% milk,0 % milk,0% milk,yogurt,10.0% milk powder,soy+milk,soy,Soy+Nuts: No+Milk+Wheat", "a food whose own name says free or non keeps its name in a Contains line, and gluten free is no food: " + ownName.join(", "));
// a sample of the known names in each way a label prints a name: it is counted, as itself or as an unknown item, never gone
const ways = ["Ingredients: N, salt", "INGREDIENTS: SALT, N", "Ingredients: N 12%, salt", "Ingredients: 12% N, salt", "Ingredients: N (E250), salt", "Ingredients: N (preservative: E250), salt", "Ingredients: N E330, salt", "Ingredients: E250 N, salt", "Ingredients: mix [N, sugar], salt", "Ingredients: N (gelling agent) (sugar, salt), salt", "Ingredients: thickener: N, salt", "Ingredients: salt and N", "Ingredients: salt / N", "Ingredients:\nsalt\nN\nsugar",
  "Ingredients: salt. Contains: N", "Ingredients: salt. Allergens: N", "Ingredients: salt. May contain traces of N", "Ingredients: salt.\nMade in a facility that also processes N.", "Ingredients: salt, contains less than 2% of N", "Ingredients: salt. For coating: N"];
const sampled = seed.pages.filter((p, i) => i % 11 === 0 && !["class", "process"].includes(p.kind) && !/[,;:()]/.test(p.name) && NL.makeContext(seed).concept(p.name) === p.id);
const gone = ways.flatMap((way) => sampled.filter((p) => { const l = readL(way.replace(/\bN\b/, p.name)), on = l.ok ? NL.labelPages(l, "ZzWay", "Label") : []; return l.ok && !on.some((x) => x.facts.some((f) => f[1] === p.id) || (x.id !== "ZzWay" && !x.facts.length)); }).map((p) => way.replace(/\bN\b/, p.name)));
ok(sampled.length > 100 && !gone.length, `${sampled.length} known names, each printed in ${ways.length} ways, are never dropped from a label: ` + (gone.slice(0, 5).join("; ") || "none gone"));
// "0%" and "zero" say there is none only of what a label counts that way (fat, sugar, egg, dairy). "0% yoghurts" speaks of the fat in them, and "99% milk free" is not milk free
const fatIn = labelRun(["0% kefir", "0% lassi", "zero paneer", "zero milk", "0% buttermilk", "zero fat greek yoghurt", "99% milk free", "99.5% dairy free", "0% yoghurts", "0% cheeses", "0% mozzarella", "zero cheddar", "0% khoya", "0% xyzol", "99% free from milk", "99% (milk free)", "99 per cent milk free", "almost milk free", "99% free from fat, milk"].map((x) => "Ingredients: potato, salt. Contains: soy, " + x)), reallyNone = labelRun(["0% dairy", "99% fat free", "100% dairy free", "0% sugar", "zero gluten", "0% nuts", "100.0% milk free", "zero egg\nmilk free", "0% trans fat", "0% palm oil", "zero added sugar", "99% trans fat free", "97% free from fat"].map((x) => "Ingredients: potato, salt. Contains: soy, " + x));
ok(labelRun(["Ingredients: potato, salt. Contains: wheat, 0% soy milk"])[0].of("Vegan") !== "not_suitable" && fatIn.every((r) => r.of("Vegan") !== "suitable") && reallyNone.every((r) => r.of("Vegan") === "suitable"), "0%, zero and 99% never clear a label for a vegan unless they say there is none, and 0% dairy, 0% sugar or 99% fat free still do: " + fatIn.concat(reallyNone).map((r) => r.t.slice(41) + " " + r.of("Vegan")).join("; "));
// a food is none only when it is the whole name: "0% peanut butter" is a food, and "0% fat-free milk" is milk
const wholeRead = labelRun(["0% soya yoghurt", "zero soya cream", "0% peanut butter", "0% nut butter", "zero egg noodles", "0% fish sauce", "0% fat-free milk", "0% fat free yogurt", "zero sugar-free milk", "0% lactose free milk", "0% fat milk", "0% soya\nyoghurt", "0% soya\u00a0milk", "0% peanut-\nbutter", "zero egg\nnoodles", "0% soya\nStore in a dry place", "0% soya", "zero egg", "0% fish or egg", "zero nuts, salt", "0% honey", "zero pork"].map((x) => "Ingredients: rice, salt. Contains: wheat, " + x)).map((r) => [r.t.slice(42), r.named !== "Label" ? "kept as " + r.named.slice(8) : { suitable: "none", not_suitable: "kept" }[r.of("Vegan")]]);
ok(wholeRead.every(([x, got], i) => i >= 15 ? got === "none" : i > 10 ? /soya|peanut|egg/.test(got) : /^kept/.test(got) && (!/ as /.test(got) || got.endsWith(x.split(" ").pop()))), "after 0% or zero a food is absent only when it is the whole name: " + wholeRead.map((x) => x.join(" ").replace(/\s+/g, " ")).join("; "));
const slow = [["blanks", "Ingredients: salt" + "\n".repeat(60000) + "x"], ["spaces", "Ingredients: salt.\nContains milk" + " ".repeat(60000) + "x"], ["statements", "Ingredients: salt.\n" + "Contains: milk. ".repeat(5000)], ["lines", "Ingredients: salt.\n" + "Made in a facility that uses milk.\n".repeat(3000)], ["one word", "Ingredients: salt.\n" + "牛".repeat(60000)]].map(([n, t]) => { const a = Date.now(); readL(t); return [n, Date.now() - a]; });
ok(slow.every((x) => x[1] < 3000), "a very long label is read in time: " + slow.map((x) => x.join(" ") + " ms").join(", "));
const places = ["X (E250), salt", "X (E9999), salt", "X (E162, E9999), salt", "X [E162] (salt)", "X (emulsifier) (potato, salt)", "X (60%) (salt), potato", "X as emulsifier (salt)", "X", "potato (X), salt", "potato [salt (X)]", "potato & X (salt)", "potato, X and salt", "Colour (X), salt", "Colour: X, salt", "Colour (E162, X), salt", "Colour E162 (X)", "potato, salt; X", "potato, salt\nX", "potato, salt.\nX", "potato, salt.\nX, sugar.", "potato, salt. Contains: X", "potato, salt.\nContains: potato (X)", "potato, salt.\nContains potato, X.", "potato, salt.\nContains: potato\nX",
  "potato, salt. Allergens: X", "potato, salt\nAllergens\nX", "potato, salt. Allergen information: contains X", "potato, salt. ALLERGY ADVICE: CONTAINS X", "potato, salt. Allergy information - X", "potato, salt.\nContains allergens: X", "potato, salt.\nMay contain X.", "potato, salt. May contain traces of potato and X", "potato, salt.\nTraces of X.", "potato, salt.\nMade in a facility that also processes X.", "potato, salt\nMade in a facility that also processes X", "potato, salt. Produced on equipment shared with X.", "potato, salt.\nPacked in a factory where X is handled.", "potato, salt.\nManufactured in a unit that processes X.",
  "potato, salt.\nIngredients for the filling: X", "potato, salt.\nFilling: X, sugar", "potato, salt.\nBest before 6 months.\nContains: X", "potato, salt.\nNutrition facts\nEnergy 200 kcal\nContains X.", "potato, salt.\nNutrition facts\nEnergy 200 kcal\nIngredients: X"];
const planted = ["gelatin", "zzmystery"].flatMap((x) => places.map((p) => [x, "Ingredients: " + p.replace("X", x)])).concat(["gelatin", "zzmystery"].flatMap((x) => [[x, "Contains " + x + ".\nIngredients: potato, salt"], [x, "Made in a factory that uses " + x + ".\nIngredients: potato, salt"]]));
const plantedRead = labelRun(planted.map((x) => x[1])), dropped = planted.filter((x, i) => plantedRead[i].of("Vegan") === "suitable" || (plantedRead[i].lab.ok && !plantedRead[i].named.toLowerCase().includes(x[0]) && !plantedRead[i].lab.items.concat(plantedRead[i].lab.allergens.flatMap((a) => a.items)).some(function has(n) { return n.text.toLowerCase().includes(x[0]) || (n.children || []).some(has); })));
ok(!dropped.length, "gelatin or an unknown name in any of " + (places.length + 2) + " places on a label is never a vegan Yes, and is named: " + (dropped.map((x) => JSON.stringify(x[1])).join(" ") || "none lost"));
const sugars = clone(), ach = NL.apply(NL.parseStatement("I do not eat sugars", NL.makeContext(sugars)), sugars);
ok(!sugars.lenses.some((L) => L.id === "Mine") && ach.changes.length === 0 && ach.ambiguous.length === 1, "\"I do not eat sugars\", where sugars has two meanings, makes no diet with no rules; it is reported as two meanings");

// 9) Senses: a word points to one meaning, or the answer asks which one
const sctx = NL.makeContext(seed);
const sensesOf = (c, w) => (typeof c.senses === "function" ? c.senses(w) : []);
ok(sctx.concept("sugars") === null && sensesOf(sctx, "sugars").sort().join() === "Sugar,SugarSweetener", "\"sugars\" fits Sugar and Sugar (added sugar) equally, so it is not resolved by page order");
ok(sctx.concept("aloo") === "Potato" && sensesOf(sctx, "aloo").join() === "Potato", "\"aloo\" has one sense: Potato");
st = clone();
const sq = write(st, ["Pumpkin is a type of vegetable.", "Pumpkin is also called squash.", "Orange squash is a type of drink."]);
pageOf(st, "OrangeSquash").alt.push("squash"); // a saved copy can hold such a pair; Write refuses it since benchmarks#25
const th = NL.resolveThing("squash", st);
ok(Array.isArray(th.ambiguous) && th.ambiguous.sort().join() === "OrangeSquash,Pumpkin", "\"squash\" after two pages claim it: the question asks which one, never picks");
const before2 = st.pages.length, wr = NL.apply(NL.parseStatement("Squash contains sugar.", NL.makeContext(st)), st);
ok(st.pages.length === before2 && wr.changes.length === 0 && (wr.ambiguous || []).length === 1, "a statement about \"squash\" is not applied to either page; it is reported as two meanings");
st = clone();
st.pages.find((p) => p.id === "Potato").senses = [{ word: "spud", lang: "en", ref: "n07710616", src: "proposal" }];
const spud = NL.makeContext(st);
ok(spud.concept("spud") === "Potato" && (spud.sense ? spud.sense("spud") : {}).ref === "n07710616", "a sense carries its WordNet 3.0 id, in the form the WSD repos use");
const agree = Core.sensesVerdict ? Core.sensesVerdict(base.V, ["Sugar", "SugarSweetener"], lens(seed, "Jain")) : {};
ok(agree.verdict === "suitable" && agree.by.length === 2, "when every sense gets the same verdict, the answer can give it and say both were checked");
const lsq = NL.readLabel("Ingredients: sugars, salt", sctx);
ok(lsq.ok && lsq.items[0].id === null && (lsq.items[0].senses || []).length === 2, "a label word with two senses is kept unresolved, with both senses listed");

// 10) Provenance on every fact, seed format 2.5, and the old format still loads
ok(/^2\.7/.test(seed.version) && seed.sources && seed.sources[seed.defaultSource], "the seed is version 2.7 and names its sources");
const pv = Core.provOf ? Core.provOf(seed, "Potato", ["typeOf", "Tuber"]) : {};
ok(pv.kind === "written" && pv.date === "2026-11-29" && /Sustainable Shopping/.test(pv.by) && pv.links.length === 2, "a seed fact says who wrote it, when, and the links on its concept");
const old = clone(); delete old.sources; delete old.defaultSource; old.version = "2.3 (29 November 2026)";
old.pages.forEach((p) => { p.facts = p.facts.map((f) => f.slice(0, 2)); });
old.pages.push({ id: "MyTea", name: "My tea", kind: "page", alt: [], text: "", src: [], facts: [["contains", "Potato"]], factSrc: { "contains Potato": "Written in the studio, 2026-12-01" } });
const up = Core.upgrade ? Core.upgrade(old) : old;
ok(up.sources && up.pages.find((p) => p.id === "MyTea").facts[0][2] && Core.provOf(up, "MyTea", up.pages.find((p) => p.id === "MyTea").facts[0]).kind === "written", "a 2.3 seed or saved state upgrades: its studio facts keep who wrote them");
const upr = run(up), upc = Core.compare(up, upr.V, seed.hermit);
ok(upc.misses.length === 0 && upc.checked === 916, "the upgraded 2.3 seed still gives 916 of 916 HermiT verdicts");
st = clone();
const bo = NL.apply(NL.parseStatement("Chicory root grows underground.", NL.makeContext(st)), st, { kind: "written", by: "you, in the studio", date: "2026-12-08" });
const bid = bo.changes[0][0], bf = st.pages.find((p) => p.id === bid).facts.find((f) => f[0] === "grows");
const bp = Core.provOf(st, bid, bf);
ok(bp.by === "you, in the studio" && bp.date === "2026-12-08", "a fact written in the studio carries who wrote it and when");
// "Zz latte is a beverage that contains milk" says of Zz latte what its two sentences would, not only which others count as one
const told = [["beverage", "contains milk", "Vegan", "not_suitable"], ["vegetable", "grows underground", "Jain", "not_suitable"], ["candy", "is made from gelatin", "Vegetarian"], ["beverage", "contains water", "Vegan"], ["type of meat", "contains salt", "Vegan", "not_suitable"], ["meat", "contains salt", "Vegetarian", "caution"], ["fish", "contains salt", "Vegetarian", "caution"], ["vegetable", "grows in the soil", "Jain", "not_suitable"], ["beverage", "is obtained by slaughter", "Vegetarian"]];
const toldBy = (texts) => {
  const s = clone();
  told.forEach(([kind, says], i) => texts(`Zz thing ${"abcdefghijklmnop"[i]}x`, kind, says).forEach((t) => NL.apply(NL.parseStatement(t, NL.makeContext(s)), s, { kind: "written", by: "check", date: "2026-12-24" })));
  const V = run(s).V, c = NL.makeContext(s);
  return told.map((x, i) => V.of(c.concept(`Zz thing ${"abcdefghijklmnop"[i]}x`), lens(s, x[2])).verdict);
};
const inOne = toldBy((n, kind, says) => [`${n} is a ${kind} that ${says}`]), inTwo = toldBy((n, kind, says) => [`${n} is a ${kind}`, `${n} ${says}`]);
ok(told.every((x, i) => inOne[i] === inTwo[i] && (!x[3] || inOne[i] === x[3])), "a definition says of the thing itself what two sentences would: " + told.map((x, i) => `a ${x[0]} that ${x[1]}, ${x[2]} ${inOne[i]}${inOne[i] === inTwo[i] ? "" : " NOT " + inTwo[i]}`).join("; "));
// a kind the ontology does not know settles nothing, so what is written to be in the food never makes the Yes
const newKind = clone(); ["Zz ka is a minced meat that contains salt", "Zz kb is a fish paste that contains sugar", "Zz kc is a cut of meat that contains salt", "Zz kd is a breakfast", "Zz kd contains rice and salt"].forEach((t) => NL.apply(NL.parseStatement(t, NL.makeContext(newKind)), newKind, { kind: "written", by: "check", date: "2026-12-24" }));
const newV = run(newKind).V, newAre = ["Zz ka", "Zz kb", "Zz kc", "Zz kd"].map((n) => newV.of(NL.makeContext(newKind).concept(n), lens(newKind, "Vegetarian")).verdict).join();
ok(newAre === "caution,caution,caution,caution", "a minced meat, a fish paste, a cut of meat and a breakfast are check first for a vegetarian while nothing is written about those groups (benchmarks#49): " + newAre);
// a definition holds one difference: a sentence with more is refused, not saved without the rest or as one food called "milk and almonds"
const single = ["vegetable that grows underground and contains milk", "vegetable that grows above ground, not underground", "vegetable that grows underwater", "beverage that contains milk and almonds", "sweet that contains milk but no egg", "beverage that contains milk which is made from soy", "beverage that is made from milk or soy", "snack and a sweet that contains milk"].map((t) => [t, NL.parseStatement("Zz thing is a " + t, NL.makeContext(seed))]);
const joined = NL.parseStatement("Zz thing is a sweet that contains mono and diglycerides", NL.makeContext(seed));
ok(single.every((x) => !x[1].ok && /one thing/.test(x[1].hint)) && joined.ok && NL.makeContext(seed).concept(joined.value) === "MonoDiglycerides", "a definition with two differences is refused with the way to write it, and a known name with and in it is one thing: " + single.map((x) => x[0] + (x[1].ok ? " SAVED as " + x[1].genus + ", " + x[1].value : "")).join("; "));
const dch = NL.apply(NL.parseStatement("A rootling is a vegetable that grows underground.", NL.makeContext(st)), st, { kind: "written", by: "you, in the studio", date: "2026-12-08" });
const dpg = st.pages.find((p) => p.id === dch.changes[0][0]), dp = dpg && dpg.def ? Core.provOf(st, dpg.id, dpg.def) : {};
ok(dp.by === "you, in the studio" && dp.date === "2026-12-08", "a definition written in the studio carries who wrote it and when");
const sd = Core.provOf(seed, "Anantkay", seed.pages.find((p) => p.id === "Anantkay").def);
ok(/Sustainable Shopping/.test(sd.by), "a seed definition names the seed as its source");
const n3p = Core.toN3(seed, { prov: true });
ok(/prov:wasDerivedFrom/.test(n3p) && /prov:generatedAtTime/.test(n3p), "the N3 download carries provenance (PROV-O)");
const pr = Core.parse(reasonStream(n3p, { proof: false }).closureN3), prc = Core.compare(seed, Core.verdicts(seed, pr), seed.hermit);
ok(prc.misses.length === 0 && prc.checked === 916, "the N3 download with provenance still runs in eyeling to the same 916 verdicts");

// 11) Proposed imports: each quotes its source, none is used until accepted, none moves a published verdict
const Imp = await import("./imports.mjs");
const impFile = Imp.load();
ok(Imp.problems(seed, impFile).length === 0, "every import proposal names its source line and points at concepts that exist: " + Imp.problems(seed, impFile).slice(0, 3).join("; "));
// what went in from a proposal, by any of its marks: the register, a page, a fact, or an id only a proposal could have added
const cameIn = [...new Set(Object.keys(seed.accepted || {}).concat(seed.pages.flatMap((p) => [p.proposal, ...p.facts.map((f) => f[3])]).filter(Boolean),
  impFile.proposals.filter((q) => q.change === "new concept" && seed.pages.some((p) => p.id === q.page.id)).map((q) => q.id)))];
const notAccepted = cameIn.filter((k) => !(seed.accepted || {})[k] || !impFile.proposals.some((q) => q.id === k)).concat(Imp.stale(seed, impFile));
ok(notAccepted.length === 0, "no proposal is in the seed until Aaron accepts it, with who and when: " + (notAccepted.join(", ") || cameIn.length + " in"));
const impRes = Imp.review(seed, impFile);
ok(impRes.misses.length === 0, `adding all ${impFile.proposals.length} proposals at once moves none of HermiT's published verdicts`);
// tsa#66, #77, #78: what the drafted proposals would answer, before anyone accepts them
const drafted = [["Celeriac", "AllergenCelery"], ["CeleryStalk", "AllergenCelery"], ["Whey", "AllergenMilk"]].map(([x, l]) => x + " " + l + " " + impRes.r.V.of(x, lens(impRes.st, l)).verdict);
ok(drafted.every((x) => x.endsWith(" not_suitable")), "with the drafts in, celeriac and celery stalk are No for celery free, and whey is No for milk free: " + drafted.join("; "));
const milks = [["SoyMilk", "Soybeans"], ["AlmondMilk", "Nuts"], ["CashewMilk", "Nuts"], ["AlmondButter", "Nuts"], ["CashewButter", "Nuts"], ["OatMilk"], ["RiceMilk"], ["CoconutCream"]].map(([x, a]) => [x, impRes.r.V.of(x, lens(impRes.st, "Vegan")).verdict, impRes.r.V.of(x, lens(impRes.st, "AllergenMilk")).verdict, a ? impRes.r.V.of(x, lens(impRes.st, "Allergen" + a)).verdict : "not_suitable"]);
ok(milks.every((x) => x[1] === "suitable" && x[2] === "caution" && x[3] === "not_suitable"), "with the drafts in, a plant milk or nut butter is Yes for a vegan, never No for milk free, and No for the allergy to the plant it is made from: " + milks.map((x) => x.join(" ")).join("; "));
const labelNames32 = ("BHA, BHT, chicken broth, chocolate, cocoa processed with alkali, dextrose, disodium guanylate, disodium inosinate, flavor, folic acid, fractionated palm kernel oil, high fructose corn syrup, hydrolyzed soy protein, maltodextrin, modified food starch, monocalcium phosphate, " +
  "natural flavor, niacin, nonfat dry milk, palm kernel oil, polysorbate 60, potassium chloride, reduced iron, soy protein isolate, soybean oil, thiamin mononitrate, turmeric, vitamin A palmitate, water, wheat starch, whey, whole grain oats").split(", ");
const noEntry = labelNames32.filter((x) => !NL.makeContext(impRes.st).senses(x).length);
ok(noEntry.length === 0, `with the drafts in, all ${labelNames32.length} common label names are known: ` + noEntry.join(", "));
// tsa#73, #74, #75: accepted proposals go in batch by batch, each fact and name with the source that states it, and who said yes
const yes = { status: "accepted", accepted: { by: "A. Tester", on: "2026-12-23" } };
const herb = { id: "zz1", ...yes, change: "new concept", page: { id: "ZzHerb", name: "Zz herb", kind: "ingredient", alt: ["zz leaf"], altSrc: { "zz leaf": "off" }, facts: [["typeOf", "Vegetable", "off"], ["obtainedBy", "PlantHarvest", "tdb20261223"]] },
  why: "", sources: [{ source: "eu1169", line: "zz herb" }, { source: "off", line: "en:zz-herb \"zz leaf\" < en:vegetable" }], off: null, neededBy: [], needs: [] };
const zzFact = { id: "zz2", ...yes, change: "new fact", to: "Carrot", fact: ["typeOf", "ZzHerb", "eu1169"], why: "", sources: [{ source: "eu1169", line: "x" }], off: null, neededBy: [], needs: ["ZzHerb"] };
const zzName = { id: "zz3", ...yes, change: "new name", to: "ZzHerb", alt: ["zz stalk"], altSrc: { "zz stalk": "eu1169" }, why: "", sources: [{ source: "eu1169", line: "x" }], off: null, neededBy: [], needs: [] };
const batch = (st, ...ps) => Imp.applyAccepted ? Imp.applyAccepted(st, { sources: impFile.sources, proposals: ps }) : { errors: ["no applyAccepted"], added: [] };
const without = (p, change) => { const q = JSON.parse(JSON.stringify(p)); change(q); return q; };
st = clone();
const b1 = batch(st, herb, zzFact), b2 = batch(st, herb, zzFact, zzName), b3 = batch(st, herb, zzFact, zzName);
const zz = st.pages.filter((p) => p.id === "ZzHerb"), zzCarrot = pageOf(st, "Carrot").facts.filter((f) => f[1] === "ZzHerb");
ok(b1.added.join() === "zz1,zz2" && b2.added.join() === "zz3" && b3.added.length === 0 && zz.length === 1 && zzCarrot.length === 1 && b1.errors.concat(b2.errors, b3.errors).length === 0,
  "tsa#73: a second batch adds only its own proposals, and nothing goes in twice: " + JSON.stringify([b1, b2, b3]));
ok(Imp.problems(st, { sources: impFile.sources, proposals: [herb, zzFact, zzName] }).length === 0 && Imp.problems(st, { sources: impFile.sources, proposals: [{ ...herb, id: "zz9" }] }).length === 1,
  "tsa#73: a proposal already in is not a problem; another proposal with the same id still is");
ok(zz[0] && zz[0].facts.map((f) => f[2]).join() === "off,tdb20261223" && zz[0].altSrc["zz leaf"] === "off" && zz[0].altSrc["zz stalk"] === "eu1169" && zzCarrot[0][2] === "eu1169" && zz[0].facts.concat(zzCarrot).every((f) => st.sources[f[2]]),
  "tsa#74: each fact and each other name goes in with the source that states it, not the proposal's first source");
const refuse = (change) => { const x = clone(), q = without(herb, change), r = batch(x, q); return r.added.length === 0 && !x.pages.some((p) => p.id === "ZzHerb") ? r.errors.join("; ") : "not refused"; };
const noSrc = refuse((q) => { q.page.facts[1].pop(); }), badSrc = refuse((q) => { q.page.facts[0][2] = "ins2026"; }), noAlt = refuse((q) => { delete q.page.altSrc; });
ok(/^zz1: .*obtained by PlantHarvest/.test(noSrc) && /^zz1: .*Vegetable/.test(badSrc) && /^zz1: .*zz leaf/.test(noAlt), "tsa#74: a fact or a name with no source, or with a source the proposal does not quote, is refused by name: " + [noSrc, badSrc, noAlt].join(" | "));
const noWho = refuse((q) => { q.accepted.by = " "; }), noDay = refuse((q) => { delete q.accepted.on; }), bare = refuse((q) => { delete q.accepted; });
ok([noWho, noDay, bare].every((m) => /^zz1: .*who/.test(m)), "tsa#75: an accepted proposal with no name or no date is refused, and named: " + noWho);
const zzProv = zz[0] ? Core.provOf(st, "ZzHerb", zz[0].facts[0]) : {}, crProv = zzCarrot[0] ? Core.provOf(st, "Carrot", zzCarrot[0]) : {};
ok([zzProv, crProv].every((v) => v.accepted && v.accepted.by === "A. Tester" && v.accepted.on === "2026-12-23") && !Core.provOf(seed, "Potato", pageOf(seed, "Potato").facts[0]).accepted,
  "tsa#75: a fact from a proposal says who accepted it and when, a published fact does not");
const changed = batch(st, without(zzFact, (q) => { q.fact[2] = "off"; })), takenBack = batch(st, { ...herb, status: "rejected" }), renamed = batch(st, without(zzName, (q) => { q.alt = ["zz root"]; }));
ok([[changed, "zz2"], [takenBack, "zz1"], [renamed, "zz3"]].every(([b, id]) => b.added.length === 0 && b.errors.length === 1 && b.errors[0].startsWith(id + ": ")),
  "tsa#75: a proposal edited or rejected after it went in is named, not passed over: " + JSON.stringify([changed, takenBack, renamed].map((b) => b.errors)));
// the page's own loader: a visitor with a saved copy gets what was accepted since, once, whichever version they saved
const html = readFileSync(new URL("./index.html", import.meta.url), "utf8"), copy = (x) => JSON.parse(JSON.stringify(x));
// a definition also collects others, so its page still answers for the group ("milk candy" with an egg candy in it)
const groupPage = new Function(html.slice(html.indexOf("function isGroup("), html.indexOf("function answer(q)")) + "return isGroup")();
const groupRes = (facts, def) => ({ byId: { Zz: { kind: "page", facts, def }, Yy: { kind: "product", facts: [] } }, rev: { Zz: ["Yy"] } });
ok(groupPage(groupRes([["contains", "Milk"]], { genus: "Candy", prop: "contains", value: "Milk" }), "Zz") && !groupPage(groupRes([["contains", "Milk"]]), "Zz"), "a definition with others under it is answered as a group, a food with contents of its own is not");
const visit = (saved, into) => new Function("SEED", "OntoCore", "KEY", "clone", "localStorage", html.slice(html.indexOf("function load() {"), html.indexOf("function save() {")) + "return load();")(into || st, Core, "k", copy, { getItem: () => JSON.stringify(saved) });
// a definition saved in a browser before a definition said it of the thing itself: opened again, it does
const oldDef = copy(seed); oldDef.pages.push({ id: "ZzOldDef", name: "Zz old def", kind: "page", alt: [], text: "", src: [], facts: [["typeOf", "Beverage"]], def: { genus: "Beverage", prop: "contains", value: "Milk" } });
const removed = visit(oldDef, seed); pageOf(removed, "ZzOldDef").facts = [["typeOf", "Beverage"]];
ok(pageOf(visit(removed, seed), "ZzOldDef").facts.length === 1, "a fact the visitor took off that definition does not come back when the page is opened again: " + JSON.stringify(pageOf(visit(removed, seed), "ZzOldDef").facts));
const reopened = visit(visit(oldDef, seed), seed), oldFacts = (id) => JSON.stringify(pageOf(reopened, id).facts);
ok(oldFacts("ZzOldDef") === '[["typeOf","Beverage"],["contains","Milk"]]' && oldFacts("Anantkay") === JSON.stringify(pageOf(seed, "Anantkay").facts), "a definition saved earlier says of the thing itself what it says of others, once, and the published one stays: " + oldFacts("ZzOldDef"));
const herbFact = (f) => f[0] === "typeOf" && f[1] === "ZzHerb";
const visits = [seed.version, "2.6 (23 December 2026)", "2.5 (11 December 2026)", "2.4 (8 December 2026)", "2.3"].map((version) => {
  const saved = clone(); saved.version = version; pageOf(saved, "Carrot").facts.push(["grows", "MyFact", "ss23"]);
  const one = visit(saved), got = pageOf(one, "Carrot").facts.filter(herbFact).length === 1 && !!pageOf(one, "ZzHerb") && !!(one.accepted || {}).zz1 && pageOf(one, "Carrot").facts.some((f) => f[1] === "MyFact");
  pageOf(one, "Carrot").facts = pageOf(one, "Carrot").facts.filter((f) => !herbFact(f));
  return version + ": " + (got && !pageOf(visit(one), "Carrot").facts.some(herbFact));
});
ok(visits.every((v) => / true$/.test(v)), "tsa#75: a visitor's saved copy, from this version, 2.6, 2.5, 2.4 or 2.3, gets newly accepted facts on the first visit, keeps their own, and what they then remove stays removed: " + visits.join("; "));
// the ingredient list of 23 Dec 2026: every row is accounted for, nothing is guessed, and a second run changes nothing
const List = await import("./ingredient-list.mjs"), listFile = List.load(), again = List.apply(seed, listFile, impFile.proposals);
const waiting = again.log.filter((x) => x.how === "waits");
ok(listFile.rows.length + listFile.skipped.length === 663 && again.log.length === listFile.rows.length && again.errors.length === 0 && listFile.skipped.every((x) => x.why),
  `all 663 rows of the ingredient list are accounted for: ${again.log.length - waiting.length} in, ${waiting.length} waiting for an open proposal, ${listFile.skipped.length} left out with a reason`);
ok(JSON.stringify({ ...again.st, version: seed.version }) === JSON.stringify(seed), "adding the ingredient list again changes nothing");
const listed = again.log.filter((x) => x.id).map((x) => pageOf(seed, x.id));
ok(listed.every((p) => p && p.text && p.facts.some((f) => f[0] === "typeOf") && p.facts.every((f) => !f[2] || seed.sources[f[2]])), "every one of them says what it is, what it is a type of, and where each fact comes from");
// every row says how it is obtained, itself or through its group, or says in words that this is not stated
const waysOf = (id, seen = new Set()) => { if (seen.has(id)) return false; seen.add(id); const p = pageOf(seed, id); return !!p && p.facts.some((f) => f[0] === "obtainedBy" || (f[0] === "typeOf" && waysOf(f[1], seen))); };
const noWay = again.log.filter((x) => x.id && !waysOf(x.id) && !x.r.open).map((x) => x.id);
ok(noWay.length === 0, "every one of them says how it is obtained, or that this is not stated: " + noWay.slice(0, 8).join(", "));
const both = new Set(listFile.rows.flatMap((r) => r.also || [])), listCtx = NL.makeContext(seed);
const listNames = seed.pages.flatMap((p) => [...(p.from === "ss20261223" ? [p.name] : []), ...p.alt.filter((a) => (p.altSrc || {})[a] === "ss20261223")]);
const twoSenses = listNames.filter((n) => !both.has(n) && listCtx.senses(n).length !== 1);
ok(listNames.length > 500 && twoSenses.length === 0, `none of the ${listNames.length} names from the list gives a word a second meaning, except ${[...both].join(", ")}: ` + twoSenses.slice(0, 5).join(", "));
ok(["chickpea", "green pea", "pigeon pea", "curry leaf"].map((w) => listCtx.senses(w).length).join() === "1,1,1,1", "the singular of an entry named in the plural is known: chickpea, green pea, pigeon pea, curry leaf");
const fixed = (listFile.names || []).filter((n) => pageOf(seed, n.from).alt.includes(n.name) || (n.to && !pageOf(seed, n.to).alt.includes(n.name)));
ok(listFile.names.length > 0 && fixed.length === 0, "names that sat on the wrong entry are off it, and on the right one: " + fixed.map((n) => n.name).join(", "));
const synth = seed.pages.filter((p) => p.facts.some((f) => f[1] === "ChemicalSynthesis")).filter((p) => ["Vegetarian", "Vegan", "Jain"].some((id) => base.V.of(p.id, lens(seed, id)).verdict === "suitable"));
ok(synth.length === 0, "nothing made by chemical synthesis is Yes for a vegetarian, a Jain or a vegan, as no lens rules on it: " + synth.map((p) => p.id).join(", "));
// the page's loader on the real seeds of 2.3 to 2.6 (fixtures/), saved with a visitor's own page and fact, and on a 2.3
// copy that the 2.5 page marked 2.5 without adding its import: each ends as a fresh visit plus what the visitor wrote
const oldSeed = (v) => JSON.parse(gunzipSync(readFileSync(new URL(`./fixtures/seed-${v}.json.gz`, import.meta.url))));
const set = (p) => [...p.facts.map((f) => f.slice(0, 2).join(" ")), ...p.alt.map((a) => "= " + a), p.text].sort().join("|");
const apart = ["2.3", "2.4", "2.5", "2.6", "2.3 marked 2.5"].map((v) => {
  const saved = oldSeed(v.slice(0, 3)); if (v.length > 3) { Core.upgrade(saved); saved.version = "2.5 (11 December 2026)"; }
  saved.pages.push({ id: "MyTea", name: "My tea", kind: "page", alt: [], text: "", facts: [["typeOf", "Tea", "ss23"]] }); pageOf(saved, "Carrot").facts.push(["grows", "MyTea", "ss23"]);
  const now = visit(saved, seed), twice = visit(now, seed), ids = new Set(now.pages.map((p) => p.id));
  const mineKept = ids.has("MyTea") && pageOf(now, "Carrot").facts.some((f) => f[1] === "MyTea");
  pageOf(now, "Carrot").facts = pageOf(now, "Carrot").facts.filter((f) => f[1] !== "MyTea");
  const differ = seed.pages.filter((p) => !ids.has(p.id) || set(pageOf(now, p.id)) !== set(p)).map((p) => p.id);
  const lost = now.pages.flatMap((p) => p.facts).filter((f) => !ids.has(f[1])).length;
  return [v, mineKept && now.pages.length === seed.pages.length + 1 && !differ.length && !lost && now.version === seed.version && JSON.stringify(visit(twice, seed)) === JSON.stringify(twice), differ];
});
ok(apart.every((x) => x[1]), "a copy saved on 2.3, 2.4, 2.5 or 2.6 becomes the current ontology plus what the visitor wrote, and a second visit changes nothing: " + apart.map((x) => `${x[0]} ${x[1]}${x[2].length ? " (" + x[2].length + " differ: " + x[2].slice(0, 5).join(", ") + ")" : ""}`).join("; "));
const named = NL.labelPages(NL.readLabel("Ingredients: Sugar, Modified starch (corn starch), Humectant (honey), Salt", listCtx), "LabelZ", "label")[0].facts.map((f) => f[1]);
ok(named.includes("CornStarch") && !named.includes("ModifiedStarch") && !named.includes("HumectantUnstated"), "a function name followed by its ingredient in brackets counts as that ingredient, not as one of unstated source: " + named.join(", "));
const lyso = impRes.rows.find((x) => x.p.change === "new concept" && x.p.page.id === "Lysozyme");
ok(lyso && lyso.v.every((v) => v === "not_suitable"), "lysozyme (E1105, from hens' egg whites in the EU specification) would be No for FSSAI veg, Jain, strict Jain and vegan");

// 12) Lenses: EU allergens, lenses together, your own lens, and what would settle a check first
const eu = seed.lenses.filter((L) => L.group === "EU allergens");
ok(eu.length === 14 && eu.every((L) => L.published === false && (L.sources || []).some((u) => /32011R1169|02011R1169/.test(u))), "14 EU allergen lenses, each from Regulation 1169/2011 Annex II, none counted as published: " + eu.length);
const allergen = (short) => seed.lenses.find((L) => L.short === short);
const nut = allergen("Nut free"), peanutFree = allergen("Peanut free"), milkFree = allergen("Milk free"), glutenFree = allergen("Gluten free");
ok(nut && base.V.of("Almond", nut).verdict === "not_suitable" && base.V.of("Peanut", nut).verdict === "caution", "nut free follows Annex II item 8: almond is No, peanut (item 5, a separate allergen) is not No, and is check first as no rule applies (tsa#65)");
ok(peanutFree && base.V.of("GroundnutOilIng", peanutFree).verdict === "not_suitable", "peanut free reaches groundnut oil, a product of peanut");
ok(glutenFree && base.V.of("Oats", glutenFree).verdict === "not_suitable" && base.V.of("Maida", glutenFree).verdict === "not_suitable", "gluten free follows Annex II item 1: oats and maida are No");
// A type of product with nothing on record about what is in it is never Yes (benchmarks#36)
const noContents = (p) => (base.F.under[p.id] || []).includes("Product") && p.id !== "Product" && !p.facts.some((f) => f[0] === "contains");
const emptyTypes = seed.pages.filter((p) => noContents(p)), saysYes = emptyTypes.flatMap((p) => seed.lenses.filter((L) => base.V.of(p.id, L).verdict === "suitable").map((L) => p.id + "/" + L.id));
ok(["Marshmallow", "ChewingGum", "Bread"].every((x) => emptyTypes.some((p) => p.id === x)) && saysYes.length === 0, `none of the ${emptyTypes.length} types of product with no contents on record says Yes under any lens: ` + saysYes.slice(0, 6).join(", "));
const veganLens = lens(seed, "Vegan"), marsh = base.V.of("Marshmallow", veganLens);
ok(marsh.verdict === "caution" && marsh.unknownContents && Core.settle(seed, marsh, "Marshmallow", veganLens).some((s) => /What is in Marshmallow is not on record\. Read the label/.test(s)), "marshmallow is check first for a vegan, and it says that what is in it is not on record");
ok(seed.pages.every((p) => noContents(p) || seed.lenses.every((L) => !base.V.of(p.id, L).unknownContents)), "nothing with contents on record, and nothing that is not a type of product, gets that reason");
const wroteIn = clone();
["Marshmallow contains gelatin.", "Zz bar is a type of product.", "Zz salt bar is a type of product.", "Zz salt bar contains salt.", "Zz gum is a type of product.", "Zz gum is made from gelatin."].forEach((x) => NL.apply(NL.parseStatement(x, NL.makeContext(wroteIn)), wroteIn, { kind: "written", by: "check", date: "2026-12-23" }));
const wi = run(wroteIn), veganNow = ["Marshmallow", "ZzBar", "ZzSaltBar", "ZzGum"].map((x) => wi.V.of(x, lens(wroteIn, "Vegan")).verdict).join();
ok(veganNow === "not_suitable,caution,suitable,caution", "once its contents are written the rules decide: for a vegan, marshmallow that contains gelatin is No, a new product with none is check first, one that contains salt is Yes, and one only made from gelatin is never Yes: " + veganNow);
const printed = (text) => run({ pages: Core.slice(seed.pages.concat(NL.labelPages(NL.readLabel("INGREDIENTS: " + text, NL.makeContext(seed)), "ZzLabel", "This label")), ["ZzLabel"]), lenses: seed.lenses, sources: seed.sources, defaultSource: seed.defaultSource }).V.of("ZzLabel", veganLens).verdict;
const brackets = ["Biscuit (wheat flour, sugar, palm oil), Sugar", "Biscuit (wheat flour, butter), Sugar", "Biscuit, Sugar", "Marshmallow (colour: E162), Sugar", "Marshmallow (colour: beetroot red), Sugar", "Marshmallow (wheat), Sugar", "Biscuit (salt), Sugar", "Biscuit (wheat flour, sugar), Cake (biscuit, sugar)"].map(printed).join();
ok(brackets === "caution,not_suitable" + ",caution".repeat(6), "a biscuit on a label is check first for a vegan, whatever its brackets print, since they can leave something out, and butter in them is still No: " + brackets);
// a food not filed as a product is outside the rule above, so these are named by hand; a person's own diet follows it too
const mixed = ["Marshmallow", "ChewingGum", "Bread", "Biscuit", "Cake", "IceCream", "Candy", "Dessert"].filter((x) => base.V.of(x, veganLens).verdict === "suitable");
const own = clone(); NL.apply(NL.parseStatement("I am vegan but I eat honey", NL.makeContext(own)), own, { kind: "written", by: "check", date: "2026-12-23" });
const ownRun = run(own), mineSays = ["Marshmallow", "HoneyIng"].map((x) => ownRun.V.of(x, lens(own, "Mine")).verdict).join();
ok(!mixed.length && mineSays === "caution,suitable", "mixed foods with nothing on record are never a vegan Yes, and marshmallow stays check first for a vegan who eats honey: " + mixed.join() + mineSays);
const breads = seed.pages.filter((p) => p.facts.some((f) => f[0] === "typeOf" && f[1] === "Bread")).map((p) => base.V.of(p.id, veganLens).verdict).sort().join();
ok(breads === "caution,".repeat(8) + "not_suitable", "a group such as bread is still answered from the breads under it: 8 check first and 1 No for a vegan");
st = clone();
let ml = NL.readLabel("Ingredients: sugar, salt.\nMay contain milk.", NL.makeContext(st));
r = run({ pages: st.pages.concat(NL.labelPages(ml, "ZzMay", "May contain label")), lenses: st.lenses, sources: st.sources, defaultSource: st.defaultSource });
const mv = milkFree ? r.V.of("ZzMay", milkFree) : {};
ok(mv.verdict === "caution" && (mv.may || []).length > 0, "\"May contain milk\" makes the label check first for milk free, never Yes");
const settleOf = (stt, v, x, L) => (Core.settle ? Core.settle(stt, v, x, L) : []);
ok(milkFree && settleOf({ pages: st.pages.concat(NL.labelPages(ml, "ZzMay", "May contain label")), lenses: st.lenses }, mv, "ZzMay", milkFree).some((s) => /may contain/i.test(s) && /milk/i.test(s)), "and it says what would settle it: ask whether milk is present");
// Aaron, in chat on 8 Dec 2026: "may contain" gives check first under the published lenses whenever the lens does not
// clear the trace. A trace gets at least check first when the ingredient on its own would not be Yes.
const mayOn = (word) => {
  const ms = clone(), lp = NL.labelPages(NL.readLabel("Ingredients: sugar, salt.\nMay contain " + word + ".", NL.makeContext(ms)), "ZzMay", "May contain label");
  const rr = run({ pages: ms.pages.concat(lp), lenses: ms.lenses });
  return ["Vegetarian", "Jain", "Vegan"].map((id) => rr.V.of("ZzMay", lens(ms, id)).verdict).join(",");
};
let mo = mayOn("egg");
ok(mo === "caution,caution,caution", "\"May contain egg\" is check first for FSSAI vegetarian, Jain and Vegan: " + mo);
mo = mayOn("milk");
ok(mo === "suitable,suitable,caution", "\"May contain milk\" is check first for Vegan only; FSSAI vegetarian and Jain clear milk: " + mo);
mo = mayOn("fish");
ok(mo.split(",")[0] === "caution", "\"May contain fish\" is check first for FSSAI vegetarian, as fish on its own is: " + mo);
const jq = NL.parseQuestion("Can a Jain and nut free person eat almond?", NL.makeContext(seed));
ok(jq.kind === "diet" && (jq.lenses || []).join() === "Jain," + (nut || {}).id, "\"Can a Jain and nut free person eat almond?\" asks two lenses together: " + JSON.stringify(jq.lenses));
const co = Core.compose ? Core.compose(base.V, "Almond", [lens(seed, "Jain"), nut]) : {};
ok(co.verdict === "not_suitable" && (co.decided || []).join() === (nut || {}).id && co.by.length === 2, "lenses together give the strictest answer and say which lens decided: nut free decides almond");
const co2 = Core.compose ? Core.compose(base.V, "Potato", [lens(seed, "Jain"), nut]) : {};
ok(co2.verdict === "not_suitable" && (co2.decided || []).join() === "Jain", "for potato the Jain lens decides");
// benchmarks#32: a lens with no rule is a general caveat, never the one that decides, and every other check first has a reason
const askTwo = (id, ...ids) => { const c = Core.compose(base.V, id, ids.map((x) => lens(seed, x))); return [c.verdict, c.decided.join("+") || "none", c.by.filter((x) => x.caveat).map((x) => x.lens).join("+") || "none"].join(" "); };
const two = [["Amaretto", "Vegan", milkFree.id, `caution Vegan ${milkFree.id}`], ["Amaretto", "Vegetarian", nut.id, `caution none ${nut.id}`], ["Almond", "Jain", nut.id, `not_suitable ${nut.id} none`], ["AlooBhujia", "Vegetarian", nut.id, `caution Vegetarian+${nut.id} none`]].map(([id, a, b, want]) => [`${id}, ${a} with ${b}`, askTwo(id, a, b), want]);
ok(two.every((x) => x[1] === x[2]), "two lenses: the one with a reason decides, a lens with no rule is a general caveat (verdict, decides, caveat): " + two.map((x) => x[0] + ": " + x[1]).join("; "));
const said32 = {}, says = (id, L) => said32[id + " " + L.id] = said32[id + " " + L.id] || Core.settle(seed, base.V.of(id, L), id, L)[0] || "";
const pairs = { caution: 0, silent: 0, caveatDecides: 0, moved: 0 }, allergies = seed.lenses.filter((L) => L.group === "EU allergens"), diets = seed.lenses.filter((L) => L.group !== "EU allergens"), rank = ["suitable", "caution", "not_suitable"];
seed.pages.filter((p) => ["ingredient", "page", "product"].includes(p.kind)).forEach((p) => diets.forEach((D) => allergies.forEach((A) => {
  const c = Core.compose(base.V, p.id, [D, A]), vs = [D, A].map((L) => base.V.of(p.id, L));
  if (c.verdict !== vs.map((v) => v.verdict).sort((x, y) => rank.indexOf(y) - rank.indexOf(x))[0]) pairs.moved++;
  if (c.verdict !== "caution") return;
  pairs.caution++;
  if ([D, A].some((L, i) => vs[i].verdict === "caution" && !c.by[i].caveat && !(says(p.id, L) && !/^I found nothing/.test(says(p.id, L))))) pairs.silent++;
  if ([D, A].some((L) => c.decided.includes(L.id) && /^I found nothing/.test(says(p.id, L)))) pairs.caveatDecides++;
})));
ok(pairs.caution > 150000 && !pairs.silent && !pairs.caveatDecides && !pairs.moved, "every food for each of the 9 diets with each of the 14 allergies: no check first without a reason or a caveat, no lens with no rule decides, the strictest answer stands: " + JSON.stringify(pairs));
st = clone();
ok(NL.parseQuestion("Can I eat onion powder?", NL.makeContext(st)).needsMine === true, "\"Can I eat ...?\" before you wrote your own diet asks you to write it first");
const mine = NL.parseStatement("I do not eat onion or garlic", NL.makeContext(st));
ok(mine.ok && mine.kind === "rule" && mine.mine && mine.targets.join("|") === "onion|garlic" && mine.anyForm === true, "\"I do not eat onion or garlic\" is your own lens: two rules, in any form");
const said = NL.describe ? NL.describe(mine, NL.makeContext(st)) : "";
ok(/onion/i.test(said) && /garlic/i.test(said) && /made from/i.test(said), "the studio reads it back before using it: " + said);
NL.apply(mine, st, { kind: "written", by: "you, in the studio", date: "2026-12-08" });
const myL = st.lenses.find((L) => L.id === "Mine");
ok(myL && myL.rules.length === 2 && NL.parseQuestion("Can I eat onion powder?", NL.makeContext(st)).lens === "Mine", "once used, \"Can I eat ...?\" asks your own lens");
r = run(st);
ok(myL && r.V.of("OnionPowder", myL).verdict === "not_suitable" && r.V.of("GarlicBread", myL).verdict === "not_suitable" && r.V.of("Potato", myL).verdict === "suitable", "your lens says No to onion powder and garlic bread, and Yes to potato");
{
// a diet you type. Each row: one or more sentences, foods that must not be Yes, foods that stay Yes. A row with neither is
// refused: nothing is kept, and the word is named. All on the published ontology, with no open proposal added.
const dietRows = [
  // a word means its whole group, and an allergen word what its EU lens avoids
  ["I do not eat pork", "Bacon Ham", "Chicken Potato"], ["Halal avoids pork", "Bacon", "Chicken"], ["I do not eat any pork at all", "Bacon", "Chicken"], ["I do not eat eggs", "EggWhite", "Potato"],
  ["I do not eat milk", "Paneer Mascarpone ButterIng", "Potato"], ["I do not eat lactose", "Milk", "Potato"], ["I do not eat nuts", "Almond Cashew Peanut Nut", "Potato"], ["I avoid nuts nor soy", "Peanut Soybean", "Potato"],
  ["I do not eat gluten", "WheatFlour Bulgur Seitan", "Potato"], ["My diet does not eat gluten", "WheatFlour", "Potato"], ["Halal avoids gluten", "WheatFlour", "Potato"], ["I am careful with nuts", "Almond Peanut", "Potato"],
  ["I am vegetarian without nuts", "Almond Peanut GelatinIng", "Potato"], ["I am a vegetarian and I do not eat pork or honey", "HoneyIng", "Potato"], ["I am vegan but I eat honey", "ButterIng", "HoneyIng"],
  // an allergy never gets a Yes, and still a No for the food itself
  ["I am allergic to milk and eggs", "Paneer EggWhite Potato", ""], ["I do not eat peanuts because I am allergic", "Peanut Potato", ""], ["I am lactose intolerant", "Milk Potato", ""], ["I have a nut allergy", "Peanut Potato", ""], ["I am intolerant to eggs", "EggWhite Potato", ""], ["I am gluten free", "WheatFlour Potato", ""], ["I am vegan and gluten free", "Milk WheatFlour Potato", ""],
  // the reason is left out, and nothing after it is
  ["I do not eat pork because I am Muslim", "Bacon", "Potato"], ["I do not eat nuts because I am allergic to them", "Peanut Potato", ""], ["I am vegetarian since 2020 and I do not eat onion", "Onion Chicken", "Potato"], ["I do not eat pork because it is fine and I do not eat onion", "", ""],
  ["Since 2020 I do not eat pork", "Bacon", "Potato"], ["Because I am allergic, I do not eat nuts", "Peanut Potato", ""], ["I do not eat pork because I am Muslim. I do not eat prawns.", "", ""], ["I do not eat pork since I stopped eating meat", "", ""],
  // a reason or an opening that names a food, a diet or a second rule is not a reason to leave out
  ["I do not eat pork because I am Muslim & prawns", "", ""], ["I do not eat pork because I am Muslim (prawns too)", "", ""], ["I do not eat pork because I am Muslim - prawns also", "", ""], ["I do not eat pork because I am Muslim I also can't have prawns", "", ""],
  ["I do not eat onions because they make me sick so no garlic", "", ""], ["I do not eat onion because I am Jain", "", ""], ["I do not eat honey because I am vegan", "", ""], ["As a Jain I do not eat onion", "", ""], ["As a vegan, I do not eat honey", "", ""],
  ["Since I am vegan, I do not eat honey", "", ""], ["Because I am vegan I avoid honey", "", ""], ["For my health I do not eat sugar", "", ""], ["Rahul is allergic to nuts", "", ""],
  // but an allergy given as the reason counts as one, and so does what it names
  ["Because I am allergic to milk, I do not eat eggs", "Paneer EggWhite Potato", ""], ["I do not eat milk because I am lactose intolerant", "Milk Potato", ""], ["I do not eat bread because I am coeliac", "WheatFlour Seitan Potato", ""], ["I do not eat soy because I am intolerant", "Soybean Emulsifier Potato", ""],
  ["I am vegetarian but I do not eat nuts because I am allergic", "Almond Potato", ""], ["I am vegan because I am allergic to eggs", "EggWhite Milk Potato", ""], ["I am careful with nuts because I am allergic", "Almond Potato", ""],
  // "I ..." is always your own diet, or not read
  ["I have a milk and egg allergy", "Paneer EggWhite Potato", ""], ["I have an allergy to nuts", "Almond Peanut Potato", ""], ["I have coeliac disease", "WheatFlour Potato", ""], ["I also avoid nuts", "Almond", "Potato"], ["I must avoid milk", "Paneer", "Potato"], ["I really can't eat nuts", "Almond", "Potato"], ["I must not eat nuts", "Almond", "Potato"],
  ["We are vegan and I avoid prawns", "", ""], ["Honestly, I have a prawn allergy, garlic", "", ""], ["I am vegetarian but I eat prawns nor garlic", "", ""], ["I have been vegan since 2019", "", ""], ["I grow potatoes", "", ""], ["I am a type of person", "", ""], ["I eat bacon", "", ""], [["My diet is vegan with honey", "I am gluten free"], "WheatFlour Milk HoneyIng", ""], ["My diet is vegan with honey", "Milk", "HoneyIng"],
  // an allergen word also takes what its EU lens is not sure of
  ["I do not eat soy", "Soybean Emulsifier", "Potato"], ["I do not eat milk", "Paneer GelatinIng", "Potato"],
  // the later sentence wins, on published lenses and on a lens built on another too
  [["Jain allows honey", "Jain avoids honey"], "HoneyIng", ""], [["Vegan allows dairy", "Vegan does not eat animal ingredients"], "Milk Ghee", "Potato"], [["Vegan allows dairy", "Vegan avoids ghee"], "Ghee", "Milk"], [["Vegan allows dairy", "Vegan avoids ghee", "I am vegan"], "Ghee", "Milk"],
  [["I am vegan but I eat honey", "I do not eat honey", "Beegan is my lens with egg"], "HoneyIng Milk", "EggWhite"], [["Vegan allows honey", "Vegan avoids honey", "I am vegan"], "HoneyIng", "Potato"], [["Vegetarian allows egg", "Vegetarian avoids egg"], "EggWhite", "Potato", "Pescatarian"],
  [["I do not eat meat", "I do not eat meat except chicken"], "Bacon", "Chicken"], [["I do not eat meat except chicken", "I do not eat meat"], "Bacon Chicken", "Potato"],
  // what you eat is lifted out of what you avoid in the same sentence, whichever comes first
  ["I am vegetarian without dairy but I eat ghee", "Milk", "Ghee"], ["I am vegan with dairy but no ghee", "Ghee", "Milk"], [["I do not eat gelatin", "I am vegetarian but I eat candies with gelatin"], "GelatinIng", "ZzCandy"],
  // the later sentence wins, and a diet does not take away what an earlier sentence avoids
  [["I am vegan but I eat honey", "I do not eat honey"], "HoneyIng", "Potato"], [["I do not eat honey", "I am vegan but I eat honey"], "Milk", "HoneyIng"], [["I am vegetarian but I eat peanuts", "I am allergic to peanuts"], "Peanut", ""],
  [["I do not eat prawns", "I am vegetarian but I eat shellfish"], "Prawn", "Potato"], [["I do not eat meat", "I am vegetarian but I eat chicken"], "Bacon", "Chicken"], [["I am gluten free", "I am vegan"], "WheatFlour Milk", ""], [["I am vegan", "I am gluten free"], "WheatFlour Milk", ""],
  [["I am vegetarian but I eat candies with gelatin", "I do not eat gelatin"], "Marshmallow GelatinIng ZzCandy", "Potato"],
  // a food named after the word, with no fact that says it is a kind of it, is never a Yes: until you say you eat it
  ["I do not eat rice", "Rice", "Potato"], ["I do not eat oil", "SunflowerOil", "Potato"], ["I do not eat cheese", "Paneer", "Potato"], ["I do not eat beans", "Soybean", "Potato"], ["I do not eat kidney beans", "KidneyBeans", "Soybean"], ["I do not eat nuts", "PineNut", "Coconut"],
  [["I do not eat beans", "I do not eat kidney beans"], "Soybean", "Potato"], [["I do not eat kidney beans", "I do not eat beans"], "Soybean", "Potato"], ["I do not eat rice except white rice", "", "Rice"], [["I do not eat rice", "I do not eat rice except white rice"], "", "Rice"],
  // however "I" is written, and "my diet means": your own diet, or not read. Never a lens called "I'll"
  [["I am vegetarian", "I'll avoid nuts"], "Almond Chicken", "Potato"], [["I am vegetarian", "I'd rather avoid nuts"], "Almond", "Potato"], [["I am vegetarian", "I, personally, avoid nuts"], "Almond", "Potato"], ["I and my wife avoid nuts", "", ""], ["We avoid nuts", "", ""], ["Me and my wife avoid nuts", "", ""], ["I, too, avoid nuts", "", ""], [["I am vegetarian", "I'll never eat nuts"], "Almond", "Potato"], [["My diet means vegan with honey", "I am gluten free"], "WheatFlour Milk", ""],
  // a named lens avoids what the EU lens does, in any form too
  ["Rahul does not eat soy", "Tofu", "Potato"], ["Rahul does not eat mustard", "MustardOil", "Potato"], ["Rahul does not eat peanuts", "GroundnutOil", "Potato"],
  // a food joined to the reason is not left out with it
  ["I do not eat pork because I am Muslim as well as seafood", "", ""], ["I do not eat pork because I am Muslim, same with prawns", "", ""], ["I do not eat pork because I am Muslim then prawns", "", ""],
  // written the way people type
  ["I follow a vegan diet", "Milk", "Potato"], ["I have a severe nut allergy", "Almond Potato", ""], ["I am vegan and I avoid onion", "Milk Onion", "Potato"],
  ["I dont eat nuts", "Almond", "Potato"], ["im vegan", "Milk", "Potato"], ["I cant eat eggs", "EggWhite", "Potato"], ["I am vegetarian with no dairy", "Milk Bacon", "Potato"], ["I am vegetarian but I avoid eggs", "EggWhite Bacon", "Milk"], ["I am vegetarian but I can't eat eggs", "EggWhite Bacon", "Milk"],
  ["I am vegetarian with egg but without onion", "Onion Bacon", "EggWhite"], ["I do not eat nuts because of an allergy", "Almond Potato", ""],
  // another name for the same thing covers the same
  ["I do not eat mixed nuts", "Almond Cashew Peanut", "Potato"], ["I do not eat doodh", "ButterIng Paneer", "Potato"],
  // the EU's exceptions are for allergies: lactitol is still made from milk
  ["I do not eat milk", "Lactitol", "Potato"],
  // a word the ontology does not know, anywhere in the sentence
  ["I do not eat onion or zzmystery", "", ""], ["I am vegan but I eat honey twice a week", "", ""], ["I do not eat meat except zzmystery", "", ""], ["I am vegetarian but I eat zzmystery in candies", "", ""],
  ["I am vegan with a nut allergy", "", ""], ["I do not eat meat but I eat fish", "", ""], ["I do not eat a lot of sugar", "", ""]
].map(([says, no, yes, ask]) => ({ says: [].concat(says), no: no.split(" ").filter(Boolean), yes: yes.split(" ").filter(Boolean), ask }));
// each row's changed lenses are taken into one ontology under their own ids, so one run answers them all
function typed(base, rows) {
  const copy = (x) => JSON.parse(JSON.stringify(x)), all = copy(base), made = rows.map(({ says, ask }, i) => {
    const one = copy(base), results = says.map((l) => { const s = NL.parseStatement(l, NL.makeContext(one)); return s.ok ? NL.apply(s, one) : { refused: s.hint }; });
    const moved = one.lenses.filter((x) => x.id === ask || JSON.stringify(x) !== JSON.stringify(base.lenses.find((y) => y.id === x.id))), to = (id) => moved.some((x) => x.id === id) ? id + "Zz" + i : id;
    all.lenses.push(...moved.map((x) => ({ ...x, id: to(x.id), name: to(x.id), ...(x.base ? { base: to(x.base) } : {}) })));
    return { L: moved.length && all.lenses.find((x) => x.id === to(ask || moved[moved.length - 1].id)), refused: results.some((x) => x.refused), grew: one.pages.length !== base.pages.length };
  });
  const res = run(all);
  return made.map((m) => ({ ...m, of: (id) => { if (!base.pages.some((p) => p.id === id)) throw new Error("no page " + id); return m.L ? res.V.of(id, m.L).verdict : "none"; } }));
}
const sweet = clone();   // a candy with contents on record, for "candies with gelatin"
sweet.pages.push({ id: "ZzCandy", name: "Zz candy", kind: "product", alt: [], text: "", facts: [["typeOf", "Candy"], ["contains", "Sugar"], ["contains", "GelatinIng"]], src: [] });
const dietGot = typed(sweet, dietRows);
const dietBad = dietRows.flatMap(({ says, no, yes }, i) => { const d = dietGot[i], ask = no.length + yes.length;
  return (d.grew ? ["a new page"] : []).concat(!ask && (d.L || !d.refused) ? ["not refused"] : [], ask && d.refused ? ["refused"] : [], no.filter((id) => /suitable$|none/.test(d.of(id)) && d.of(id) !== "not_suitable"), yes.filter((id) => d.of(id) !== "suitable")).map((x) => says.join(". ") + " / " + x); });
ok(!dietBad.length, "a diet you type covers what its words cover, or says which word it does not know: " + (dietBad.join("; ") || dietRows.length + " rows"));
ok(["My tea contains potato", "Our dal is made from lentils", "Caramel I is a type of caramel", "My daughter does not eat eggs"].every((l) => { const s = NL.parseStatement(l, NL.makeContext(seed)); return s.ok && !s.mine; }) && !NL.parseStatement("Can I eat onion?", NL.makeContext(seed)).ok, "a sentence about your tea, a caramel called I or your daughter is not your own diet");
const named = NL.apply(NL.parseStatement("I do not eat zzmystery", NL.makeContext(seed)), clone());
ok((named.unknown || []).join() === "zzmystery" && /“zzmystery” is not in the ontology/.test(named.refused), "the word it does not know is named: " + named.refused);
// "I am allergic to ..." is never softer than the EU allergen lens for the same allergen, on any page
const EU = { AllergenGluten: "gluten", AllergenCrustaceans: "crustaceans", AllergenEggs: "eggs", AllergenFish: "fish", AllergenPeanuts: "peanuts", AllergenSoybeans: "soy", AllergenMilk: "milk", AllergenNuts: "nuts", AllergenCelery: "celery", AllergenMustard: "mustard", AllergenSesame: "sesame", AllergenSulphites: "sulphites", AllergenLupin: "lupin", AllergenMolluscs: "molluscs" };
const euLenses = seed.lenses.filter((L) => L.group === "EU allergens"), euGot = typed(seed, euLenses.map((L) => ({ says: ["I am allergic to " + EU[L.id]] })));
const softer = euLenses.flatMap((L, i) => seed.pages.filter((p) => euGot[i].of(p.id) !== "not_suitable" && (euGot[i].of(p.id) !== "caution" || base.V.of(p.id, L).verdict === "not_suitable")).map((p) => p.id + "/" + L.id));
ok(euLenses.length === 14 && !softer.length, "a typed allergy is as strict as its EU lens on every page, for all 14: " + softer.slice(0, 5).join(", "));
// with the open links for wheat and pork accepted, the two words cover what they should
st = clone();
impFile.proposals.filter((q) => /^p(6[7-9]|7[0-3])$/.test(q.id) && !(st.accepted || {})[q.id]).forEach((q) => Imp.applyOne(st, impFile, q));
const linked = typed(st, [{ says: ["I do not eat wheat"] }, { says: ["I do not eat pork"] }]);
ok(["Bulgur", "Couscous", "Seitan", "Emmer"].every((id) => linked[0].of(id) === "not_suitable") && linked[0].of("Potato") === "suitable" && ["LardIng", "PorkGelatinIng"].every((id) => linked[1].of(id) === "not_suitable") && linked[1].of("Chicken") === "suitable",
  "with the links for wheat and pork accepted, no wheat covers bulgur, no pork covers lard");
// a diet saved by an older studio: its one food becomes the group. Your own is taken out when it rests on an empty page
st = clone();
st.pages.push({ id: "Halwa2", name: "Zzhalal", kind: "page", alt: [], text: "", facts: [], src: [] });
const wrote = (target) => ({ effect: "avoid", target, except: [], anyForm: true, written: true });
const old = (id, targets, more) => ({ id, name: id, short: id, aka: [], rulings: null, sources: [], published: false, rules: targets.map(wrote), ...more });
st.lenses.push(old("Mine", ["Halwa2"], { base: "Vegan" }), old("Third", [], { base: "Mine", allows: ["Egg"] }), old("Fourth", [], { base: "Third" }), old("Sonu", ["PorkMeat", "Halwa2"]), old("Nutty", ["Nut"]),
  old("Honey1", ["Honey"], { base: "Vegan", allows: ["Honey"] }), old("Ghee1", ["Dairy", "Milk"], { base: "Vegetarian", allows: ["Ghee"] }), old("Orphan", [], { base: "Deleted", allows: ["Egg"] }));
st.pages.push({ id: "Gluten", name: "Gluten", kind: "page", alt: [], text: "", facts: [], src: [] });   // what an older studio made of "gluten"
lens(st, "Jain").rules.push(wrote("Nut"), wrote("Halwa2")); lens(st, "Pescatarian").rules.push(wrote("Gluten"));
const says4 = (id, ...pages) => pages.map((p) => r.V.of(p, lens(st, id)).verdict).join();
const gone = NL.mend(st), once = JSON.stringify(st.lenses); NL.mend(st); const twice = JSON.stringify(st.lenses);
r = run(st);
const asYes = (id) => says4(id, "Milk", "Bacon", "Potato").split(",").includes("suitable");
ok(gone.join() === "Mine" && twice === once && !asYes("Third") && !asYes("Fourth") && lens(st, "Sonu").rules.some((x) => x.target === "Halwa2"), "your own diet on an empty page is taken out, a lens built on it never says Yes until you write it again, another lens keeps its rule, and a second repair changes nothing: " + gone.join());
ok(says4("Sonu", "Bacon", "Potato") === "not_suitable,suitable" && says4("Jain", "Almond") === "not_suitable" && says4("Pescatarian", "WheatFlour") === "not_suitable" && says4("Honey1", "HoneyIng") === "not_suitable" && says4("Ghee1", "Milk", "Ghee") === "not_suitable,suitable" && says4("Nutty", "Almond", "DextrinINS1400") === "not_suitable,caution",
  "a saved word covers its group and what its EU lens is not sure of, on a published lens too; ghee stays out of no dairy, and honey both ways is No");
ok(!/suitable$/.test(says4("Orphan", "Milk", "Bacon", "Potato").replace(/not_suitable/g, "no")) && !/(^|,)suitable/.test(says4("Orphan", "Milk", "Bacon", "Potato")), "a lens whose base was deleted never says Yes: " + says4("Orphan", "Milk", "Bacon", "Potato"));
st = clone(); const same0 = JSON.stringify(st); NL.mend(st);
ok(JSON.stringify(st) === same0, "the repair leaves the published ontology as it is");
const asked = NL.lensFromPhrase(NL.lensPhrase("vegetarian without dairy who eats ghee", NL.makeContext(seed)), seed).lens; st = clone(); st.lenses.push(asked); r = run(st);
ok(asked && r.V.of("Ghee", asked).verdict === "suitable" && r.V.of("Milk", asked).verdict === "not_suitable", "a question about a vegetarian without dairy but with ghee: ghee Yes, milk No");
ok(/left out the reason, “I am Muslim”/.test(NL.describe(NL.parseStatement("I do not eat pork because I am Muslim", NL.makeContext(seed)), NL.makeContext(seed))), "the read back says which reason it left out");
ok(/peanut/.test(NL.describe(NL.parseStatement("I do not eat nuts", NL.makeContext(seed)), NL.makeContext(seed))) && /never say Yes/.test(NL.describe(NL.parseStatement("I am allergic to celery", NL.makeContext(seed)), NL.makeContext(seed))), "the read back says what nuts covers, and that an allergy never gets a Yes");
// "My diet is …" in an older studio made a second lens beside your own: there is one diet of yours, and its words still hold
for (const both of [false, true]) {
  st = clone(); st.lenses.push(old("MyDiet", ["Honey"], { name: "My diet", short: "My diet", aka: ["my diet"], base: "Vegan" }), old("Kid", [], { base: "MyDiet" })); if (both) st.lenses.push(old("Mine", ["Onion"], { name: "My diet", short: "My diet", aka: ["my diet", "me"] }));
  NL.mend(st); const before = JSON.stringify(st.lenses); NL.mend(st);
  NL.apply(NL.parseStatement("I am gluten free", NL.makeContext(st)), st); r = run(st);
  const me = st.lenses.find((x) => x.id === NL.parseQuestion("Can I eat bread?", NL.makeContext(st)).lens), kid = st.lenses.find((x) => x.id === "Kid"), no = (L, id) => r.V.of(id, L).verdict !== "suitable";
  ok(me && me.id === "Mine" && no(me, "WheatFlour") && no(me, both ? "Onion" : "Milk") && no(kid, "Milk") && st.lenses.filter((x) => NL.key(x.name) === "my diet").length === 1, "a saved copy has one diet of yours" + (both ? ", the other gets a name of its own" : "") + ", and what is built on it still holds");
}
// the repair is for copies an older studio saved: what this one wrote is the same after every reload
const moves = dietRows.filter(({ says }) => { const x = clone(); says.forEach((l) => { const s = NL.parseStatement(l, NL.makeContext(x)); if (s.ok) NL.apply(s, x); }); const was = JSON.stringify(x.lenses); return NL.mend(x).length || JSON.stringify(x.lenses) !== was; }).map((x) => x.says.join(". "));
ok(!moves.length && JSON.stringify([["I do not eat nuts", "I am vegetarian but I eat almonds"], ["Rahul does not eat nuts", "Rahul allows almonds"]].map((two) => { const x = clone(); two.forEach((l) => NL.apply(NL.parseStatement(l, NL.makeContext(x)), x)); const was = JSON.stringify(x.lenses); NL.mend(x); return JSON.stringify(x.lenses) === was; })) === "[true,true]", "a diet written here is the same after a reload: " + moves.join("; "));
const dex = NL.lensFromPhrase(NL.lensPhrase("pescatarian without gluten", NL.makeContext(seed)), seed).lens; st = clone(); st.lenses.push(dex); r = run(st);
ok(r.V.of("DextrinINS1400", dex).verdict === "caution" && r.V.of("WheatFlour", dex).verdict === "not_suitable" && r.V.of("Potato", dex).verdict === "suitable", "a question about a pescatarian without gluten is careful with dextrin, as the same diet written down is");
// "I am gluten free" was a lens on the EU one in an older studio: a diet written after it must not take the gluten rules away
st = clone(); st.lenses.push(old("Mine", [], { name: "My diet", short: "My diet", aka: ["my diet", "me"], base: "AllergenGluten" })); NL.mend(st);
const swap = NL.apply(NL.parseStatement("I am vegan", NL.makeContext(st)), st), swap2 = NL.apply(NL.parseStatement("I am Jain", NL.makeContext(st)), st); r = run(st);
ok(["WheatFlour", "Onion", "Potato"].every((id) => r.V.of(id, lens(st, "Mine")).verdict === "not_suitable") && r.V.of("Rice", lens(st, "Mine")).verdict === "caution" && !swap.instead && /place of the Vegan lens/.test(swap2.instead), "a saved gluten free diet stays gluten free after another diet, and the diet that is replaced is named: " + swap2.instead);
st = clone(); ["I do not eat eggs because I am allergic to milk", "Jain allows honey", "Jain avoids honey"].forEach((l) => NL.apply(NL.parseStatement(l, NL.makeContext(st)), st));
ok(lens(st, "Mine").rules.some((x) => x.target === "Milk" && x.effect === "avoid") && !(lens(st, "Jain").allows || []).length, "an allergy given as the reason is a rule too, and what is taken back is no longer allowed");
const nutty = NL.lensFromPhrase(NL.lensPhrase("vegetarian without nuts", NL.makeContext(seed)), seed).lens; st = clone(); st.lenses.push(nutty); NL.apply(NL.parseStatement("I am allergic to milk", NL.makeContext(st)), st); r = run(st);
ok(["Almond", "Peanut", "Hazelnut"].every((id) => r.V.of(id, nutty).verdict === "not_suitable") && r.V.of("Lactitol", lens(st, "Mine")).verdict === "caution" && r.V.of("Milk", lens(st, "Mine")).verdict === "not_suitable", "a question about a vegetarian without nuts covers every nut, and a milk allergy keeps the EU's exception for lactitol");
// what only takes something back is a change too, so the Write page saves it
const kept = [["Jain allows honey", "Jain avoids honey"], ["I do not eat nuts", "I am allergic to nuts"]].map((two) => { const x = clone(); return two.map((l) => NL.apply(NL.parseStatement(l, NL.makeContext(x)), x).changes.length > 0); });
ok(kept.flat().every(Boolean), "taking back what a lens allows, or adding an allergy, counts as a change: " + JSON.stringify(kept));
ok(NL.lensPhrase("vegetarian without candies with gelatin", NL.makeContext(seed)) === null && NL.lensPhrase("vegetarian without onion but with egg", NL.makeContext(seed)).allow.join() === "egg", "\"without candies with gelatin\" does not say gelatin is eaten");
}
let silent = [];
seed.lenses.filter((L) => !L.group).forEach((L) => seed.pages.filter((p) => p.kind === "ingredient" || p.kind === "product").forEach((p) => {
  const v = base.V.of(p.id, L);
  if (v.verdict === "caution" && !settleOf(seed, v, p.id, L).length) silent.push(p.id + "/" + L.id);
}));
ok(silent.length === 0, "every check first on the published ontology says what would settle it: " + silent.slice(0, 5).join(", "));
st = clone();
const myst = { id: "Mystery", name: "Mystery flavour", kind: "page", alt: [], text: "", src: [], facts: [] };
st.pages.push(myst);
r = run(st);
ok(settleOf(st, r.V.of("Mystery", lens(st, "Jain")), "Mystery", lens(st, "Jain")).some((s) => /nothing is known/i.test(s)), "for a page with nothing known, it says to write what it is");
st = clone();
st.pages.find((p) => p.id === "FreshTurmeric").alt.push("turmeric");
st.pages.find((p) => p.id === "TurmericPowder").alt.push("turmeric");
const tl = NL.readLabel("Ingredients: turmeric, salt", NL.makeContext(st));
const tp = NL.labelPages(tl, "ZzTurmeric", "Turmeric label");
r = run({ pages: st.pages.concat(tp), lenses: st.lenses });
const tj = r.V.of("ZzTurmeric", lens(st, "Jain"));
ok(tj.verdict === "caution" && settleOf({ pages: st.pages.concat(tp), lenses: st.lenses }, tj, "ZzTurmeric", lens(st, "Jain")).some((s) => /which one/i.test(s)), "\"turmeric\" on a label: fresh root and powder differ for a Jain, so it is check first and asks which one");
ok(r.V.of("ZzTurmeric", lens(st, "Vegan")).verdict === "suitable", "for a vegan both senses agree, so the label is Yes");

// 12b) Custom lenses: a published lens plus what you also eat ("vegan with honey") or do not ("vegetarian without dairy").
// Five named diets ship unpublished, each based on FSSAI vegetarian and linked to its definition.
const verdictOf = (res, st, pid, id) => { const L = lens(st, id); return L ? res.V.of(pid, L).verdict : "no such lens"; };
const PRESETS = { Pescatarian: [["PrawnCurry", "suitable"], ["SwordfishSteak", "suitable"], ["ChickenBiryani", "not_suitable"], ["EggBhurji", "not_suitable"], ["GelatinIng", "not_suitable"], ["Fish", "suitable"]],
  Pollotarian: [["ChickenBiryani", "suitable"], ["PrawnCurry", "not_suitable"], ["EggBhurji", "not_suitable"]],
  LactoOvoVegetarian: [["EggBhurji", "suitable"], ["Milk", "suitable"], ["ChickenBiryani", "not_suitable"], ["PrawnCurry", "not_suitable"]],
  OvoVegetarian: [["EggBhurji", "suitable"], ["HoneyIng", "suitable"], ["Milk", "not_suitable"], ["Butter", "not_suitable"]],
  LactoVegetarian: [["Milk", "suitable"], ["EggBhurji", "not_suitable"], ["HoneyIng", "suitable"]] };
const presetLenses = Object.keys(PRESETS).map((id) => lens(seed, id));
ok(presetLenses.every((L) => L && L.base === "Vegetarian" && L.published === false && (L.sources || []).length > 0 && L.group === "Other diets"),
  "five named diets ship as unpublished lenses based on FSSAI vegetarian, each with its source");
const presetMiss = [];
Object.entries(PRESETS).forEach(([id, want]) => want.forEach(([pid, w]) => { const got = verdictOf(base, seed, pid, id); if (got !== w) presetMiss.push(`${pid}/${id} ${got}, want ${w}`); }));
ok(presetMiss.length === 0, "pescatarian, pollotarian, lacto ovo, ovo and lacto vegetarian give the verdicts their definitions say: " + presetMiss.slice(0, 4).join("; "));
const lv = lens(seed, "LactoVegetarian"), vg = lens(seed, "Vegetarian");
ok(lv && seed.pages.every((p) => base.V.of(p.id, lv).verdict === base.V.of(p.id, vg).verdict), "lacto vegetarian answers exactly as FSSAI vegetarian on every page");
const pq1 = NL.parseQuestion("Can a vegan with honey eat honey?", NL.makeContext(seed));
ok(pq1.kind === "diet" && pq1.phrase && pq1.phrase.base === "Vegan" && pq1.phrase.allow.join() === "honey", "\"a vegan with honey\" in a question reads as the Vegan lens plus honey");
const pq2 = NL.parseQuestion("Can a vegetarian who eats egg but no dairy eat egg bhurji?", NL.makeContext(seed));
ok(pq2.phrase && pq2.phrase.base === "Vegetarian" && pq2.phrase.allow.join() === "egg" && pq2.phrase.avoid.join() === "dairy", "\"who eats egg but no dairy\" reads as egg allowed and dairy avoided");
ok(NL.parseQuestion("Can a pescatarian eat prawn curry?", NL.makeContext(seed)).lens === "Pescatarian", "\"pescatarian\" names the Pescatarian lens");
const asLens = (q, st) => typeof NL.lensFromPhrase === "function" ? NL.lensFromPhrase(NL.parseQuestion(q, NL.makeContext(st)).phrase, st) : { problems: ["no lensFromPhrase"] };
const vh = asLens("Can a vegan with honey eat honey?", seed);
r = vh.lens ? run({ pages: seed.pages, lenses: seed.lenses.concat([vh.lens]) }) : null;
ok(r && r.V.of("HoneyIng", vh.lens).verdict === "suitable" && r.V.of("Milk", vh.lens).verdict === "not_suitable" && r.V.of("HoneyIng", lens(seed, "Vegan")).verdict === "not_suitable",
  "vegan with honey: honey Yes, milk still No, and the published Vegan lens still says No to honey");
ok(vh.lens && vh.lens.allows.join() === "Honey", "\"honey\" in a lens phrase means the kind, Honey (kind), so every honey counts");
const pe = asLens("Can a pescatarian with egg eat egg bhurji?", seed);
r = pe.lens ? run({ pages: seed.pages, lenses: seed.lenses.concat([pe.lens]) }) : null;
ok(r && r.V.of("EggBhurji", pe.lens).verdict === "suitable" && r.V.of("PrawnCurry", pe.lens).verdict === "suitable" && r.V.of("ChickenBiryani", pe.lens).verdict === "not_suitable",
  "a phrase can build on a named diet: pescatarian with egg says Yes to egg bhurji and prawn curry, No to chicken biryani");
ok((asLens("Can a vegan with dragonfruit eat honey?", seed).problems || []).length > 0, "a word the ontology does not know in a lens phrase is reported, never guessed");
st = clone();
let sv = NL.parseStatement("Vegetarian diet allows egg.", NL.makeContext(st));
NL.apply(sv, st);
r = run(st);
ok(r.V.of("EggBhurji", lens(st, "Vegetarian")).verdict === "suitable", "\"Vegetarian diet allows egg\" reaches a lens that decides by how food is obtained (it did nothing before)");
st = clone();
sv = NL.parseStatement("Beegan is vegan with honey.", NL.makeContext(st));
ok(sv.ok && sv.kind === "lensdef" && sv.name === "Beegan" && sv.base === "Vegan", "\"Beegan is vegan with honey\" reads as a new lens based on Vegan");
NL.apply(sv, st);
r = run(st);
ok(verdictOf(r, st, "HoneyIng", "Beegan") === "suitable" && verdictOf(r, st, "Milk", "Beegan") === "not_suitable" && Core.compare(st, r.V, st.hermit).misses.length === 0,
  "the Beegan lens says Yes to honey and No to milk, and no published verdict moves");
st = clone();
sv = NL.parseStatement("I am vegetarian, but I eat fish.", NL.makeContext(st));
ok(sv.ok && sv.kind === "lensdef" && sv.mine && sv.base === "Vegetarian" && sv.allow.join() === "fish", "\"I am vegetarian, but I eat fish\" reads as your own diet: Vegetarian plus fish");
NL.apply(sv, st);
r = run(st);
ok(verdictOf(r, st, "PrawnCurry", "Mine") === "not_suitable" && verdictOf(r, st, "SwordfishSteak", "Mine") === "suitable", "your diet then says Yes to swordfish and still No to prawn, which is shellfish, not fish");
st = clone();
sv = NL.parseStatement("I am vegetarian but I eat eggs", NL.makeContext(st));
const egs = NL.apply(sv, st);
ok(!egs.ambiguous.length && lens(st, "Mine") && lens(st, "Mine").allows.join() === "Egg", "\"eggs\" names Egg and Egg (kind); in a lens both mean the kind, so it is not asked as two meanings");
st = clone();
const clash = NL.apply(NL.parseStatement("Vegan is vegetarian with fish.", NL.makeContext(st)), st);
ok(clash.refused && lens(st, "Vegan").base === undefined, "a published lens cannot be redefined: \"Vegan is vegetarian with fish\" is refused");
ok(NL.parseStatement("Burdock is a type of vegetable.", NL.makeContext(seed)).kind === "fact" && NL.parseStatement("Butter is made with milk.", NL.makeContext(seed)).kind !== "lensdef",
  "a fact that uses \"is\" or \"with\" is not read as a lens");

// 12c) Decided by Aaron in chat on 9 Dec 2026: an EU allergen lens says check first for an additive or a gelatin whose
// source the label does not state (lecithin can be made from soy, gelatin from fish), never Yes.
const euL = seed.lenses.filter((L) => L.group === "EU allergens");
const euYes = [];
euL.forEach((L) => ["Emulsifier", "MonoDiglycerides", "GelatinIng"].forEach((pid) => { if (base.V.of(pid, L).verdict === "suitable") euYes.push(pid + "/" + L.id); }));
ok(euL.length === 14 && euYes.length === 0, "no EU allergen lens says Yes to lecithin, mono and diglycerides or gelatin whose source is not stated: " + euYes.slice(0, 4).join(", "));
const soyL = lens(seed, "AllergenSoybeans"), glutenL = lens(seed, "AllergenGluten");
ok(base.V.of("WhiteBread", soyL).verdict === "caution" && base.V.of("WhiteBread", glutenL).verdict === "not_suitable",
  "white sandwich bread (with INS 471 mono and diglycerides) is check first for soy free, and still No for gluten free, where a rule avoids it");
ok(settleOf(seed, base.V.of("Emulsifier", soyL), "Emulsifier", soyL).length > 0, "soy free on lecithin of unstated source says what would settle it");

// 14) The import of 11 Dec 2026: well known ingredients from Open Food Facts and dishes from Wikidata, each with its source
const imp = seed.pages.filter((p) => p.from);
const impBy = (src, kind) => imp.filter((p) => p.from === src && p.kind === kind).length;
console.log(`     ${seed.pages.length} concepts; imported ${impBy("off20261211", "ingredient")} ingredients from Open Food Facts, ${imp.filter((p) => p.dish).length} dishes from Wikidata`);
ok(seed.pages.length >= 1000 && impBy("off20261211", "ingredient") > 500 && imp.filter((p) => p.dish).length > 200, "the ontology has about 1,000 or more concepts, most of them imported");
const impBad = imp.filter((p) => !seed.sources[p.from] || (/^tdb/.test(p.from) ? !p.text : p.from === "ss20261223" ? !p.text || !p.facts.every((f) => f[2]) : !(p.src || []).length || (!p.ref && !p.proposal))).map((p) => p.id);
const factBad = [], altBad = [];
seed.pages.forEach((p) => {
  p.facts.forEach((f) => { if (f[2] !== undefined && !seed.sources[f[2]]) factBad.push(p.id + " " + f.join(" ")); if (p.from && !f[2]) factBad.push(p.id + " " + f.join(" ")); });
  (p.from ? p.alt || [] : []).forEach((a) => { if (!seed.sources[(p.altSrc || {})[a]]) altBad.push(p.id + ": " + a); });
  Object.keys(p.altSrc || {}).forEach((a) => { if (!(p.alt || []).includes(a) || !seed.sources[p.altSrc[a]]) altBad.push(p.id + ": " + a); });
});
ok(impBad.length === 0, "every imported concept names its source; one from Open Food Facts or Wikidata also its link and entry, one of our own helper groups says what it is for: " + impBad.slice(0, 4).join(", "));
ok(factBad.length === 0 && altBad.length === 0, "every imported fact and every imported other name says which source it came from: " + factBad.concat(altBad).slice(0, 4).join("; "));
// The gate: Open Food Facts says maybe or no, so the answer can never be Yes on that lens
const tagged = (cls) => seed.pages.filter((p) => p.facts.some((f) => f[0] === "typeOf" && f[1] === cls)).map((p) => p.id);
const gateYes = [];
[["OffVeganUnsure", ["Vegan"]], ["OffVegetarianUnsure", ["Vegetarian", "Jain", "StrictJain"]]].forEach(([c, ls]) =>
  tagged(c).forEach((pid) => ls.forEach((l) => { if (base.V.of(pid, lens(seed, l)).verdict === "suitable") gateYes.push(pid + "/" + l); })));
ok(tagged("OffVeganUnsure").length > 0 && gateYes.length === 0, `no imported item is Yes on a lens where Open Food Facts says maybe or no (${tagged("OffVeganUnsure").length} vegan, ${tagged("OffVegetarianUnsure").length} vegetarian): ` + gateYes.slice(0, 4).join(", "));
const vegan = lens(seed, "Vegan");
ok(base.V.of("BrownSugar", vegan).verdict === "caution" && base.V.of("AppleJuice", vegan).verdict === "suitable",
  "brown sugar is imported as check first for a vegan (bone char), apple juice as Yes: the gate keeps both instead of dropping them");
ok(base.V.of("Lassi", vegan).verdict === "caution" && base.V.of("Lassi", lens(seed, "Vegetarian")).verdict !== "not_suitable",
  "a Wikidata dish only may contain what Wikidata says it is made from: lassi (curd) is check first for a vegan, not No");
const dishYes = imp.filter((p) => p.dish).filter((p) => ["Vegetarian", "Jain", "StrictJain", "Vegan"].some((l) => base.V.of(p.id, lens(seed, l)).verdict === "suitable")).map((p) => p.id);
ok(imp.filter((p) => p.dish).every((p) => p.facts.some((f) => f[0] === "contains" && f[1] === "RecipeRest")) && dishYes.length === 0,
  "every Wikidata dish keeps the rest of its recipe unstated, so no dish is Yes on a diet lens (dhokla, papad): " + dishYes.slice(0, 4).join(", "));
const jainL = lens(seed, "Jain");
ok(["Ginger", "Courgette", "Kiwifruit"].every((x) => base.V.of(x, jainL).verdict === "caution") && base.V.of("BasmatiRice", jainL).verdict === "suitable",
  "an imported spice, fruit or vegetable is check first for a Jain, because the source does not say which part or how many seeds: ginger, courgette, kiwi; basmati rice stays Yes");
ok(seed.pages.some((p) => p.id === "Candy" && p.from === "wd20261211") && base.F.under && (base.F.under.FruitGummies || []).includes("Candy"),
  "product types come from Wikidata: fruit gummies are a candy");
// The rules were rewritten for speed: same under and underAny facts as the plain rules of 9 Dec 2026 (e3c36a2)
const PLAIN = ["{ ?x a :Concept } => { ?x :under ?x }.", "{ ?x :typeOf ?y } => { ?x :under ?y }.", "{ ?x :obtainedBy ?y } => { ?x :under ?y }.",
  "{ ?x :classifiedAs ?y } => { ?x :under ?y }.", "{ ?x :under ?y. ?y :under ?z } => { ?x :under ?z }.",
  "{ ?p a :Attribute. ?c ?p ?v. ?x :under ?c } => { ?x ?p ?v }.", "{ ?d :genus ?g; :prop ?p; :value ?v. ?x :under ?g. ?x ?p ?v } => { ?x :classifiedAs ?d }.",
  "{ ?x :under ?y } => { ?x :underAny ?y }.", "{ ?x :madeFrom ?y } => { ?x :underAny ?y }.", "{ ?x :underAny ?y. ?y :underAny ?z } => { ?x :underAny ?z }.",
  "{ ?x :contains ?y. ?y :contains ?z } => { ?x :contains ?z }.", "{ ?r :except ?e. ?x :under ?e } => { ?x :exempt ?r }.",
  "{ ?r :target ?c. ?x :under ?c. ?SCOPE log:notIncludes { ?x :exempt ?r } } => { ?x :hit ?r }.",
  "{ ?r :target ?c; :anyForm :yes. ?x :underAny ?c. ?SCOPE log:notIncludes { ?x :exempt ?r } } => { ?x :hit ?r }.",
  "{ ?r :pairTarget ?c; :with ?w. ?x :under ?c. ?p :contains ?x. ?p :contains ?y. ?y :under ?w } => { ?p :hit ?r }.",
  "{ ?p :mayContain ?y. ?y :hit ?r } => { ?p :mayHit ?r }.", "{ ?x :under ?p. ?p a :Process } => { ?x :obtainedSome :yes }.",
  "{ ?L :decidesByProcess :yes. ?p a :Process. ?x :under ?p. ?SCOPE log:notIncludes { ?L :allows ?p } } => { ?x :notAllowedBy ?L }."].join("\n");
const n3now = Core.toN3(clone());
t = Date.now();
const plainOut = n3now.includes(Core.RULES) ? reasonStream(n3now.split(Core.RULES).join(PLAIN), { proof: false }).closureN3 : "";
const plainMs = Date.now() - t; t = Date.now();
const nowOut = reasonStream(n3now, { proof: false }).closureN3, nowMs = Date.now() - t;
const lineSet = (txt) => new Set(txt.split("\n").map((l) => l.trim()).filter((l) => l && !/ :(up|viaMade) /.test(l)));
const pl = lineSet(plainOut), nw = lineSet(nowOut), diff = [...pl].filter((l) => !nw.has(l)).concat([...nw].filter((l) => !pl.has(l)));
ok(pl.size > 1000 && diff.length === 0, `the rewritten rules derive the same ${nw.size} facts as the plain rules (${nowMs} ms against ${plainMs} ms): ` + diff.slice(0, 3).join(" "));
// A question about one thing reasons over the pages its answer rests on; the verdict must be the same as on everything
t = Date.now();
const sliceMiss = []; let sliced = 0;
seed.pages.filter((p, i) => p.kind === "product" || i % 9 === 0).forEach((p) => {
  const sr = run({ pages: Core.slice(seed.pages, [p.id]), lenses: seed.lenses, sources: seed.sources, defaultSource: seed.defaultSource });
  sliced++;
  seed.lenses.forEach((L) => { const a = base.V.of(p.id, L), b = sr.V.of(p.id, L); if (a.verdict !== b.verdict) sliceMiss.push(p.id + "/" + L.id + " " + a.verdict + " vs " + b.verdict); });
});
ok(sliceMiss.length === 0, `reasoning over one question's pages gives the same verdict as over all ${seed.pages.length}, for ${sliced} concepts on ${seed.lenses.length} lenses (${Math.round((Date.now() - t) / sliced)} ms each): ` + sliceMiss.slice(0, 4).join(", "));
// A name the ontology does not know is read word by word as a dish; "veg" says nothing about what is in it
const cc = NL.resolveThing("chicken curry", seed), vb = NL.resolveThing("veg biryani", seed);
ok(cc.dish && cc.parts.map((x) => x.ids[0]).join() === "Chicken,Curry" && vb.blocked === "veg", "\"chicken curry\" is read as chicken and curry; \"veg biryani\" is not guessed, because veg names nothing");
const ccr = run({ pages: Core.slice(seed.pages.concat(NL.dishPages(cc, "ZzDish", "chicken curry")), ["ZzDish"]), lenses: seed.lenses, sources: seed.sources, defaultSource: seed.defaultSource });
ok(ccr.V.of("ZzDish", vegan).verdict === "not_suitable", "chicken curry is No for a vegan");
// A name on a label that the ontology does not know is read word by word too, so it gets the answer a question gives (tsa#76)
const onLabel = (text, L) => run({ pages: Core.slice(seed.pages.concat(NL.labelPages(NL.readLabel("INGREDIENTS: " + text, NL.makeContext(seed)), "ZzLabel", "This label")), ["ZzLabel"]), lenses: seed.lenses, sources: seed.sources, defaultSource: seed.defaultSource }).V.of("ZzLabel", L).verdict;
const byWords = [["Almond flour, Salt", nut, "not_suitable"], ["Salt. Contains: almond flour", nut, "not_suitable"], ["Salt. May contain: almond flour", lens(seed, "Vegan"), "caution"], ["Salt. Contains: almond flour", lens(seed, "Vegan"), "caution"], ["Salt. Contains: chicken egg powder", lens(seed, "OvoVegetarian"), "caution"], ["Salt. Contains: chicken egg powder", lens(seed, "Vegetarian"), "not_suitable"], ["Salt. Contains: butter fruit", milkFree, "caution"], ["Partially defatted peanut flour, Salt", peanutFree, "not_suitable"], ["Carrot delight, Salt", lens(seed, "Vegetarian"), "caution"], ["Veg almond bits, Salt", nut, "caution"], ["Natural almond flavourings, Salt", nut, "caution"],
  ["Almond flour (blanched), Salt", nut, "not_suitable"], ["Peanut paste (roasted), Salt", peanutFree, "not_suitable"], ["Oat milk (water, oats), Salt", milkFree, "caution"], ["Biscuit (butter, milk) crumbs, Salt", milkFree, "not_suitable"], ["Rice almond crisps, Salt", nut, "not_suitable"], ["Carrot delight, almond delight, Salt", nut, "not_suitable"], ["Crab apple puree, Salt", lens(seed, "Vegan"), "caution"], ["Oat milk concentrate, Salt", milkFree, "caution"], ["Almond milk powder, Salt", lens(seed, "Vegan"), "caution"]].map(([t, L, want]) => [t + " for " + L.short, onLabel(t, L), want]);
// "almond milk": a name that ends in milk, butter, cream, cheese or yogurt after a nut, seed, pulse or cereal can be made from that plant
const plantMilks = "soy milk:Soybean;soya milk:Soybean;almond milk:Almond;oat milk:Oats;rice milk:Rice2;hemp milk:HempSeed;almond butter:Almond;cashew butter:Cashew;coconut cream:Coconut;soya cheese:Soybean;coconut yogurt:Coconut;soy cream cheese:Soybean;almond milk yogurt:Almond;unsweetened almond milk:Almond;soy milk unsweetened:Soybean;oat milk powder:Oats;pea milk:GreenPeas;barley milk:Barley;butter beans:KidneyBeans;milk thistle:Thistle;butter lettuce:Lettuce;crab apple puree:Apple;honey locust gum:;egg plant dip:;kokum butter:;illipe butter:;sal butter:;mango butter:Mango;apple butter:Apple;cream of coconut:Coconut;cream soda:;milk of magnesia:MagnesiumOxideINS530;horse radish sauce:Horseradish;horse chestnut:;lambs lettuce:Lettuce;honey mushroom:Mushroom;soya paneer:Soybean;soya dahi:Soybean;tofu cream cheese:Tofu;makki atta:;butter fruit:Fruit;egg fruit:Fruit;milk mushroom:Mushroom;honey melon:Melon;butter nut squash:;horse mackerel:JackMackerel;fish mint:Mint;oyster plant:;chicken of the woods:;chicken egg powder:Egg1;quail eggs:Egg/Egg1;noodles (chicken) egg:Chicken,Egg1;chicken - egg powder:Chicken,Egg1;soy – milk powder:;coconut – milk:;peanut — butter:;oats – milk:Oats,Milk;almond milk – unsweetened:Almond;biryani (chicken) egg powder:Biryani,Chicken,Egg1;vegetable ghee:Vegetable;vanaspati ghee:HydrogenatedOil;coconut meat:Coconut;jackfruit meat:Jackfruit;soya meat:Soybean;sunflower butter:SunflowerSeed;butter peas:;cream of barley:Barley;butter fruit pulp:Fruit;egg fruit powder:Fruit;green peas paneer:GreenPeas,Paneer;mango milk:Mango,Milk;cream crackers:Cookie;oat milk barista edition:Oats;almond milk calcium fortified:Almond;soy milk concentrate:Soybean;ragi milk:Ragi;ragi atta:Ragi;bajra atta:Bajra;rice atta:Rice2;" +
  "chocolate milk:Chocolate,Milk;milk chocolate:Milk,Chocolate;almond milk chocolate:Almond,Milk,Chocolate;strawberry milk:Strawberry,Milk;garlic butter:Garlic,ButterIng;cow milk:Milk;rice with milk:Rice2,Milk;butter chicken:ButterIng,Chicken;wheat milk bread:Wheat,Milk,Bread;cashew butter masala:Cashew,ButterIng,Spice;corn cheese sandwich:Corn,Cheese;almond butter cookies:Almond,ButterIng,Cookie;buttermilk beans:Buttermilk,KidneyBeans;mixed milk cheese:Milk,Cheese;pepper cheese:Pepper,Cheese;malt milk:Malt,Milk;cereal milk:Cereal,Milk;atta bread:WheatFlour,Bread;free range egg curry:Egg1,Curry;fat free milk drink:SkimmedMilk;butter fruit cake:ButterIng,Fruit,Cake;coconut meat curry:Coconut,Meat,Curry;vegetable soup with ghee:Vegetable,Soup,Ghee;milk mushroom soup:Milk,Mushroom,Soup;chicken egg fried rice:Chicken,Egg1,FriedRice;chicken egg curry:Chicken,Egg1,Curry";
const milkRead = plantMilks.split(";").map((x) => x.split(":")).map(([n, want]) => [n, (NL.resolveThing(n, seed).parts || []).map((p) => p.ids.join("/")).join(), want]);
ok(milkRead.every((x) => x[1] === x[2]), "a name that ends in milk, butter, cream, cheese or yogurt after a nut, seed, pulse or cereal is not read as dairy; after a fruit, a spice or cocoa, or before other words, it is: " + milkRead.map((x) => x[0] + " " + (x[1] || "nothing") + (x[1] === x[2] ? "" : " NOT " + x[2])).join("; "));
const notNamed = ["egg replacer", "milk alternatives", "meat substitutes", "meat substitute", "cheese analogs", "cheese analogues", "plant milk", "not suitable for milk allergy", "almond essence"].map((n) => [n, NL.resolveThing(n, seed)]);
ok(notNamed.every((x) => x[1].unknown && x[1].blocked), "a name that says what it stands in for, or who should not eat it, is not read as that food: " + notNamed.map((x) => x[0] + (x[1].blocked ? " (" + x[1].blocked + ")" : " IS READ AS " + (x[1].parts || []).map((p) => p.text).join(" and "))).join("; "));
const longName = Date.now();
NL.resolveThing("almond " + "zz ".repeat(20000) + "milk", seed);
ok(Date.now() - longName < 3000, "20,000 words with no comma are read in " + (Date.now() - longName) + " ms");
const milkAnswers = [["Soy milk, Salt", lens(seed, "Vegan"), "caution"], ["Almond milk, Salt", nut, "not_suitable"], ["Oat milk, Salt", milkFree, "caution"], ["Almond milk chocolate, Salt", milkFree, "not_suitable"], ["Goat milk, Salt", lens(seed, "Vegan"), "not_suitable"], ["Buttermilk, Salt", lens(seed, "Vegan"), "not_suitable"], ["Salt, traces of milk", milkFree, "caution"], ["Salt, trace amounts of egg", lens(seed, "Vegan"), "caution"], ["Milk crumbs with traces of soy, Salt", milkFree, "not_suitable"]].map(([t, L, want]) => [t + " for " + L.short, onLabel(t, L), want]);
ok(milkAnswers.every((x) => x[1] === x[2]), "a plant milk on a label is check first for a vegan, never Yes, and still No for a nut allergy when it is a nut; traces of milk are check first: " + milkAnswers.map((x) => x[0] + " " + x[1]).join("; "));
ok(byWords.every((x) => x[1] === x[2]), "an unknown name on a label counts as what its words name, never as Yes, and a name with veg in it is not guessed: " + byWords.map((x) => x[0] + " " + x[1]).join("; "));
// Your own lens with an exception inside one kind of product: "I am vegetarian but I eat candies with gelatin"
st = clone();
const exStatement = NL.parseStatement("I am vegetarian but I eat candies with gelatin", NL.makeContext(st));
NL.apply(exStatement, st, { kind: "written", by: "Aaron, in the studio", date: "2026-12-11", at: "2026-12-11 12:18" });
const mineL = lens(st, "Mine"), exc = ((mineL || {}).exceptions || []).find((e) => e.within) || {};
ok(exc.allow === "Gelatin" && exc.within === "Candy" && exc.by === "Aaron, in the studio" && exc.at === "2026-12-11 12:18" && /candies with gelatin/.test(exc.said || ""),
  "an exception records what it allows, inside what, who wrote it, when, and the sentence: " + JSON.stringify(exc));
st.pages.push({ id: "ZzJelly", name: "Test jelly sweets", kind: "product", alt: [], text: "", src: [], facts: [["typeOf", "Candy"], ["contains", "Sugar"], ["contains", "GelatinIng"]] },
  { id: "ZzJellyCake", name: "Test jelly cake", kind: "product", alt: [], text: "", src: [], facts: [["typeOf", "Cake"], ["contains", "GelatinIng"]] });
r = run(st);
const jv = r.V.of("ZzJelly", mineL);
ok(jv.verdict === "suitable" && jv.excepted.some((x) => x.item === "GelatinIng" && x.exception === exc), "a candy with gelatin is Yes on that lens, and the verdict says which exception applied");
ok(r.V.of("ZzJellyCake", mineL).verdict === "not_suitable" && r.V.of("GelatinIng", mineL).verdict === "not_suitable" && r.V.of("ZzJelly", lens(st, "Vegetarian")).verdict === "not_suitable",
  "the exception stays inside candies: a cake with gelatin, gelatin itself, and the published vegetarian lens all stay No");
ok(r.V.of("FruitGummies", mineL).verdict === "not_suitable" && r.V.of("FruitGummies", mineL).excepted.length > 0,
  "fruit gummies stay No on that lens because of the carmine, and still show the gelatin exception");

// tsa#65: an allergen lens never answers Yes. When no rule applies the answer is check first, because finding nothing
// against a food does not prove it is free of the allergen. A lens built on one does the same; diet lenses do not change.
const amaretto = base.V.of("Amaretto", nut);
ok(amaretto.verdict === "caution", "tsa#65: a nut free person asking about amaretto gets check first, never Yes: " + amaretto.verdict);
ok(settleOf(seed, amaretto, "Amaretto", nut).some((s) => /cannot prove/i.test(s)), "tsa#65: and it says that finding nothing does not prove it is safe");
const allergenYes = [];
seed.pages.forEach((p) => eu.forEach((L) => { if (base.V.of(p.id, L).verdict === "suitable") allergenYes.push(p.id + " under " + L.short); }));
ok(allergenYes.length === 0, `tsa#65: no EU allergen lens answers Yes on any of the ${seed.pages.length} entries (${allergenYes.length} Yes, for example ${allergenYes.slice(0, 3).join("; ")})`);
st = clone();
st.lenses.push({ id: "MyNutFree", name: "My nut free", short: "My nut free", base: nut.id, rules: [], published: false });
r = run(st);
ok(r.V.of("Amaretto", lens(st, "MyNutFree")).verdict === "caution", "tsa#65: a lens built on nut free gives check first for amaretto too");
ok(base.V.of("Amaretto", lens(seed, "Vegetarian")).verdict === "suitable", "tsa#65: a diet lens is unchanged: amaretto is still Yes for FSSAI vegetarian (check 1 holds all four against HermiT)");
// The explanation, not only the verdict: an item that is check first only because no rule applies adds no reason, so it
// is not listed as a trace or as a step, and a real reason comes first (PR 24 review).
const lassiNut = base.V.of("Lassi", nut);
ok(lassiNut.verdict === "caution" && lassiNut.mayItems.length === 0, "tsa#65: lassi under nut free lists no trace that is check first only because no rule applies: [" + lassiNut.mayItems.join(", ") + "]");
const abNut = settleOf(seed, base.V.of("AlooBhujia", nut), "AlooBhujia", nut);
ok(/lecithin/i.test(abNut[0] || "") && !abNut.some((s) => /cannot prove/i.test(s)), "tsa#65: aloo bhujia under nut free gives the lecithin rule first, and no line saying nothing was found: " + abNut.length + " lines, first: " + abNut[0]);
st = clone();
st.lenses.push({ id: "LoopA", name: "Loop A", short: "Loop A", base: "LoopB", rules: [], published: false },
  { id: "LoopB", name: "Loop B", short: "Loop B", base: "LoopA", rules: [], published: false });
r = run(st);
ok(r.V.of("Amaretto", lens(st, "LoopA")).verdict === "suitable", "tsa#65: two lenses based on each other stop, and are not taken for allergen lenses");

// tsa#98: a rule or an exception that names a missing entry never applies, and nothing says so. Name every one.
const missingEntries = (st) => {
  const ids = new Set(st.pages.map((p) => p.id));
  return [...new Set(st.lenses.flatMap((L) => [
    ...L.rules.filter((x) => !x.fromBase).flatMap((x) => [[x.effect === "avoid" ? "avoids" : "checks first", x.target],
      ...(x.except || []).map((e) => ["except", e]), ...(x.with || []).map((e) => ["with", e])]),
    ...(L.allows || []).map((e) => ["allows", e]),
    ...(L.exceptions || []).flatMap((e) => [["allows", e.allow], ["allows only inside", e.within]]).filter(([, e]) => e),
    ...Object.keys((!L.base && L.rulings) || {}).map((e) => ["has a ruling on", e]),
  ].filter(([, e]) => !ids.has(e)).map(([how, e]) => `${L.short} ${how} ${e}`)))];
};
const gaps = missingEntries(seed);
ok(gaps.length === 0, "tsa#98: every lens rule and exception names an entry that exists: " + (gaps.map((g) => g + " (no such entry)").join("; ") || "all do"));

// benchmarks#32: what the page itself writes for two lenses. Its own script runs here, up to the answers it does not need.
const studio = (change) => {
  const parts = [...readFileSync(new URL("./index.html", import.meta.url), "utf8").matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const none = () => {}, el = { addEventListener: none, classList: { add: none, toggle: none }, style: {} };
  return new Function("window", "document", "localStorage", "location", "addEventListener", "change", parts[0] + parts[1] + parts[2].slice(0, parts[2].indexOf("function answerIsa(pq)")) +
    "; change(st, OntoNL); index(); R = runReasoner(); return { answer, silent: () => st.pages.filter((p) => ['ingredient', 'page', 'product'].includes(p.kind)).flatMap((p) => st.lenses.filter((L) => { const x = OntoCore.compose(R.V, p.id, [L]).by[0]; return x.v.verdict === 'caution' && !x.caveat && !reasons(R, p.id, L, x.v).length; }).map((L) => p.name + ', ' + L.short)) };")(
    { eyeling: { reasonStream }, addEventListener: none, matchMedia: () => ({ matches: false }) }, { querySelector: () => el, querySelectorAll: () => [], addEventListener: none, getElementById: () => el, body: el }, { getItem: () => null, setItem: none }, { hash: "", search: "" }, none, change);
};
const nutty = studio((st, NL) => {
  st.pages.push({ id: "AlmondLoaf", name: "Almond loaf", kind: "page", alt: [], text: "", src: [], facts: [["typeOf", "Bread"], ["contains", "Almond"], ["contains", "Salt"]] });
  NL.apply(NL.parseStatement("Nutty is nut free but eats bread with almond.", NL.makeContext(st)), st, { kind: "written", by: "check", date: "2026-12-23" });
});
const pageSays = [
  ["Can a vegan and milk free person eat amaretto?", /^Check first\./, "Vegan decides | Vegan | Check first | Amaretto is a type of Not marked vegan by Open Food Facts", "Milk free (EU allergen 7) | Check first | General caveat: I found nothing against Amaretto"],
  ["Can a vegetarian and nut free person eat amaretto?", /^Check first\./, "No rule decides | Vegetarian (FSSAI) | Yes |", "Nut free (EU allergen 8) | Check first | General caveat"],
  ["Can a Jain and nut free person eat almond?", /^No\./, "Nut free decides | Jain (lay) | Yes | No rule of this lens applies"],
  ["Can a Jain and vegan person eat egg?", /^No\./, "Jain and Vegan decide |"],
  ["Can a vegetarian and Jain eat rice?", /^Yes\./, "Every lens agrees |"],
  ["Can a Jain and nut free person eat poha?", /^Check first\./, "Which one did you mean?", "Rice flakes", "Jain Yes, Nut free Check first", "Jain Check first, Nut free Check first"],
  ["Can a Jain and nut free person eat poha, almond?", /^No\./, "Nut free decides", "Jain (lay) | Check first | It contains poha. “poha” can mean"],
  ["Can a vegan and nutty person eat almond loaf?", /^Check first\./, "so it does not count", "General caveat: I found nothing else against Almond loaf"],
  ["Can a vegan and nut free person eat bread?", /^It depends\./, "different answers for a vegan and nut free person", "No for Garlic bread", "Vegan alone: No for 1, Check first for 8, Yes for 1", "Nut free alone: No for 1, Check first for 9"],
  ["Can a vegan and nut free person eat tree nut?", /^No\./, "every one gets the same answer", "Vegan alone: Yes for", "Nut free alone: No for"],
  ["Can a vegetarian and fish free person eat plant ingredient?", /^Check first\./, "every one gets the same answer for a vegetarian and fish free person"],
  // butter is a kind of Butter (kind), so there is nothing to choose between; the other senses are asked about by names that differ
  ["Can a vegetarian and nut free person eat butters?", /^Check first\./, "Nut free (EU allergen 8) | Check first | General caveat", "though not from every lens"],
  ["Can a nut free and milk free person eat gelatins, salt?", /^Check first\./, "Nut free and Milk free decide", "Nut free (EU allergen 8) | Check first | It contains gelatins."],
  ["Can a nut free and Jain person eat burdock?", /^Check first\./, "Jain decides", "Jain says check first for Plant food not reviewed for Jain rules", "Jain is careful with"],
].map(([q, start, ...texts]) => { const t = nutty.answer(q).replace(/<details[\s\S]*?<\/details>/g, "").replace(/<\/(th|td|caption)>/g, " | ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/ ([.,?:”])/g, "$1").replace(/“ /g, "“").trim().replace(/^I read this as.*?\? /, ""); return [q, start.test(t) ? texts.filter((x) => !t.includes(x)) : ["starts " + t.slice(0, 40)], t]; });
ok(pageSays.every((x) => !x[1].length), "the page, for two lenses: each lens shows its own reason, the caption names who decides, a word with two senses is asked about: " + pageSays.map((x) => x[0] + (x[1].length ? " MISSING " + x[1].join(" / ") + " IN " + x[2].slice(0, 420) : " ok")).join("; "));
const bothSteps = (nutty.answer("Can a nut free and milk free person eat gelatins, salt?").match(/<details[\s\S]*?<\/details>/g) || []).join(" ");
ok(["AllergenNuts", "AllergenMilk"].every((L) => bothSteps.includes(`:lens :${L};`)), "the steps shown cover every lens that decides, not only the first");
const quiet = nutty.silent();
ok(!quiet.length, "the page has a reason to show for every check first of every lens that is not a general caveat: " + (quiet.slice(0, 5).join("; ") || "all"));
// tsa#89: verdict.mjs answers a name without the page. Expected values are what onto.talkingdb.io showed on 23 December 2026
// (version 2.6): No, Yes, or anything else ("Check first", "It depends", "I do not know"), which is caution.
const script = await import("./verdict.mjs");
const shown = { "Soy free": ["soy lecithin No"], Vegan: ["honey No", "oat flour Yes", "amaretto Check", "zzmystery Unknown", "chicken curry No", "potato, salt Yes", "turmeric powder Yes", "meat No"],
  Jain: ["aloo bhujia No", "burdock Check", "curd Yes", "potato No", "ginger garlic paste No"], "Strict Jain": ["guava drink No"], Vegetarian: ["xanthan gum Yes", "bread Depends", "gelatin No", "rennet Check"],
  "Nut free": ["hazelnut No", "amaretto Check"], "Gluten free": ["whole wheat flour No"], "Milk free": ["ghee No", "skimmed milk powder, sugar No"] }; // the last was Check first on 2.6; its words are read since tdb-symbolic-ai#76
const given = Object.entries(shown).flatMap(([L, list]) => script.ask(seed, L, list.map((x) => x.replace(/ \w+$/, ""))).map((a, i) => ({ ...a, want: { No: "not_suitable", Yes: "suitable" }[list[i].split(" ").pop()] || "caution" })));
ok(given.length === 24 && given.every((a) => a.verdict === a.want), "tsa#89: the script gives the page's answer for 24 names: " + given.map((a) => `${a.name}, ${a.lens} ${a.verdict}${a.verdict === a.want ? "" : " NOT " + a.want}`).join("; "));
ok(given.filter((a) => a.verdict === "not_suitable").every((a) => a.sources.length && a.sources.every((u) => /^https:/.test(u)) && a.why), "tsa#89: every not suitable answer names its rule and links a source");
ok(JSON.stringify(given[0]) === JSON.stringify({ name: "soy lecithin", matched: "SoyLecithin", lens: "AllergenSoybeans", verdict: "not_suitable", why: "Soy free avoids Soybean", steps: ["Soy lecithin (INS 322, soy) is made from Soybean", "Soy free avoids Soybean"], sources: ["https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02011R1169-20180101"], want: "not_suitable" }), "tsa#89: soy lecithin under soy free gives the answer the story asks for: " + JSON.stringify(given[0]));

const said89 = (L, name, s = seed) => script.ask(s, L, [name])[0], untouched = script.loadSeed(), was89 = JSON.stringify(untouched);
said89("Pollotarian", "chicken", untouched);
const curdNo = said89("Strict Jain", "chickpea flour, curd, onion"), ragout = clone();
ok(curdNo.verdict === "not_suitable" && !JSON.stringify(curdNo).includes("careful") && curdNo.steps[0].endsWith("contains Onion"), "tsa#89: a No cites only the rule that says No, not a caution rule beside it: " + curdNo.steps.join("; "));
ok(JSON.stringify(untouched) === was89, "tsa#89: asking changes nothing in the ontology it was given");
const poha89 = said89("Jain", "poha"), curry89 = said89("Vegan", "chicken curry"), pair89 = said89("Strict Jain", "chickpea flour, curd"), lec89 = said89("Vegetarian", "E322"), pol89 = said89("Pollotarian", "chicken");
ok(poha89.verdict === "caution" && poha89.matched.length === 2 && /can mean .* or .*, and they get different answers/.test(poha89.why), "tsa#89: a word with two meanings that differ is check first and names both: " + poha89.why);
ok(curry89.steps[0] === "chicken curry contains Chicken" && curry89.steps.length > 2, "tsa#89: the steps go through what the food contains: " + curry89.steps.join("; "));
ok(pair89.verdict === "caution" && / together with /.test(pair89.steps.at(-1)) && pair89.steps.length > 2, "tsa#89: a rule about two foods together says so, and names both: " + pair89.steps.join("; "));
ok(given.concat(poha89, pair89, lec89, pol89).every((a) => a.why) && lec89.why.includes(/careful with (.*)$/.exec(lec89.steps.at(-1))[1]), "tsa#89: every answer has a reason, and a check first gives the reason its steps lead to: " + lec89.why);
ok(pol89.verdict === "suitable" && pol89.why === "Pollotarian also eats Poultry", "tsa#89: a food the lens allows says so: " + pol89.why);
ragout.lenses.find((L) => L.short === "Vegan").rules.forEach((r) => { r.sources = ["https://example.org/rule"]; });
ok(said89("Vegan", "honey", ragout).sources.join() === "https://example.org/rule", "tsa#89: the sources are those of the rule that decided, not of the lens");
// run as a command, straight and through a linked folder: an answer or an error, never silence with exit 0
const { spawnSync } = await import("child_process"), { symlinkSync, unlinkSync } = await import("fs"), { fileURLToPath } = await import("url");
const here89 = fileURLToPath(new URL(".", import.meta.url)), link89 = here89 + "zz-link-" + process.pid;
const run89 = (dir, ...args) => { const r = spawnSync(process.execPath, [dir + "/verdict.mjs", ...args], { encoding: "utf8" }); return [r.status, r.stdout.trim(), r.stderr.trim()]; };
symlinkSync(here89, link89, "junction");
let direct89, linked89;
try { direct89 = run89(here89, "Vegan", "honey", "poha"); linked89 = run89(link89, "Vegan", "honey", "poha"); } finally { unlinkSync(link89); }
ok(direct89[0] === 0 && direct89[1].split("\n").map((x) => JSON.parse(x).name).join() === "honey,poha" && linked89.join() === direct89.join(), "tsa#89: as a command it prints one JSON line per name, through a linked folder too: exit " + direct89[0] + " and " + linked89[0]);
const wrong89 = [run89(here89, "Vegann", "honey"), run89(here89, "Vegan")];
ok(wrong89.every((r) => r[0] === 1 && !r[1] && r[2]), "tsa#89: an unknown lens or no name is an error, exit 1, with a message: " + wrong89.map((r) => r[2].slice(0, 40)).join(" / "));

// tsa#67: one lens as a file, one row per name, every step with where it was read
const fileNames = ["Whey protein concentrate", "ghee", "butter", "cheese", "curd", "paneer", "goat milk", "milk powder", "casein", "paneer tikka", "gulab jamun", "zzmystery", "rice", "soy lecithin"];
const lensRows = script.lensFile(seed, 1, "Milk free", fileNames), again67 = script.lensFile(seed, 1, "Milk free", fileNames), noRows = lensRows.rows.filter((r) => r.verdict === "not_suitable");
ok(lensRows.rows.length === fileNames.length && lensRows.rows.every((r, i) => r.name === fileNames[i] && r.why), "tsa#67: the lens file has one row per name, each with its reason: " + lensRows.rows.map((r) => r.name + " " + r.verdict).join("; "));
ok(lensRows.rows[11].verdict === "caution" && lensRows.rows[11].why === "“zzmystery” is not in the ontology", "tsa#67: a name the ontology lacks is caution in the file, never suitable");
ok(noRows.length >= 10 && noRows.every((r) => r.steps.length > 1 && r.steps.every((x) => x.sources.length && x.sources.every((o) => o.by || o.url)) && /^https:/.test(r.steps.at(-1).sources[0].url)), `tsa#67: each step of the ${noRows.length} not suitable rows names where it was read, and the rule links the law`);
ok(JSON.stringify(lensRows) === JSON.stringify(again67) && lensRows.fileVersion === "1" && lensRows.ontologyVersion === seed.version, "tsa#67: the same names give the same file, with its own version and the ontology's");
// where each step was read: never the ontology for what the caller typed, never nothing when the page shows a source
const file67 = (lens, ...names) => script.lensFile(seed, 2, lens, names).rows, by67 = (step) => step.sources.map((o) => o.by).join(", ");
const [typed67, dish67, tart67] = file67("Milk free", "potato, milk", "chicken curry", "Tartrazine"), [may67] = file67("Milk free", "water, zzmystery. May contain milk."), [rad67] = file67("Jain", "radish"), [egg67, gel67] = file67("Vegetarian", "egg", "gelatin"), [fish67] = file67("Fish free", "fish");
ok(by67(typed67.steps[0]) === "read from the name given" && by67(dish67.steps[0]) === "read from the name given", "tsa#67: what a name lists is said to come from the name, not from the ontology: " + typed67.steps[0].says + ", " + by67(typed67.steps[0]));
ok(by67(tart67.steps.at(-1)) === "TalkingDB, a rule for the EU allergen lenses" || /TalkingDB/.test(by67(tart67.steps.at(-1))), "tsa#67: a rule without a link names who wrote it: " + tart67.steps.at(-1).says + ", " + by67(tart67.steps.at(-1)));
ok(rad67.steps.some((x) => / counts as /.test(x.says)) && rad67.steps.every((x) => x.sources.length), "tsa#67: a step the reasoner worked out names the definition and the fact it used: " + rad67.steps.map((x) => x.says + " (" + x.sources.length + ")").join("; "));
ok(egg67.steps.at(-1).why === "Eggs are non veg." && egg67.steps.every((x) => x.sources.every((o) => o.by !== x.why)), "tsa#67: the reason for a rule is its own field, not an author: " + JSON.stringify(egg67.steps.at(-1)).slice(0, 200));
ok([gel67, fish67].every((r) => r.verdict === "not_suitable" && r.steps.length && r.steps.some((x) => x.sources.length)), "tsa#67: a group that is a No gives the rules that decided: " + fish67.steps.map((x) => x.says).join("; "));
ok(may67.steps.some((x) => / may contain Milk$/.test(x.says)) && /[Mm]ay contain/.test(may67.why), "tsa#67: a trace on a label is one of the steps, as in the reason: " + may67.steps.map((x) => x.says).join("; ") + " / " + may67.why);
const { writeFileSync, mkdtempSync } = await import("fs"), { tmpdir } = await import("os"), { join } = await import("path");
const dir67 = mkdtempSync(join(tmpdir(), "lens-file-")), put67 = (n, data) => { const f = join(dir67, n); writeFileSync(f, data); return f; };
const good67 = put67("good.txt", "\ufeffghee\rmilk\r\nconstructor\n\n"), wide67 = put67("wide.txt", Buffer.from("\ufeffghee\r\nmilk\r\n", "utf16le")), latin67 = put67("latin.txt", Buffer.from("cr\u00e8me fra\u00eeche\n", "latin1"));
const runs67 = [["1", good67], ["1", wide67], ["1", latin67], ["", good67], ["not a version", good67], ["1", good67, good67]].map(([v, ...f]) => run89(here89, "--file", v, "Milk free", ...f));
ok(runs67[0][0] === 0 && JSON.parse(runs67[0][1]).rows.map((r) => r.name + " " + r.verdict).join() === "ghee not_suitable,milk not_suitable,constructor caution", "tsa#67: any line ending is read, and no name stops the list: " + runs67[0][2]);
ok(runs67.slice(1).every((r) => r[0] === 1 && !r[1] && r[2]), "tsa#67: a list that is not UTF-8, a version that is no number and a second list are errors, not rows: " + runs67.slice(1).map((r) => r[0] + " " + r[2].slice(0, 60)).join("; "));
const loop67 = clone(); ["Zz sauce contains zz mix.", "Zz sauce contains zz fat.", "Zz fat contains butter.", "Zz mix contains zz sauce."].forEach((x) => NL.apply(NL.parseStatement(x, NL.makeContext(loop67)), loop67, { kind: "written", by: "check", date: "2026-12-24" }));
const own67 = [[defined, "zorb"], [defined, "toffee crunch"], [loop67, "zz sauce"]].map(([s, n]) => { try { const r = script.lensFile(s, 2, "Vegan", [n]).rows[0]; return n + " " + r.verdict + " " + r.steps.length; } catch (e) { return n + " " + e.message; } });
ok(own67.every((x) => / not_suitable [1-9]/.test(x)), "tsa#67: a defined food answers from its own facts too, and two things that contain each other do not hang it: " + own67.join("; "));
const told67 = script.lensFile(loop67, 2, "Vegan", ["zz sauce"]).rows[0].steps.filter((x) => / contains /.test(x.says)).map((x) => x.says), group67 = script.lensFile(seed, 2, "Vegetarian", ["anantkay"]).rows[0];
ok(told67.length && told67.every((x) => { const [a, b] = x.split(" contains "), at = (n) => loop67.pages.find((p) => p.name.toLowerCase() === n.toLowerCase()); return at(a).facts.some((f) => f[0] === "contains" && f[1] === at(b).id); }) && group67.verdict === "suitable", "tsa#67: every step of a loop is a fact on record, and a published group keeps the answer of its members: " + told67.join("; ") + "; anantkay for a vegetarian " + group67.verdict);
const [biscuit67] = file67("Vegetarian", "biscuit"), [biscuitVegan] = file67("Vegan", "biscuit");
ok(biscuitVegan.verdict === "caution" && biscuit67.verdict === "caution" && /What is in Biscuit is not on record/.test(biscuit67.why), "tsa#67: one biscuit on record does not answer for every biscuit: " + biscuit67.verdict + ", " + biscuit67.why);

// what the caller typed is only the item; what that item contains is a step of its own, cited from the ontology
const deep67 = script.lensFile(seed, "1", "Vegan", ["rice, garlic bread", "aloo bhujia, salt", "rice, salt. May contain zzthing."]).rows;
ok(deep67.slice(0, 2).every((r) => by67(r.steps[0]) === "read from the name given" && / contains (?:Garlic bread|Aloo bhujia)/i.test(r.steps[0].says) && r.steps[1].sources.length && by67(r.steps[1]) !== "read from the name given"), "tsa#67: a recipe's contents are cited from the ontology, not from the name: " + deep67.slice(0, 2).map((r) => r.steps.slice(0, 2).map((x) => x.says + ", " + by67(x)).join(" / ")).join("; "));
ok(deep67[2].steps.length === 1 && /may contain zzthing$/.test(deep67[2].steps[0].says), "tsa#67: a trace the ontology does not know is a step too: " + deep67[2].steps.map((x) => x.says).join("; "));
// 13) The page is one file: it must carry the same core, language layer and seed as the files checked above
const { build } = await import("./inline.mjs");
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
ok(build(page) === page, "index.html carries the current onto-core.js, onto-nl.js and ontology-seed.json (run node inline.mjs)");

process.exit(failed ? 1 : 0);
