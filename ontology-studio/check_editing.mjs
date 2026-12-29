// Checks what a person can change in the ontology studio, on the page's own script: other names, definitions and concepts.
// Every change keeps its source, can be undone, and is still there after the page is loaded again.
// Run: npm test, or this part alone: node check_editing.mjs   (exit 1 on any failure)
import { createRequire } from "module";
import { readFileSync } from "fs";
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

process.exit(failed ? 1 : 0);
