// The answers the page gives, one group of checks for each issue. A minute, where check_ontology.mjs takes several.
//   node check_answers.mjs   (exit 1 on any failure; npm test runs it after check_ontology.mjs)
import { openPage } from "./page.mjs";

let failed = 0;
const ok = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); if (!cond) failed++; };
const word = (a) => (/\b(No|Yes|Check first|It depends)\. /.exec(a) || [])[1] || "none";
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
const drink = wrote(thandai), meat = wrote(keema), salted = wrote(keema + "\nKeema contains salt."), mild = wrote(thandai + "\nMild kesar thandai is a type of kesar thandai."), told = wrote(keema + "\nKeema contains salt.\nMinced meat is a type of meat."), tagged = wrote("Potato is a type of my shopping list.");
const q49 = (p, q, want, says) => [q, want, says, p.answer(q)];
holds([q49(drink, "Can a vegan eat thandai?", "No"), q49(drink, "Can a vegan eat kesar thandai?", "No", /is a type of Thandai\s*, which contains Milk/i), q49(mild, "Can a vegan eat mild kesar thandai?", "No", /is a type of Thandai\s*, which contains Milk/i),
  q49(meat, "Can a vegan eat keema?", "Check first", blankMeat), q49(salted, "Can a vegetarian eat keema?", "Check first", blankMeat), ...["a Jain", "a strict Jain", "a pescatarian", "a milk free person", "a vegan with honey"].map((w) => q49(salted, `Can ${w} eat keema?`, "Check first", blankMeat)),
  q49(told, "Can a vegetarian eat keema?", "Check first", /How Keema is obtained/i), q49(tagged, "Can a vegan eat potato?", "Yes")],
  "a food answers from what its group contains, and one under a group with no facts is Check first with the name of the group");

process.exit(failed ? 1 : 0);
