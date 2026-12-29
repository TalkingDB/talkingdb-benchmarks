// Checks what a person can change in the ontology studio, on the page's own script: other names, definitions and concepts.
// Every change keeps its source, can be undone, and is still there after the page is loaded again.
// Run: npm test, or this part alone: node check_editing.mjs   (exit 1 on any failure)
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

// benchmarks#25: a name points at one concept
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
const self25 = openPage(), itself = self25.reads("Foobar is also called foobar");
self25.write("Foobar is also called foobar."); self25.write("Potato is also called squash.");
ok(/^1 Refused\. .foobar. is the name itself/.test(itself) && !self25.saved().pages.some((p) => p.name === "Foobar") && finds(self25.saved(), "squash") === "Potato", "#25: a new concept also called itself is refused, and no concept is left behind: " + itself);
// benchmarks#26: every other name says where it came from
const p26 = openPage(), today = new Date().toISOString().slice(0, 10), mine = "written by you, in the studio";
p26.write("Potato is also called squash.\nPotato is a type of zz crop.");
const spud = pageOf(p26.saved(), "Potato"), crop = spud.facts.find((f) => f[1] === "ZzCrop");
ok((spud.altSrc || {}).squash === crop[2] && p26.saved().sources[crop[2]].date === today, "#26: a name you write carries the source a fact you write gets: " + (spud.altSrc || {}).squash);
const names26 = (p, id) => (/Other names (.*?) (?:Worked out by the reasoner|What each lens says|Sources) /.exec(p.show("c=" + id)) || [])[1] || "";
ok(names26(p26, "Potato").includes(`squash (${mine}, ${today})`) && names26(openPage(p26.saved()), "Potato") === names26(p26, "Potato"), "#26: the concept page shows it, also after a reload: " + names26(p26, "Potato"));
ok(/potatoes \(imported from Open Food Facts/.test(names26(p26, "Potato")) && /aloo \(written by Sustainable Shopping food ontology, version 2.3/.test(names26(p26, "Potato")), "#26: and beside it where the names that were there came from");
const some = seed.pages.filter((p, i) => p.alt.length && i % 40 === 0), bare = some.filter((p) => { const t = names26(p26, p.id); return (t.match(/ \((?:written by|imported from) \S/g) || []).length < p.alt.length; });
ok(some.length > 20 && !bare.length, `#26: every other name of ${some.length} concepts taken across the ontology shows its source: ` + (bare.map((p) => p.name).join(", ") || "all"));
// a copy saved before names kept a source: only the studio could have added such a name, the day is not known
const old = (v) => ({ ...JSON.parse(gunzipSync(readFileSync(new URL(`./fixtures/seed-${v}.json.gz`, import.meta.url)))), log: [] });
const copies = [["2.3", old("2.3")], ["2.4", old("2.4")], ["2.5", old("2.5")], ["2.6", JSON.parse(JSON.stringify({ ...seed, log: [] }))]];
const kept = copies.map(([v, s]) => { pageOf(s, "Potato").alt.push("squash"); return [v, names26(openPage(s), "Potato")]; });
ok(kept.every((x) => x[1].includes(`squash (${mine})`) && /aloo \(written by Sustainable/.test(x[1])), "#26: a name in a copy saved before this is yours, with no date, and never the ontology's: " + kept.map((x) => x[0] + (x[1].includes(`squash (${mine})`) ? " ok" : " " + x[1])).join("; "));

// benchmarks#27: remove one other name. at: which Remove button of the page, by the name beside it
const p27 = openPage(), at = (p, id, name) => ({ index: String(((pageOf(p.saved() || seed, id) || {}).alt || []).indexOf(name)) });
p27.write("Potato is also called squash.");
p27.show("c=Potato");
ok((p27.html().match(/data-action="unname"/g) || []).length === 3 && /aria-label="Remove the name squash"[^>]*>Remove</.test(p27.html()), "#27: there is a Remove beside each of the 3 other names of Potato, and it says of which name");
p27.press("unname", at(p27, "Potato", "aloo"));
ok(/Removed the name “aloo” from Potato/.test(p27.now()) && !/aloo/.test(names26(p27, "Potato")) && /squash/.test(names26(p27, "Potato")) && finds(p27.saved(), "aloo") === "" && /I do not know “aloo” yet/.test(p27.answer("Can a Jain eat aloo?")),
  "#27: the name is gone from the page, and a question with it finds nothing: " + p27.answer("Can a Jain eat aloo?").slice(0, 60));
const again27 = openPage(p27.saved());
ok(!/aloo/.test(names26(again27, "Potato")) && finds(again27.saved() || p27.saved(), "aloo") === "", "#27: it stays gone after a reload");
p27.press("unname", at(p27, "Potato", "squash"));
ok(/^All concepts Potato Removed the name “squash” from Potato\. Undo /.test(p27.now()), "#27: the page says what was removed, with Undo beside it: " + p27.now().slice(0, 70));
p27.press("undo");
ok(names26(p27, "Potato").includes(`squash (${mine}, ${today})`) && !/aloo/.test(names26(p27, "Potato")), "#27: Undo on the page brings the name back with its source: " + names26(p27, "Potato").slice(-60));
p27.show("write"); p27.press("undo");
ok(/aloo \(written by Sustainable Shopping/.test(names26(p27, "Potato")) && !(p27.saved().gone || []).length && /^No/.test(p27.answer("Can a Jain eat aloo?").replace(/^I read this as.*?\? /, "")), "#27: and Undo on Write, as before, brings aloo back with its own source, and it is found again");
p27.show("c=Potato");
p27.press("unname", at(p27, "Potato", "potatoes"));
ok(/still finds Potato/.test(p27.now()) && finds(p27.saved(), "potatoes") === "Potato", "#27: a plural still finds its concept without being listed, and the page says so");
// a seed that brings something new, as each batch of accepted proposals does, does not bring the name back
const later = (s) => { const c = JSON.parse(JSON.stringify(s)); delete c.accepted[Object.keys(c.accepted)[0]]; return openPage(c); };
ok(!/potatoes/.test(names26(later(p27.saved()), "Potato")) && /potatoes/.test(names26(later({ ...seed, log: [] }), "Potato")), "#27: a removed name stays removed when newly accepted entries arrive");
const two = JSON.parse(JSON.stringify({ ...seed, log: [] })); pageOf(two, "Potato").alt.push("Aloo"); pageOf(two, "Onion").alt.push("aloo");
const fix27 = openPage(two); fix27.show("c=Onion"); fix27.press("unname", { index: String(pageOf(two, "Onion").alt.indexOf("aloo")) });
ok(finds(two, "aloo") === "Potato,Onion" && finds(fix27.saved(), "aloo") === "Potato", "#27: a saved copy with aloo on Potato and Onion is put right by one Remove");
fix27.show("c=Potato"); fix27.press("unname", at(fix27, "Potato", "aloo"));
ok(finds(fix27.saved(), "aloo") === "", "#27: a name listed twice in other capitals goes in one Remove");

// benchmarks#28: remove a definition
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

process.exit(failed ? 1 : 0);
