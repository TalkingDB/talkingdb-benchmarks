// The answers the page gives, one group of checks for each issue. A minute, where check_ontology.mjs takes several.
//   node check_answers.mjs   (exit 1 on any failure; npm test runs it after check_ontology.mjs)
import { createRequire } from "module";
import { readFileSync } from "fs";
import { gunzipSync } from "zlib";
import { openPage } from "./page.mjs";
const require = createRequire(import.meta.url), Core = require("./onto-core.js"), NL = require("./onto-nl.js"), { reasonStream } = require("eyeling");

let failed = 0;
const ok = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); if (!cond) failed++; };
const word = (a) => (/\b(No|Yes|Check first|It depends)\. /.exec(a.split("I read this as").pop()) || [])[1] || "none";
const rows = (xs) => xs.map(([q, , , a]) => `${JSON.stringify(q)} ${word(a)}`).join("; ");
const holds = (xs, msg) => { const bad = xs.filter(([, want, says, a]) => word(a) !== want || (says && !says.test(a))); ok(!bad.length, msg + ": " + (bad.map(([q, want, , a]) => `WRONG ${JSON.stringify(q)}, want ${want}, got ${a.slice(0, 260)}`).join("; ") || rows(xs))); };
const published = openPage();

// benchmarks#48: a claim the label itself turns down, with a cross or with "no", is never passed over
const label = (line, who = "a vegan") => { published.answer("Ingredients: potato, salt.\n" + line); return published.answer(`Can ${who} eat this label?`); };
const notVegan = /The label says it is not vegan: “/, notDairyFree = /The label says it is not dairy free: “/;
holds([["Vegan ❌ Vegetarian ✅", "Check first", notVegan], ["Dairy free ❌", "Check first", notDairyFree], ["Vegan: No", "Check first", notVegan],
  ["Vegan ✅", "Yes"], ["Plastic free ❌", "Yes"], ["✅ Vegan ❌ Plastic free", "Yes"], ["Plastic free ❌ Vegan ✅", "Yes"], ["❌ No dairy", "Yes"],
  ["❌ Vegan ✅ Vegetarian", "Check first", notVegan], ["Vegan\n❌\nVegetarian\n✅", "Check first", notVegan], ["Suitable for vegans ✘", "Check first", notVegan], ["Vegan ✖️", "Check first", notVegan], ["Vegan | ×", "Check first", notVegan], ["6 × 50 g", "Yes"],
  ["Gluten free ✅ Dairy-free ✗", "Check first", notDairyFree], ["Free from dairy 🚫", "Check first", notDairyFree], ["Dairy free: No", "Check first", notDairyFree], ["Gluten free: No added sugar", "Yes"]].map(([l, w, s]) => [l, w, s, label(l)]),
  "a claim the label turns down is Check first and is named, and one it keeps changes nothing");

// benchmarks#49: a food holds what its group holds, and a group nobody wrote anything about proves nothing
const wrote = (lines) => { const p = openPage(); p.write(lines); return p; };
const thandai = "Thandai contains milk.\nKesar thandai is a type of thandai.", keema = "Keema is a type of minced meat.", blankMeat = /nothing is known about Minced meat/i;
const drink = wrote(thandai), meat = wrote(keema), salted = wrote(keema + "\nKeema contains salt."), milky = wrote("Zorbo is a beverage that contains milk."), mild = wrote(thandai + "\nMild kesar thandai is a type of kesar thandai."), told = wrote(keema + "\nKeema contains salt.\nMinced meat is a type of meat."), tagged = wrote("Potato is a type of my shopping list.");
const q49 = (p, q, want, says) => [q, want, says, p.answer(q)];
holds([q49(drink, "Can a vegan eat thandai?", "No"), q49(drink, "Can a vegan eat kesar thandai?", "No", /is a type of Thandai\s*, which contains Milk/i), q49(milky, "Can a vegan eat zorbo?", "No", /not for a vegan\. It contains Milk/), q49(mild, "Can a vegan eat mild kesar thandai?", "No", /is a type of Thandai\s*, which contains Milk/i),
  q49(meat, "Can a vegan eat keema?", "Check first", blankMeat), q49(salted, "Can a vegetarian eat keema?", "Check first", blankMeat), ...["a Jain", "a strict Jain", "a pescatarian", "a milk free person", "a vegan with honey"].map((w) => q49(salted, `Can ${w} eat keema?`, "Check first", blankMeat)),
  q49(told, "Can a vegetarian eat keema?", "Check first", /How Keema is obtained/i), q49(tagged, "Can a vegan eat potato?", "Yes")],
  "a food answers from what its group contains, and one under a group with no facts is Check first with the name of the group");

