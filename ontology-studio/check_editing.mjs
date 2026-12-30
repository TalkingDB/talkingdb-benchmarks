// Checks what a person can change in the ontology studio, on the page's own script: other names, definitions and concepts.
// Every change keeps its source, can be undone, and is still there after the page is loaded again.
// Run: npm test, or this file alone: node check_editing.mjs, or one story: node check_editing.mjs 27   (exit 1 on any failure)
import { createRequire } from "module";
import { readFileSync } from "fs";
import { gunzipSync } from "zlib";
import { openPage } from "./page.mjs";
const NL = createRequire(import.meta.url)("./onto-nl.js");

const seed = JSON.parse(readFileSync(new URL("./ontology-seed.json", import.meta.url), "utf8"));
let failed = 0;
const ok = (cond, msg) => { console.log((cond ? "ok   " : "FAIL ") + msg); if (!cond) failed++; };
const pageOf = (st, id) => st.pages.find((p) => p.id === id);
const finds = (st, name) => NL.makeContext(st).senses(name).join();

const today = new Date().toISOString().slice(0, 10), mine = "written by you, in the studio";
// the other names a concept page lists, each with its source
const namesOf = (p, id) => (/Other names (.*?) (?:Worked out by the reasoner|What each lens says|Sources) /.exec(p.show("c=" + id)) || [])[1] || "";
// which Remove button of the page, by the name beside it
const at = (p, id, name) => ({ index: String(((pageOf(p.saved() || seed, id) || {}).alt || []).indexOf(name)) });
// what an earlier version of the studio saved
const old = (v) => ({ ...JSON.parse(gunzipSync(readFileSync(new URL(`./fixtures/seed-${v}.json.gz`, import.meta.url)))), log: [] });
// a seed that brings something new, as each batch of accepted proposals does, does not bring the name back
const later = (s) => { const c = JSON.parse(JSON.stringify(s)); delete c.accepted[Object.keys(c.accepted)[0]]; return openPage(c); };
const part = (n, check) => { if (!process.argv[2] || process.argv[2] === String(n)) check(); };

// benchmarks#25: a name points at one concept
part(25, () => {
  const p25 = openPage(), taken = p25.reads("Onion is also called aloo");
  ok(/Refused\. .aloo. is already a name of Potato/.test(taken) && /1 refused/.test(taken) && !/\bnew\b/i.test(taken), "#25: Write refuses a name another concept has, and names that concept: " + taken);
  p25.write("Onion is also called aloo.");
  ok(!p25.saved(), "#25: adding the refused line changes nothing");
  p25.write("Onion is also called ulli, aloo.\nMurphy is also called aloo.\nOnion is a type of zz bulb.");
  ok(finds(p25.saved(), "aloo") === "Potato" && finds(p25.saved(), "ulli") === "" && !finds(p25.saved(), "Murphy") && !finds(p25.saved(), "zz bulb").includes(","),
    "#25: a refused line adds none of its names and no new concept, and the lines beside it go in: aloo finds " + finds(p25.saved(), "aloo"));
  const forms = ["Onion is also called Potato", "Onion is also called potatoes", "Onion is also called ALOO", "Sweet lime is also called egg"].map((x) => p25.reads(x));
  ok(forms.every((x) => /^1 Refused/.test(x)), "#25: so is its main name, a plural and any capitals: " + forms.join(" / "));
  const free = p25.reads("Potato is also called squash\nOnion is also called squash");
  ok(/1 New\. Potato is also called squash\. 2 Refused\. .squash. is already a name of Potato/.test(free), "#25: a name no concept has is new, once: " + free);
  p25.write("Potato is also called squash.");
  ok(finds(p25.saved(), "squash") === "Potato" && finds(openPage(p25.saved()).saved() || p25.saved(), "squash") === "Potato", "#25: and it is added as before");
  ok(/Already known/.test(p25.reads("Potato is also called Squash")), "#25: a name the concept has, in other capitals, is already known");
  // a new concept that is only "also called" itself says nothing, so no concept comes from it
  const self = openPage(), itself = self.reads("Foobar is also called foobar");
  self.write("Foobar is also called foobar."); self.write("Potato is also called squash.");
  ok(/^1 Refused\. .foobar. is the name itself/.test(itself) && !self.saved().pages.some((p) => p.name === "Foobar") && finds(self.saved(), "squash") === "Potato", "#25: a new concept also called itself is refused, and no concept is left behind: " + itself);
});

