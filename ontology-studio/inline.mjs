// index.html stays one file: it carries onto-core.js, onto-nl.js and ontology-seed.json inline.
//   node inline.mjs   copy the three files into index.html (npm test fails while they differ)
import { readFileSync, writeFileSync } from "fs";
import { fileURLToPath } from "url";
const read = (n) => readFileSync(new URL("./" + n, import.meta.url), "utf8");

export function build(html) {
  const swap = (start, body) => {
    const i = html.indexOf("<script>" + start), j = html.indexOf("</script>", i);
    if (i < 0 || j < 0) throw new Error("index.html has no inline script starting with " + start);
    html = html.slice(0, i) + "<script>" + body.trimEnd() + "\n" + html.slice(j);
  };
  swap("// Ontology studio core:", read("onto-core.js"));
  swap("// Ontology studio language layer:", read("onto-nl.js"));
  const k = html.indexOf("const SEED = "), e = html.indexOf("\n", k);
  if (k < 0) throw new Error("index.html has no const SEED line");
  return html.slice(0, k) + "const SEED = " + read("ontology-seed.json").trim() + ";" + html.slice(e);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = read("index.html"), out = build(html);
  if (out !== html) writeFileSync(new URL("./index.html", import.meta.url), out);
  console.log(out === html ? "index.html already carries the current files" : "index.html now carries the current core, language layer and seed");
}