// benchmarks#50: a fat whose plant is not stated can be any plant's, so it is never Yes for who avoids one of them
const noPalm = wrote("I do not eat palm oil."), noSesame = wrote("I do not eat sesame."), noRice = wrote("I do not eat rice."), palmBut = wrote("I do not eat palm oil except vegetable fat."), whichPlant = /does not say which plant/i;
const q50 = (p, food, want, says) => q49(p, `Can I eat ${food}?`, want, says);
holds(["rice, salt, vegetable fat", "rice, salt, hydrogenated vegetable oil", "partially hydrogenated vegetable oil", "fully hydrogenated vegetable oil", "vegetable shortening", "shortening", "margarine", "fat", "cocoa butter substitute", "industrial trans fat"].map((f) => q50(noPalm, f, "Check first", whichPlant)).concat([
  q50(noPalm, "rice, salt, vegetable oil", "Check first"), ...["sunflower oil", "coconut oil", "cocoa butter", "rice"].map((f) => q50(noPalm, f, "Yes")), q50(noPalm, "fish oil", "Check first", /has “oil” in it/), q50(noPalm, "palm oil", "No"), q50(noPalm, "vanaspati", "Check first"),
  q50(noSesame, "vegetable fat", "Check first", /Sesame oil/), q50(noRice, "vegetable fat", "Check first", /Rice bran oil/), q50(palmBut, "vegetable fat", "Yes"), q49(published, "Can a Jain eat vegetable fat?", "Yes")]),
  "a fat with no plant stated is Check first for who avoids an oil it can be, and an oil that names its plant is not");

// benchmarks#45: a definition in one sentence gets, for every lens, the answer of its two sentences, and for the same reason
const defined = [["beverage", "contains milk", "Check first", /nothing is known about Beverage/i], ["vegetable", "contains salt", "Check first", /How Zorbo\w+ is obtained/], ["dish", "contains milk", "Yes"], ["dish", "contains chicken", "No"], ["thandai", "contains sugar", "Yes"],
  ["vegetable", "grows underground", "Check first"], ["candy", "is made from gelatin", "Check first"], ["beverage", "is obtained by slaughter", "No"], ["candy", "contains milk", "Yes"]].map((x, i) => [`Zorbo${"abcdefghi"[i]}`, ...x]);
const [inOne, inTwo] = [(n, g, part) => `${n} is a ${g} that ${part}.`, (n, g, part) => `${n} is a ${g}.\n${n} ${part}.`].map((say) => {
  const p = wrote("Thandai contains milk.\n" + defined.map(([n, g, part]) => say(n, g, part)).join("\n")), s = p.saved(), V = Core.verdicts(s, Core.parse(reasonStream(Core.toN3(s), { proof: false }).closureN3));
  return { asked: defined.map(([n, , , want, says], i) => q49(p, `Can a vegetarian eat ${n}?`, want, says)), jain: word(p.answer("Can a Jain eat zorboi?")), by: defined.map(([n]) => s.lenses.map((L) => { const id = s.pages.find((x) => x.name === n).id, v = V.of(id, L); return [n, L.short, v.verdict, ...Core.settle(s, v, id, L)].join(" "); })) };
});
const unlike = inOne.by.flatMap((xs, i) => xs.filter((x, k) => x !== inTwo.by[i][k]).map((x) => `${x} BUT ${inTwo.by[i][inOne.by[i].indexOf(x)]}`));
ok(!unlike.length, `a definition gets the answer and the reason of its two sentences, ${defined.length} foods under ${inOne.by[0].length} lenses: ${unlike.length} differ. ${unlike.slice(0, 6).join("; ")}`);
// the one difference left: the definition also collects candy coated chocolates, a No for a Jain, and the page never says Yes over a No in its group
ok(inOne.jain === "No" && inTwo.jain === "Yes", `a definition that collects a food with a No keeps that No on the page, and its two sentences collect nothing: ${inOne.jain}, ${inTwo.jain}`);
holds([...inOne.asked, ...inTwo.asked], "the page answers a definition and its two sentences alike: " + defined.map((x) => `${x[0]} is a ${x[1]} that ${x[2]}`).join(", "));