// benchmarks#26: every other name says where it came from
part(26, () => {
  const p26 = openPage();
  p26.write("Potato is also called squash.\nPotato is a type of zz crop.");
  const spud = pageOf(p26.saved(), "Potato"), crop = spud.facts.find((f) => f[1] === "ZzCrop");
  ok((spud.altSrc || {}).squash === crop[2] && p26.saved().sources[crop[2]].date === today, "#26: a name you write carries the source a fact you write gets: " + (spud.altSrc || {}).squash);
  ok(namesOf(p26, "Potato").includes(`squash (${mine}, ${today})`) && namesOf(openPage(p26.saved()), "Potato") === namesOf(p26, "Potato"), "#26: the concept page shows it, also after a reload: " + namesOf(p26, "Potato"));
  ok(/potatoes \(imported from Open Food Facts/.test(namesOf(p26, "Potato")) && /aloo \(written by Sustainable Shopping food ontology, version 2.3/.test(namesOf(p26, "Potato")), "#26: and beside it where the names that were there came from");
  const some = seed.pages.filter((p, i) => p.alt.length && i % 40 === 0), bare = some.filter((p) => { const t = namesOf(p26, p.id); return (t.match(/ \((?:written by|imported from) \S/g) || []).length < p.alt.length; });
  ok(some.length > 20 && !bare.length, `#26: every other name of ${some.length} concepts taken across the ontology shows its source: ` + (bare.map((p) => p.name).join(", ") || "all"));
  // a copy saved before names kept a source: only the studio could have added such a name, the day is not known
  const copies = [["2.3", old("2.3")], ["2.4", old("2.4")], ["2.5", old("2.5")], ["2.6", JSON.parse(JSON.stringify({ ...seed, log: [] }))]];
  const kept = copies.map(([v, s]) => { pageOf(s, "Potato").alt.push("squash"); return [v, namesOf(openPage(s), "Potato")]; });
  ok(kept.every((x) => x[1].includes(`squash (${mine})`) && /aloo \(written by Sustainable/.test(x[1])), "#26: a name in a copy saved before this is yours, with no date, and never the ontology's: " + kept.map((x) => x[0] + (x[1].includes(`squash (${mine})`) ? " ok" : " " + x[1])).join("; "));
});

// benchmarks#27: remove one other name
part(27, () => {
  const p27 = openPage();
  p27.write("Potato is also called squash.");
  p27.show("c=Potato");
  ok((p27.html().match(/data-action="unname"/g) || []).length === 3 && /aria-label="Remove the name squash"[^>]*>Remove</.test(p27.html()), "#27: there is a Remove beside each of the 3 other names of Potato, and it says of which name");
  p27.press("unname", at(p27, "Potato", "aloo"));
  ok(/Removed the name “aloo” from Potato/.test(p27.now()) && !/aloo/.test(namesOf(p27, "Potato")) && /squash/.test(namesOf(p27, "Potato")) && finds(p27.saved(), "aloo") === "" && /I do not know “aloo” yet/.test(p27.answer("Can a Jain eat aloo?")),
    "#27: the name is gone from the page, and a question with it finds nothing: " + p27.answer("Can a Jain eat aloo?").slice(0, 60));
  const again27 = openPage(p27.saved());
  ok(!/aloo/.test(namesOf(again27, "Potato")) && finds(again27.saved() || p27.saved(), "aloo") === "", "#27: it stays gone after a reload");
  p27.press("unname", at(p27, "Potato", "squash"));
  ok(/^All concepts Potato Removed the name “squash” from Potato\. Undo /.test(p27.now()), "#27: the page says what was removed, with Undo beside it: " + p27.now().slice(0, 70));
  p27.press("undo");
  ok(namesOf(p27, "Potato").includes(`squash (${mine}, ${today})`) && !/aloo/.test(namesOf(p27, "Potato")), "#27: Undo on the page brings the name back with its source: " + namesOf(p27, "Potato").slice(-60));
  p27.show("write"); p27.press("undo");
  ok(/aloo \(written by Sustainable Shopping/.test(namesOf(p27, "Potato")) && !(p27.saved().gone || []).length && /^No/.test(p27.answer("Can a Jain eat aloo?").replace(/^I read this as.*?\? /, "")), "#27: and Undo on Write, as before, brings aloo back with its own source, and it is found again");
  p27.show("c=Potato");
  p27.press("unname", at(p27, "Potato", "potatoes"));
  ok(/still finds Potato/.test(p27.now()) && finds(p27.saved(), "potatoes") === "Potato", "#27: a plural still finds its concept without being listed, and the page says so");
  ok(!/potatoes/.test(namesOf(later(p27.saved()), "Potato")) && /potatoes/.test(namesOf(later({ ...seed, log: [] }), "Potato")), "#27: a removed name stays removed when newly accepted entries arrive");
  const two = JSON.parse(JSON.stringify({ ...seed, log: [] })); pageOf(two, "Potato").alt.push("Aloo"); pageOf(two, "Onion").alt.push("aloo");
  const fix27 = openPage(two); fix27.show("c=Onion"); fix27.press("unname", { index: String(pageOf(two, "Onion").alt.indexOf("aloo")) });
  ok(finds(two, "aloo") === "Potato,Onion" && finds(fix27.saved(), "aloo") === "Potato", "#27: a saved copy with aloo on Potato and Onion is put right by one Remove");
  fix27.show("c=Potato"); fix27.press("unname", at(fix27, "Potato", "aloo"));
  ok(finds(fix27.saved(), "aloo") === "", "#27: a name listed twice in other capitals goes in one Remove");
});

// benchmarks#28: remove a definition
part(28, () => {
  const p28 = openPage(), counts28 = "Anything that meets this counts as Anantkay", isIt = (p) => p.answer("Is potato an anantkay?").replace(/^I read this as.*?\? /, "").slice(0, 40);
  const before28 = [p28.show("c=Anantkay").includes(counts28 + ". Remove"), isIt(p28), p28.show("c=Potato").includes("Potato counts as Anantkay")];
  ok(before28[0] && /^Yes/.test(before28[1]) && before28[2], "#28: Anantkay shows its definition with Remove beside it, and Potato counts as one: " + before28.join(", "));
  p28.show("c=Anantkay"); p28.press("undef");
  ok(/Removed the definition: Anantkay is a vegetable that grows underground\. Undo/.test(p28.now()) && !p28.show("c=Anantkay").includes(counts28) && /is a type of Vegetable/.test(p28.now()), "#28: Remove takes it off the page, and what is written about Anantkay stays");
  ok(!/^Yes/.test(isIt(p28)) && !p28.show("c=Potato").includes("counts as Anantkay") && !p28.answer("What is anantkay?").includes(counts28), "#28: it no longer decides what counts as one: " + isIt(p28));
  const again28 = openPage(p28.saved()), next28 = later(p28.saved());
  ok([again28, next28].every((p) => !p.show("c=Anantkay").includes(counts28) && !/^Yes/.test(isIt(p))), "#28: it stays off after a reload, and when newly accepted entries arrive");
  p28.show("write"); p28.press("undo");
  ok(p28.show("c=Anantkay").includes(counts28) && /^Yes/.test(isIt(p28)), "#28: Undo brings it back, and Potato counts as one again");
  p28.write("A thandai is a beverage that contains milk.");
  ok(new RegExp(`Thandai is a beverage that contains milk\\. Anything that meets this counts as Thandai\\. \\(${mine}, ${today}\\) Remove`).test(p28.show("c=Thandai")), "#28: a definition you wrote shows its source, as a fact does");
  const old28 = openPage(old("2.4")); old28.show("c=Anantkay"); old28.press("undef");
  ok(!openPage(old28.saved()).show("c=Anantkay").includes(counts28), "#28: it works in a copy saved by version 2.4 too");
  // an answer never gets looser without a word: each change on a concept page says which answers it moved, and which names
  const m = openPage(); m.write("A zz crop is a vegetable that grows underground.\nKeto does not eat zz crop.");
  m.show("c=ZzCrop"); m.press("undef"); const said = m.now();
  ok(/Removed the definition: Zz crop is .*? Undo \d+ answers moved: .*?Potato from no to yes \(Keto\)/.test(said), "#28: without its definition Keto can eat potato, and the page says so: " + said.slice(24, 260));
  const f = openPage(); f.show("c=Potato"); f.press("unfact", { index: "0" });
  ok(/Removed: Potato is a type of Stem tuber\. Undo \d+ answers moved: Potato from no to yes \(Jain, Strict Jain\); /.test(f.now()), "#28: a fact taken off says it too, the ones that moved towards Yes first: " + f.now().slice(20, 330));
  const g = openPage(); g.show("c=Ghee"); g.press("unname", at(g, "Ghee", "clarified butter"));
  ok(/“clarified butter” now finds /.test(g.now()) && !/answers? moved/.test(g.now()), "#28: a name that now finds another concept is named, with that concept: " + g.now().slice(20, 180));
});

// benchmarks#29: rename a concept
part(29, () => {
  const p = openPage(), typo = "Dandelian is a type of root vegetable.\nDandelian is also called pissenlit.\nZz tea contains dandelian.";
  p.write(typo); p.show("c=Dandelian");
  const was = JSON.stringify(p.saved().pages);
  p.submit("rename-form", { newname: "Dandelion" });
  ok(/^Not renamed\. “Dandelion” is already a name of Dandelion leaf/.test(p.line("#rename-why")) && JSON.stringify(p.saved().pages) === was, "#29: a name another concept has is refused, and that concept is named: " + p.line("#rename-why"));
  const empty = ["", "  ", "Dandelian"].map((n) => { p.submit("rename-form", { newname: n }); return p.line("#rename-why"); });
  ok(empty.every((x) => /^Not renamed\./.test(x)) && JSON.stringify(p.saved().pages) === was, "#29: no name, or the one it has, changes nothing: " + empty.join(" / "));
  p.submit("rename-form", { newname: "dandelion plant" });
  const now = pageOf(p.saved(), "Dandelian"), then = JSON.parse(was).find((x) => x.id === "Dandelian");
  ok(/Dandelion plant Renamed Dandelian to Dandelion plant\. Undo/.test(p.now()) && now.name === "Dandelion plant" && p.saved().pages.length === JSON.parse(was).length && JSON.stringify(now.facts) === JSON.stringify(then.facts) && now.facts[0][2] && now.altSrc.pissenlit === then.altSrc.pissenlit,
    "#29: it has the new name, with its fact, its other name and their sources as they were");
  ok(new RegExp(`Dandelian \\(${mine}, ${today}\\)`).test(namesOf(p, "Dandelian")) && p.now().includes(`Name ${mine}, ${today}.`), "#29: the old name stays as an other name, and each name shows its source: " + namesOf(p, "Dandelian"));
  const answers = ["dandelian", "dandelion plant", "pissenlit"].map((n) => p.answer(`Can a Jain eat ${n}?`).replace(/^I read this as.*?\? /, "").slice(0, 60));
  ok(/^No\./.test(answers[0]) && answers.every((x) => x === answers[0]) && /Zz tea/.test(p.answer("What contains dandelion plant?")), "#29: old and new name get the same answer, and what contained it still does: " + answers[0]);
  const re = openPage(p.saved()).show("c=Dandelian"), re2 = later(p.saved()).show("c=Dandelian");
  ok([re, re2].every((x) => /^All concepts Dandelion plant /.test(x) && /Also called pissenlit, Dandelian/.test(x)), "#29: it keeps the new name after a reload, and when newly accepted entries arrive");
  p.show("write"); p.press("undo");
  ok(JSON.stringify(p.saved().pages) === was, "#29: Undo gives the old name back, and all else as it was");
  // the name the issue asks for: free once it is taken off the leaf
  p.show("c=DandelionLeaf"); p.press("unname", at(p, "DandelionLeaf", "dandelion")); p.show("c=Dandelian"); p.submit("rename-form", { newname: "Dandelion" });
  ok(finds(p.saved(), "dandelion") === "Dandelian" && finds(p.saved(), "dandelian") === "Dandelian", "#29: with “dandelion” taken off Dandelion leaf, Dandelian becomes Dandelion");
  // a published concept: the reasoner reads the same, a name without its bracket is still found, and its own other name can take over
  const q = openPage(), Core = createRequire(import.meta.url)("./onto-core.js"), n3 = Core.toN3(JSON.parse(JSON.stringify(seed)));
  q.show("c=SoyLecithin"); q.submit("rename-form", { newname: "Lecithin from soy" });
  q.show("c=Potato"); q.submit("rename-form", { newname: "Aloo" });
  const st = q.saved(), aloo = pageOf(st, "Potato");
  ok(Core.toN3(JSON.parse(JSON.stringify(st))) === n3 && finds(st, "soy lecithin") === "SoyLecithin" && finds(st, "Soy lecithin (INS 322, soy)") === "SoyLecithin", "#29: the facts the reasoner reads do not change, and “soy lecithin” still finds Lecithin from soy");
  ok(aloo.name === "Aloo" && aloo.alt.join() === "potatoes,Potato" && /Name written by Sustainable Shopping/.test(q.now()) && /Potato \(written by Sustainable Shopping/.test(namesOf(q, "Potato")), "#29: Potato can take its other name aloo, and each keeps its source: " + aloo.alt.join(", "));
  const own = openPage(); own.show("c=Potato"); own.submit("rename-form", { newname: "Potatoes" });
  const add = later(own.saved()); add.write("Zz soup contains potato."); // a write saves what the page loaded
  ok(pageOf(add.saved(), "Potato").alt.join() === "aloo,Potato", "#29: a name that became the main name does not come back beside it when newly accepted entries arrive: " + pageOf(add.saved(), "Potato").alt.join(", "));
  const before = openPage((() => { const s = old("2.5"); s.pages.push({ id: "Dandelian", name: "Dandelian", kind: "page", alt: [], text: "", facts: [["typeOf", "RootVegetableWikipedia"]], src: [], history: [] }); return s; })());
  before.show("c=Dandelian"); before.submit("rename-form", { newname: "Dandelion plant" });
  ok(namesOf(openPage(before.saved()), "Dandelian").includes(`Dandelian (${mine})`), "#29: in a copy saved before this, the old name is yours, with no date: " + namesOf(before, "Dandelian"));
  // a diet written after the rename reads the word as it did before it
  const said = (id, name, diet, food) => { const p = openPage(); p.show("c=" + id); p.submit("rename-form", { newname: name }); p.write(diet); return p.answer(`Can I eat ${food}?`); };
  const milk = said("Lactose", "Milk sugar", "I do not eat lactose.", "milk");
  ok(/\? No\. Milk is not for you/.test(milk), "#29: with Lactose renamed Milk sugar, who does not eat lactose is still kept from milk: " + milk.slice(0, 90));
  const chops = [["Pork", "Pig meat"], ["PorkMeat", "Swine"]].map(([id, n]) => said(id, n, "I do not eat pork.", "pork chops"));
  ok(chops.every((x) => /\? No\. Pork chops is not for you/.test(x)), "#29: with Pork or its kind renamed, who does not eat pork is still kept from pork chops: " + chops.map((x) => x.slice(38, 90)).join(" / "));
});

// benchmarks#30: delete a concept that nothing points to
part(30, () => {
  const p = openPage(), n = seed.pages.length, why = () => p.line("#delete-why");
  p.write("Dandelian is a type of root vegetable.\nZz tea contains dandelian.\nJain diet allows dandelian.");
  p.show("c=Dandelian"); p.press("drop");
  ok(/^Not deleted\. 2 things point to Dandelian: Zz tea contains Dandelian Jain \(lay\): a rule, an allowance or a ruling on it$/.test(why()) && pageOf(p.saved(), "Dandelian"), "#30: a concept another one points to is not deleted, and the page lists what points to it: " + why());
  const many = p.show("c=PlantHarvest") && (p.press("drop"), why());
  ok(/^Not deleted\. [1-9]\d\d+ things point to Plant harvest: .* and [1-9]\d+ more$/.test(many) && pageOf(p.saved(), "PlantHarvest"), "#30: of a long list the first 30 are shown, with how many more: " + many.slice(0, 90) + " ... " + many.slice(-14));
  p.show("c=Anantkay"); p.press("drop");
  const def = p.show("c=Underground") && (p.press("drop"), why());
  ok(/Anantkay is a vegetable that grows underground/.test(def), "#30: a definition that uses it counts as pointing to it");
  const q = openPage(); q.write("Dandelian is a type of root vegetable.\nDandelian is also called pissenlit."); q.show("c=Dandelian"); q.press("drop");
  ok(q.saved().pages.length === n && /^Browse Deleted Dandelian\. Undo/.test(q.now()) && !/Dandelian/.test(q.show("browse=")), "#30: a concept nothing points to is gone from Browse, which says so with Undo beside it: " + q.now().slice(0, 40));
  ok(/I do not know “dandelian” yet/.test(q.answer("Can a Jain eat dandelian?")) && !finds(q.saved(), "pissenlit") && /That concept is not in the ontology/.test(q.show("c=Dandelian")) && !/Dandelian/.test(q.show("graph")), "#30: no lookup finds it, by either name");
  const again = openPage(q.saved()).show("browse=");
  ok(again.includes(`${n} concepts`) && !/Dandelian/.test(again), "#30: it stays gone after a reload");
  q.show("write"); q.press("undo");
  ok(/Dandelian is a type of Root vegetable/.test(q.show("c=Dandelian")) && finds(q.saved(), "pissenlit") === "Dandelian", "#30: Undo brings it back, with its fact and names");
  // a published concept, in a copy saved by an earlier version, and newly accepted entries after it
  const r = openPage(old("2.5")); r.show("c=GuavaDrink"); r.press("drop");
  ok(!pageOf(r.saved(), "GuavaDrink") && /was not found|I do not know/.test(later(r.saved()).answer("Is guava drink vegan?")) && r.show("graph").length > 100, "#30: a published product can go too, stays gone when newly accepted entries arrive, and the graph opens on another concept");
  const s = JSON.parse(JSON.stringify({ ...seed, log: [], gone: [["page", "Vegetable"], ["page", "PlantPartNut"]] })); delete s.accepted.p26;
  s.pages = s.pages.filter((x) => !["Celery", "Vegetable", "PlantPartNut"].includes(x.id)); s.pages.forEach((x) => { x.facts = x.facts.filter((f) => !["Vegetable", "PlantPartNut"].includes(f[1])); });
  const t = openPage(s); t.write("Zz thing is a type of vegetable.");
  ok(pageOf(t.saved(), "Celery") && pageOf(t.saved(), "Vegetable") && !pageOf(t.saved(), "PlantPartNut"), "#30: a deleted concept comes back only when a newly accepted fact points to it, so no fact is left without its concept");
  const g = openPage(); g.show("c=FruitGummies"); g.press("drop");
  ok(/Deleted Fruit gummies\. Undo “Fruit gummies” now finds Fruit gummies \(agar, vegetarian\)\./.test(g.now()), "#30: the note says that the name now finds another concept: " + g.now().slice(0, 130));
  // the studio's own rules look for three classes by their id, so they stay even when nothing points to them
  const bare = JSON.parse(JSON.stringify({ ...seed, log: [] })); bare.pages.forEach((x) => { x.facts = x.facts.filter((f) => f[1] !== "UnstatedSource"); });
  const u = openPage(bare); u.show("c=UnstatedSource"); u.press("drop");
  ok(/^Not deleted\. The studio's own rules use Ingredient whose source is not stated/.test(u.line("#delete-why")), "#30: a class the studio's own rules use is not deleted: " + (u.line("#delete-why") || u.now().slice(0, 60)));
});

// benchmarks#31: merge two concepts, both sources kept
part(31, () => {
  const Core = createRequire(import.meta.url)("./onto-core.js"), p = openPage(), why = (q) => q.line("#merge-why");
  const merge = (q, into, name) => { q.show("c=" + into); q.submit("merge-form", { other: name }); };
  p.write("Zz tea contains burdock.\nKeto does not eat burdock.");
  const was = JSON.stringify([p.saved().pages, p.saved().lenses]), n = p.saved().pages.length;
  merge(p, "Burdock", "Burdock");
  const st = p.saved(), a = pageOf(st, "Burdock"), page = p.now();
  ok(/^All concepts Burdock root Merged Burdock into Burdock root\. Undo/.test(page) && !pageOf(st, "Burdock2") && st.pages.length === n - 1, "#31: two entries for one thing become one, and the page says so with Undo beside it");
  const ss = "written by Sustainable Shopping food ontology, version 2.3, 2026-11-29", off = "imported from Open Food Facts ingredients and additives taxonomies", map = Core.provOf(st, "Burdock", ["", "", "tdbmap20261211"]).by;
  const rows = ["is a type of Taproot vegetable", "grows Underground", "is obtained by Plant harvest", "is a type of " + st.pages.find((x) => x.id === "JainUnreviewed").name].map((r) => (page.split("Burdock root " + r + " (")[1] || "").split(") Remove")[0]);
  ok(a.facts.length === 4 && [0, 1, 2].every((i) => rows[i].includes(ss)) && rows[3].includes(map) && !rows[3].includes(ss) && rows[2].includes("; also ") && rows[2].includes(map), "#31: it has the facts of both, each with its source, and a fact both had names both: " + rows[2]);
  const names = namesOf(p, "Burdock");
  ok(["gobō", "arctium", "Burdock"].every((x) => names.includes(`${x} (${off}`)) && a.src.length === 3, "#31: it has the other names of both, each with its source: " + a.alt.join(", "));
  ok(JSON.stringify(pageOf(st, "ZzTea") || st.pages.find((x) => x.name === "Zz tea")).includes('["contains","Burdock",') && /Zz tea contains Burdock root/i.test(p.show("c=" + st.pages.find((x) => x.name === "Zz tea").id)) && !JSON.stringify([st.pages, st.lenses]).includes('"Burdock2"'), "#31: what pointed at Burdock points at Burdock root");
  ok(st.lenses.find((L) => /keto/i.test(L.name)).rules.some((r) => r.target === "Burdock") && /^I read this as.*?\? No\. Burdock root is not for someone on the Keto lens/.test(p.answer("Can a keto eat burdock root?")), "#31: so does a lens rule");
  ok(["burdock", "Burdock root", "arctium", "gobō"].every((x) => finds(st, x) === "Burdock") && /Burdock root is not for a Jain/.test(p.answer("Can a Jain eat burdock?")), "#31: looking up either name finds the one concept");
  ok((Core.toN3(JSON.parse(JSON.stringify(st)), { prov: true }).match(/\{ :Burdock :obtainedBy :PlantHarvest \} prov:wasDerivedFrom :src_\w+/g) || []).length === 2, "#31: the N3 download has both sources of the fact both had");
  const again = openPage(st), next = later(st);
  ok([again, next].every((q) => /Burdock root/.test(q.show("c=Burdock")) && namesOf(q, "Burdock") === names && /not in the ontology/.test(q.show("c=Burdock2"))), "#31: they stay one after a reload, and when newly accepted entries arrive");
  p.show("write"); p.press("undo");
  ok(JSON.stringify([p.saved().pages, p.saved().lenses]) === was && !p.saved().gone.length, "#31: Undo gives both back, as they were");
  // a newly accepted fact about the entry that was merged away goes to the one that is left
  const q = openPage(); merge(q, "Potato", "Almond");
  const s = q.saved(); delete s.accepted.p30; pageOf(s, "Potato").facts = pageOf(s, "Potato").facts.filter((f) => f[1] !== "TreeNut");
  const t = openPage(s); t.write("Zz soup contains potato.");
  ok(pageOf(t.saved(), "Potato").facts.some((f) => f[1] === "TreeNut" && f[3] === "p30") && !pageOf(t.saved(), "Almond"), "#31: a newly accepted fact about the entry that is gone lands on the one it was merged into");
  // what is refused, and leaves everything as it was
  const r = openPage(), no = (into, name) => { merge(r, into, name); return why(r); };
  const said = [no("Burdock", ""), no("Burdock", "zz nothing"), no("Burdock", "burdock root"), no("Potato", "poha"), no("Potato", "Plant harvest"), no("Dairy", "Honey (kind)")];
  ok(said.every((x) => /^Not merged\./.test(x)) && new Set(said).size === 6 && !r.saved(), "#31: nothing, an unknown name, itself, a name two concepts share, a process and a thing, and two that a lens treats differently are refused: " + said.join(" / "));
  r.write("A thandai is a beverage that contains milk."); 
  ok(/^Not merged\..*definition/.test(no("Anantkay", "Thandai")) && /^Not merged\..*definition/.test(no("Anantkay", "Vegetable")), "#31: so are two that both have a definition, and one that the other is defined by: " + why(r));
  const o = openPage(old("2.4")); merge(o, "Burdock", "Burdock");
  ok(/Burdock root is not for a Jain/.test(openPage(o.saved()).answer("Can a Jain eat burdock?")), "#31: it works in a copy saved by version 2.4 too");
  // a merge never turns a No into a Yes, whoever asks and whatever the rule names: the entry itself, or something above it
  const f = openPage(), pork = f.answer("Can a pescatarian eat pork?"); merge(f, "Pork", "Common fish");
  ok(/^Not merged\. .*Pork from no to yes \([^)]*Pescatarian/.test(why(f)) && !f.saved() && f.answer("Can a pescatarian eat pork?") === pork, "#31: one that would turn a No into a Yes is refused, with the entry and the lens: " + why(f).slice(0, 200));
  const g = openPage(); g.write("Veggies is a type of plant food.\nVeggies is obtained by plant harvest."); merge(g, "Veggies", "Vegetable");
  const flour = g.answer("Can a Jain eat wheat flour, vegetables?");
  ok(!pageOf(g.saved(), "Vegetable") && /Check first/.test(flour.slice(0, 160)), "#31: a class stays a class, so “vegetables” on a label is still a group to ask about: " + flour.slice(0, 120));
  g.write("Packaged food is a type of ingredient."); merge(g, "PackagedFood", "Product");
  ok(/^Not merged\. The studio's own rules use Product/.test(why(g)) && pageOf(g.saved(), "Product"), "#31: a class the studio's own rules use is not merged away: " + why(g));
  const h = openPage(); h.write("Zz leaf is a type of vegetable.\nZz greens is a type of vegetable.\nZz greens is obtained by plant harvest."); merge(h, "ZzGreens", "Zz leaf");
  ok(/Merged Zz leaf into Zz greens\. Undo \d+ answers? moved: Zz leaf from check first to yes \([^)]*Vegetarian/.test(h.now()) && !/now finds/.test(h.now()), "#31: a Check first that becomes a Yes goes through and is listed, also for the entry that is gone: " + h.now().slice(13, 220));
  // whatever names the entry that is gone names the one that is left
  const m = JSON.parse(JSON.stringify({ ...seed, log: [] })), jain = m.lenses.find((L) => L.id === "Jain"), veg = m.lenses.find((L) => L.rulings);
  const zz = (id, more) => m.pages.push({ id, name: id, kind: "page", alt: [], text: "", facts: [["typeOf", "Beverage"]], src: [], ...more });
  zz("ZzPop"); zz("ZzFizz"); zz("ZzDrink", { def: { genus: "ZzFizz", prop: "contains", value: "ZzFizz" } });
  jain.allows = ["ZzFizz"]; jain.exceptions = [{ allow: "ZzFizz", within: "ZzFizz" }];
  const mineral = veg.rulings.MineralSource, done = [NL.merge(m, "ZzPop", "ZzFizz"), NL.merge(m, "ChemicalSynthesis", "Mineral source")].every((x) => x.merged), drink = pageOf(m, "ZzDrink").def;
  ok(done && drink.genus === "ZzPop" && drink.value === "ZzPop", "#31: a definition that names the entry that is gone names the one that is left: " + JSON.stringify(drink));
  ok(done && jain.allows.join() === "ZzPop", "#31: so does what a lens allows: " + jain.allows);
  ok(done && jain.exceptions[0].allow === "ZzPop" && jain.exceptions[0].within === "ZzPop", "#31: so does an exception of a lens: " + JSON.stringify(jain.exceptions[0]));
  ok(done && mineral && veg.rulings.ChemicalSynthesis === mineral && !("MineralSource" in veg.rulings), "#31: so does the ruling of a lens on a way to obtain something: " + veg.rulings.ChemicalSynthesis);
});

process.exit(failed ? 1 : 0);
