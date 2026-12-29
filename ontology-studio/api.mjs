// The lens answers for an app (tdb-symbolic-ai#30): the same reasoner, words and seed as the web page, through verdict.mjs.
//   node api.mjs          listens on this computer only, on port 8787 or PORT
//   POST /v1/lens/check   {"lens": "Jain", "items": ["potato"]}
// It does not start when one of the verdicts HermiT stored comes out different.
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadSeed, reasoned } from "./verdict.mjs";
const require = createRequire(import.meta.url), { reasonStream } = require("eyeling"), Core = require("./onto-core.js");
const REASONER = "eyeling " + require("./package.json").dependencies.eyeling, MOST = { bytes: 65536, items: 100, letters: 200 };

// what the reasoner works out from the whole ontology, once every verdict is HermiT's. The answers are read from this run.
export function checked(seed) {
  const st = structuredClone(seed), F = Core.parse(reasonStream(Core.toN3(st), { proof: false }).closureN3), { checked: n, misses } = Core.compare(st, Core.verdicts(st, F), st.hermit);
  if (misses.length || !n) throw new Error(`${misses.length} of ${n} verdicts differ from HermiT, so this does not start: ${misses.slice(0, 5).map((m) => m.join(" ")).join("; ")}`);
  return { verdicts: n, facts: F };
}

export function check(st, facts, asked) {
  const { lens, items } = asked || {}, text = (x) => typeof x === "string" && x.trim() && x.length <= MOST.letters;
  if (!text(lens) || !Array.isArray(items) || !items.length || items.length > MOST.items || !items.every(text))
    throw Object.assign(new Error(`Send {"lens": "Jain", "items": ["potato"]}, with 1 to ${MOST.items} names of at most ${MOST.letters} letters`), { status: 400 });
  const rows = reasoned(st, lens, items, new Map(), facts), verdict = ["not_suitable", "caution", "suitable"].find((v) => rows.some((r) => r.verdict === v)); // the strictest decides
  return { lens: rows[0].lens, verdict, items: rows.map((r) => ({ name: r.name, matched: Array.isArray(r.matched) ? null : r.matched, verdict: r.verdict, steps: r.trail })),
    reasoner: REASONER, ontology_version: st.version };
}

async function answer(st, facts, req) {
  if (req.url !== "/v1/lens/check") return [404, { error: "There is one address: POST /v1/lens/check" }];
  if (req.method !== "POST") return [405, { error: "Use POST" }];
  const parts = [];
  let size = 0, asked;
  for await (const part of req) { if ((size += part.length) <= MOST.bytes) parts.push(part); } // read to the end, so the answer arrives
  if (size > MOST.bytes) return [413, { error: `At most ${MOST.bytes} bytes` }];
  try { asked = JSON.parse(Buffer.concat(parts).toString("utf8")); } catch { return [400, { error: "The body is not JSON" }]; }
  try { return [200, check(st, facts, asked)]; } catch (e) {
    if (e.lenses || e.status) return [400, { error: e.message, ...(e.lenses && { lenses: e.lenses }) }];
    console.error(e);
    return [500, { error: "The check failed" }];
  }
}

export async function serve(st, port) {
  const { verdicts, facts } = checked(st);
  console.error(`${verdicts} verdicts match HermiT`);
  const server = createServer(async (req, res) => {
    const [status, body] = await answer(st, facts, req).catch(() => [400, { error: "The request broke off" }]);
    res.writeHead(status, { "content-type": "application/json; charset=utf-8", ...(status === 405 && { allow: "POST" }) }).end(JSON.stringify(body));
  });
  await new Promise((done, failed) => server.once("error", failed).listen(port, "127.0.0.1", done));
  return server;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const server = await serve(loadSeed(), Number(process.env.PORT || 8787));
  console.error(`POST http://127.0.0.1:${server.address().port}/v1/lens/check`);
}