// benchmarks#46: what a diet eats is the products it can eat, not its list of what it does not eat
const eats = ["What do vegans eat?", "What can a vegan eat?", "Which products are for a vegan?"].map((q) => published.answer(q)), eatsNot = published.answer("What do vegans not eat?");
const now = JSON.parse(readFileSync(new URL("./ontology-seed.json", import.meta.url), "utf8")), nowV = Core.verdicts(now, Core.parse(reasonStream(Core.toN3(now), { proof: false }).closureN3)), veganLens = now.lenses.find((L) => L.id === "Vegan");
const prods = now.pages.filter((p) => p.facts.some((f) => f[0] === "contains")), of = (v) => prods.filter((p) => nowV.of(p.id, veganLens).verdict === v).map((p) => p.name), can = of("suitable");
ok(can.length > 3 && eats.every((a) => a === eats[0]) && eats[0].startsWith(`I read this as: which products can a vegan eat? ${can.length} of ${prods.length}. Yes for ${can.slice(0, 3).join(" , ")} , and ${can.length - 3} more.`) && can.every((n) => eats[0].includes(n)) && eats[0].includes(`${of("caution").length} are Check first : the label or the maker settles them.`),
  "what vegans eat, in three wordings, names every product with Yes and counts the Check first ones: " + [...new Set(eats)].map((a) => a.slice(0, 700)).join(" / "));
ok(["What do vegans not eat?", "What can't a vegan eat?", "What do vegans avoid?"].every((q) => published.answer(q) === eatsNot) && /what does a vegan not eat\? 1 rules\. Vegan does not eat Animal ingredient/.test(eatsNot), "what vegans do not eat keeps its answer: " + eatsNot.slice(0, 160));
const other46 = [["What does a Jain eat?", /which products can a Jain eat/], ["Which products are nut free?", /\? 0 of \d+\. Yes for none/], ["What can a vegan not eat?", /what does a vegan not eat/i], ["Which products are not for a vegan?", /which products are not for a vegan/], ["What contains garlic?", /what contains garlic/i], ["What do vegans never eat?", /^(?!.*can a vegan eat)/]].map(([q, r]) => [q, r, published.answer(q)]);
ok(other46.every(([, r, a]) => r.test(a)), "the questions next to it are read as they say: " + other46.map(([q, r, a]) => `${q} ${r.test(a) ? "ok" : "WRONG " + a.slice(0, 160)}`).join("; "));

// benchmarks#37: Open Food Facts files rapeseed under root vegetables. It is a seed, and the import says so when it runs again
const { build } = await import("./expand.mjs"), snap = JSON.parse(readFileSync(new URL("./imports/expand-2026-12-11.json", import.meta.url), "utf8"));
const seedOf = (s) => s.pages.find((p) => p.id === "Rapeseed").facts.map((f) => f.slice(0, 2).join(" ")).sort().join(", "), isSeed = "obtainedBy PlantHarvest, typeOf Seed";
const before = JSON.parse(gunzipSync(readFileSync(new URL("./fixtures/seed-2.4.json.gz", import.meta.url)))), imported = [now, before].map((s) => seedOf(build(s, snap).st));
ok(seedOf(now) === isSeed && imported.every((x) => x === isSeed), `rapeseed is a seed, and stays one when the import runs again: ${seedOf(now)} / ${imported.join(" / ")}`);
holds([["Can a Jain eat rapeseed?", "Yes"], ["Can a strict Jain eat rapeseed?", "Yes"], ["Can a Jain eat rutabaga?", "No"], ["Can a Jain eat sugar beet?", "No"], ["Can a Jain eat turnip?", "No"], ["Can a vegan eat rapeseed?", "Yes"], ["Can a Jain eat rapeseed oil?", "Yes"], ["Can a vegetarian eat rapeseed?", "Yes"]].map(([q, w]) => q49(published, q, w)),
  "no root vegetable rule applies to rapeseed, and the roots keep theirs");
