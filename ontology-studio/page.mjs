// For the checks: runs the page's own script outside a browser, so its answers can be read. const p = openPage(); p.answer("...")
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";

const eyeling = createRequire(import.meta.url)("eyeling");

export function openPage(saved) { // saved: the state a visitor kept in the browser
  const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
  const element = () => ({ classList: { add() {}, toggle() {} }, style: {}, dataset: {}, setAttribute() {}, removeAttribute() {}, appendChild() {}, focus() {}, innerHTML: "", textContent: "", value: "", scrollHeight: 0, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null });
  const on = {}, found = {}, store = saved ? { [/const KEY = '([^']+)'/.exec(html)[1]]: JSON.stringify(saved) } : {};
  const document = { body: element(), head: element(), documentElement: element(), querySelector: (s) => (found[s] = found[s] || element()), querySelectorAll: () => [], getElementById: () => null, createElement: element, addEventListener(type, f) { (on[type] = on[type] || []).push(f); }, title: "" };
  const w = { document, eyeling, performance, console, setTimeout, clearTimeout, URLSearchParams, location: { search: "", hash: "" }, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, CSS: { supports: () => true }, history: { replaceState() {} }, addEventListener() {}, scrollTo() {} };
  w.window = w; w.parent = w; vm.createContext(w);
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(m[1], w);
  vm.runInContext("ready = true; R = runReasoner(); globalThis.api = { answer: (q) => { lastQ = q; return answer(q); }, write: (t) => { draft = t; addLines(); }, reads: (t) => { const r = readsHtml(t); return r.html + ' ' + summaryText(r.counts); }, show: (h) => { location.hash = h; readHash(); } };", w);
  const text = (h) => h.replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/\s+/g, " ").replace(/ ([.,:)])/g, "$1").replace(/\( /g, "(").trim();
  // press: a button of the page, by its data-action ("undo") and what it carries; submit: a form, by its id and its fields.
  const fire = (type, e) => { const at = w.location.hash; on[type].forEach((f) => f({ preventDefault() {}, ...e })); if (w.location.hash !== at) w.api.show("#" + w.location.hash.replace(/^#/, "")); };
  const press = (action, data) => { if (!found["#main"].innerHTML.includes(`data-action="${action}"`)) throw new Error("no " + action + " button on this page"); fire("click", { target: { closest: (s) => (s === "[data-action]" ? { dataset: { action, ...data } } : null) } }); };
  const submit = (id, fields) => { if (!found["#main"].innerHTML.includes(`id="${id}"`)) throw new Error("no " + id + " on this page"); fire("submit", { target: { id, ...Object.fromEntries(Object.entries(fields).map(([k, value]) => [k, { value }])) } }); };
  // line: what one element says, by its selector. reads: what the Write preview says of these lines. show: the text of a view, by its address ("c=Potato").
  return { press, submit, line: (s) => text((found[s] || {}).innerHTML || ""), now: () => text(found["#main"].innerHTML), html: () => found["#main"].innerHTML, reads: (t) => text(w.api.reads(t)), show: (h) => { w.api.show("#" + h); return text(found["#main"].innerHTML); }, write: (t) => w.api.write(t), saved: () => JSON.parse(Object.values(store)[0] || "null"), answer: (q) => w.api.answer(q).replace(/<details class="others">[\s\S]*?<\/details>/g, "").replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/\s+/g, " ").trim() };
}
