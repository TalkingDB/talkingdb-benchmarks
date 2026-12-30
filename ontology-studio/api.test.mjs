// tdb-symbolic-ai#30: POST /v1/lens/check, one lens and some names in, each verdict with its steps out. The five criteria of the story.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checked, serve } from "./api.mjs";
import { loadSeed } from "./verdict.mjs";
import { openPage } from "./page.mjs";

const seed = loadSeed();
let server, url;
before(async () => { server = await serve(seed, 0); url = `http://127.0.0.1:${server.address().port}/v1/lens/check`; });
after(() => server.close());
// the page answers in this same process and can take seconds, so no connection is kept open meanwhile
const post = async (body) => { const r = await fetch(url, { method: "POST", headers: { connection: "close" }, body: typeof body === "string" ? body : JSON.stringify(body) }), text = await r.text(); return { status: r.status, text, json: JSON.parse(text) }; };
const ask = async (lens, ...items) => (await post({ lens, items })).json;
const kinds = (item) => item.steps.map((s) => s.kind);

test("1. it starts only when every verdict is the one HermiT gave", () => {
  assert.equal(checked(seed).verdicts, 916);
  const wrong = structuredClone(seed);
  wrong.lenses.find((L) => L.id === "Jain").rules = [];
  assert.throws(() => checked(wrong), /of 916 verdicts differ from HermiT/);
  const run = spawnSync(process.execPath, ["--input-type=module", "-e", `
    import { loadSeed } from "./verdict.mjs"; import { serve } from "./api.mjs";
    const s = loadSeed(); s.lenses.find((L) => L.id === "Jain").rules = []; await serve(s, 0); console.log("listening");`], { cwd: fileURLToPath(new URL(".", import.meta.url)), encoding: "utf8" });
  assert.deepEqual([run.status === 0, run.stdout], [false, ""]);
});

test("2. a name nobody wrote about is caution, with a closed world step", async () => {
  const r = await ask("Jain", "mystery flavour");
  assert.deepEqual([r.verdict, r.items], ["caution", [{ name: "mystery flavour", matched: null, verdict: "caution", steps: [{ kind: "closed", text: "“mystery flavour” is not in the ontology", n3: "", sources: [] }] }]]);
});

test("3. the steps are what is written, then the lens, then what follows", async () => {
  const potato = (await ask("Jain", "potato")).items[0], guava = (await ask("StrictJain", "guava")).items[0];
  for (const x of [potato, guava]) {
    assert.equal(x.verdict, "not_suitable");
    assert.deepEqual([...new Set(kinds(x))], ["written", "lens", "derived"], JSON.stringify(x.steps));
    assert.ok(x.steps.every((s) => s.n3.endsWith(" .") && s.text));
    assert.ok(x.steps.filter((s) => s.kind !== "derived").every((s) => s.sources.length), "each fact and rule says who wrote it");
  }
  const says = potato.steps.map((s) => s.text).join("; ");
  assert.match(says, /is a type of .*grows underground.*Jain does not eat Anantkay.*counts as Anantkay/i, says);
  assert.ok(potato.steps.some((s) => s.kind === "derived" && s.n3 === ":Potato :classifiedAs :Anantkay ."), says);
  assert.match(guava.steps[0].text, /^Guava is a type of .*multi.?seeded/i);
});

test("4. asked twice, or on the web page, the answer is the same", async () => {
  const [a, b] = [await post({ lens: "Jain", items: ["potato", "curd", "poha"] }), await post({ lens: "Jain", items: ["potato", "curd", "poha"] })];
  assert.equal(a.text, b.text);
  const page = openPage(), word = { not_suitable: "No", suitable: "Yes", caution: "Check first" };
  const names = { Jain: ["potato", "curd", "burdock", "aloo bhujia", "mystery flavour"], "Strict Jain": ["guava", "guava drink"], Vegetarian: ["aloo", "besan", "haldi", "lecithin", "gelatin"], Vegan: ["honey", "chicken curry", "turmeric powder"], "Milk free": ["ghee"] };
  for (const [lens, items] of Object.entries(names)) for (const x of (await ask(lens, ...items)).items) {
    const said = page.answer(`Is ${x.name} ${lens.toLowerCase()}?`);
    assert.ok(new RegExp(`(^|[?.] )${word[x.verdict]}\\.`).test(said) || (x.name === "mystery flavour" && /do not know/.test(said)), `${x.name}, ${lens}: ${x.verdict}, but the page says: ${said.slice(0, 200)}`);
  }
});

test("5. an unknown lens is a 400 that lists the lens ids", async () => {
  const r = await post({ lens: "Jainn", items: ["potato"] });
  assert.equal(r.status, 400);
  assert.deepEqual(r.json.lenses, seed.lenses.map((L) => L.id));
});

test("the answer has the shape of the story, and the strictest item decides", async () => {
  const r = await ask("Vegetarian", "aloo", "besan", "haldi");
  assert.deepEqual([r.lens, r.verdict, r.reasoner, r.ontology_version], ["Vegetarian", "suitable", "eyeling 2.35.30", seed.version]);
  assert.ok(r.items.every((x) => x.verdict === "suitable" && seed.pages.some((p) => p.id === x.matched) && x.steps.length));
  assert.equal((await ask("Vegetarian", "aloo", "lecithin")).verdict, "caution");
  assert.equal((await ask("Vegetarian", "lecithin", "gelatin", "aloo")).verdict, "not_suitable");
  const lecithin = (await ask("Vegetarian", "lecithin")).items[0];
  assert.deepEqual([lecithin.verdict, kinds(lecithin).at(-1)], ["caution", "closed"]);
});

test("a word with two meanings names both and matches neither", async () => {
  const [x] = (await ask("Jain", "poha")).items;
  assert.deepEqual([x.verdict, x.matched], ["caution", null]);
  assert.match(x.steps[0].text, /can mean .* or /);
});

test("a request that is no question is refused with the reason", async () => {
  for (const body of ["not json", "null", "[]", { lens: "Jain" }, { lens: "Jain", items: [] }, { lens: "Jain", items: "potato" }, { lens: "Jain", items: [""] }, { lens: "Jain", items: [7] }, { lens: "Jain", items: Array(101).fill("potato") }, { lens: "Jain", items: ["x".repeat(201)] }, { items: ["potato"] }]) {
    const r = await post(body);
    assert.ok(r.status === 400 && r.json.error, JSON.stringify(body).slice(0, 60));
  }
  assert.equal((await post(" ".repeat(70000))).status, 413);
  assert.equal((await fetch(url)).status, 405);
  assert.equal((await fetch(url.replace("/v1/lens/check", "/"))).status, 404);
  assert.equal((await fetch(url.replace("/v1/lens/check", "/api.mjs"))).status, 404);
  assert.equal(server.address().address, "127.0.0.1");
});