const oldCopy = JSON.parse(gunzipSync(readFileSync(new URL("./fixtures/seed-2.6.json.gz", import.meta.url)))); oldCopy.log = [];
holds([q49(openPage(oldCopy), "Can a Jain eat rapeseed?", "Yes")], "a copy a visitor saved before the correction gets it too");

// benchmarks#47: a verb of its own. A wear rule answers wear questions only, a lens without one has no answer, and no eat answer moves
const WEAR = "Jain does not wear leather.", all = (s) => { const v = Core.verdicts(s, Core.parse(reasonStream(Core.toN3(s), { proof: false }).closureN3)); return JSON.stringify(now.pages.map((p) => s.lenses.map((L) => v.of(p.id, L).verdict))); };
const dress = openPage(); dress.write(WEAR); dress.write("Suede is a type of leather.\nJain does not wear honey.\nJain does not wear wool.\nVegetarian does not wear potato.");
const wears = [["Can a Jain wear leather?", /^I read this as: can a Jain wear leather\? No\. Jain does not wear Leather \. Written by you, in the studio\.$/], ["Can a Jain wear suede?", /\? No\. Suede is a type of Leather \. Jain does not wear Leather \. Written by you/],
  ["Can a vegan wear leather?", /\? I have no rule for that\. Vegan has no rule about what to wear/], ["Can a Jain wear cotton?", /I do not know “cotton” yet/], ["Can a Jain wear salt?", /\? I have no rule for that\. Nothing written says Jain does not wear Salt/],
  ["Can I wear leather?", /\? I have no rule for that\./], ["Can a Jain eat leather?", /\? Check first\./], ["Can a Jain eat honey?", /\? No\. .*does not eat Honey/], ["Can a vegetarian eat potato?", /\? Yes\./]].map(([q, want]) => { const a = dress.answer(q); return [want.test(a) && !(/ wear /.test(q) && / Yes\. /.test(a)), q, a]; });
ok(wears.every((x) => x[0]), "a wear question is answered from the wear rules only, and never with Yes: " + wears.map((x) => (x[0] ? "" : "WRONG ") + `"${x[1]}" ` + x[2].slice(0, 230)).join("; "));
const dressed = dress.saved(), kept = dressed.lenses.find((L) => L.id === "Jain").rules.filter((r) => r.verb).length;
ok(kept === 3 && all(dressed) === all(now), `with ${kept} wear rules for a Jain, all ${now.pages.length * now.lenses.length} eat answers stay as they were`);
dress.write("Jain does not eat leather."); dress.write("Jain allows leather."); // the same thing under both verbs: neither rule replaces the other
const both = [dress.answer("Can a Jain wear leather?"), dress.answer("Can a Jain eat leather?")];
ok(/ No\. Jain does not wear Leather/.test(both[0]) && !/ No\. /.test(both[1]), "a rule about eating leaves the wear rule alone: " + both.map((a) => a.slice(0, 160)).join(" / "));
ok(/:RJainx\d+ :verb "wear"; :ofLens :Jain; :target :Leather\./.test(Core.toN3(dressed, { prov: true })) && !/:verb /.test(Core.toN3(dressed)), "the download carries the wear rules, and the eat questions run without them");
const own47 = NL.parseStatement("I do not wear leather.", NL.makeContext(now)); ok(!own47.ok && /by its name/.test(own47.hint), "a wear rule of your own is handed back, never read as eating: " + own47.hint);

process.exit(failed ? 1 : 0);
