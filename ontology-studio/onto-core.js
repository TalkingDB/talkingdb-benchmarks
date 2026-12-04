// Ontology studio core: writes the pages and lenses as N3 for an N3 reasoner (eyeling in the page, EYE runs the
// same file), reads the derived facts back, and turns them into verdicts with the chain that explains each one.
// Shared by ontology.html (inlined by make_ontology.py) and the Node check (check_ontology.mjs).
var OntoCore = (function () {
  "use strict";
  var REL = { typeOf: "is a type of", madeFrom: "is made from", contains: "contains", obtainedBy: "is obtained by", grows: "grows", has: "has" };
  var ATTR = ["grows", "has"];
  var SAFE = /^[A-Za-z][A-Za-z0-9]*$/;
  function id(x) { if (!SAFE.test(x)) throw new Error("unsafe id: " + x); return ":" + x; }

  // A rule with "with" (a pair rule) hits a product that contains something of the target together with
  // something of one of the "with" classes, such as a pulse together with curd.
  // Meaning of the words. "under" is "is a type of" or "is obtained by", followed any number of steps;
  // "is made from" is followed only by rules that say "in any form". A class with a definition (a genus plus a
  // property value, its differentia) collects everything that meets it. Lens rules may name exceptions.
  // Closed world: a lens that decides by how food is obtained must allow every way an ingredient is obtained.
  var RULES = [
    "{ ?x a :Concept } => { ?x :under ?x }.",
    "{ ?x :typeOf ?y } => { ?x :under ?y }.",
    "{ ?x :obtainedBy ?y } => { ?x :under ?y }.",
    "{ ?x :classifiedAs ?y } => { ?x :under ?y }.",
    "{ ?x :under ?y. ?y :under ?z } => { ?x :under ?z }.",
    "{ ?p a :Attribute. ?c ?p ?v. ?x :under ?c } => { ?x ?p ?v }.",
    "{ ?d :genus ?g; :prop ?p; :value ?v. ?x :under ?g. ?x ?p ?v } => { ?x :classifiedAs ?d }.",
    "{ ?x :under ?y } => { ?x :underAny ?y }.",
    "{ ?x :madeFrom ?y } => { ?x :underAny ?y }.",
    "{ ?x :underAny ?y. ?y :underAny ?z } => { ?x :underAny ?z }.",
    "{ ?x :contains ?y. ?y :contains ?z } => { ?x :contains ?z }.",
    "{ ?r :except ?e. ?x :under ?e } => { ?x :exempt ?r }.",
    "{ ?r :target ?c. ?x :under ?c. ?SCOPE log:notIncludes { ?x :exempt ?r } } => { ?x :hit ?r }.",
    "{ ?r :target ?c; :anyForm :yes. ?x :underAny ?c. ?SCOPE log:notIncludes { ?x :exempt ?r } } => { ?x :hit ?r }.",
    "{ ?r :pairTarget ?c; :with ?w. ?x :under ?c. ?p :contains ?x. ?p :contains ?y. ?y :under ?w } => { ?p :hit ?r }.",
    "{ ?x :under ?p. ?p a :Process } => { ?x :obtainedSome :yes }.",
    "{ ?L :decidesByProcess :yes. ?p a :Process. ?x :under ?p. ?SCOPE log:notIncludes { ?L :allows ?p } } => { ?x :notAllowedBy ?L }."
  ].join("\n");

  // Every lens rule as one list: written rules plus the rulings of a lens that decides by process.
  function lensRules(L) {
    // "allows" (for example "Jain diet allows ghee") is an exception to every written rule of the lens
    var allows = L.allows || [];
    var out = L.rules.map(function (r, n) {
      return Object.assign({ id: "R" + L.id + "x" + n }, r, { except: (r.except || []).concat(allows.filter(function (a) { return (r.except || []).indexOf(a) < 0; })) });
    });
    if (L.rulings) Object.keys(L.rulings).forEach(function (p) {
      var v = L.rulings[p];
      if (v !== "veg") out.push({ id: "R" + L.id + "x" + p, effect: v === "not" ? "avoid" : "caution", target: p, except: [], why: (L.why || {})[p] || "", sources: L.sources, ruling: true });
    });
    return out;
  }

  // st: {pages: [{id, kind, facts: [[rel, to]], def}], lenses: [{id, rules, rulings}]}
  function toN3(st) {
    var out = ["@prefix : <https://talkingdb.io/ns/onto#>.", "@prefix log: <http://www.w3.org/2000/10/swap/log#>.",
      ATTR.map(function (a) { return ":" + a + " a :Attribute."; }).join(" ")];
    st.pages.forEach(function (p) {
      out.push(id(p.id) + " a :Concept" + (p.kind === "process" ? ", :Process" : "") +
        p.facts.map(function (f) { if (!REL[f[0]]) throw new Error("unknown relation " + f[0]); return "; :" + f[0] + " " + id(f[1]); }).join("") + ".");
      if (p.def) out.push(id(p.id) + " :genus " + id(p.def.genus) + "; :prop :" + p.def.prop + "; :value " + id(p.def.value) + ".");
    });
    st.lenses.forEach(function (L) {
      if (L.rulings) {
        out.push(id(L.id) + " :decidesByProcess :yes.");
        Object.keys(L.rulings).forEach(function (p) { if (L.rulings[p] === "veg") out.push(id(L.id) + " :allows " + id(p) + "."); });
      }
      lensRules(L).forEach(function (r) {
        if (r.with && r.with.length) { out.push(id(r.id) + " :lens " + id(L.id) + "; :pairTarget " + id(r.target) + "; :with " + r.with.map(id).join(", ") + "."); return; }
        out.push(id(r.id) + " :lens " + id(L.id) + "; :target " + id(r.target) + r.except.map(function (e) { return "; :except " + id(e); }).join("") +
          (r.anyForm ? "; :anyForm :yes" : "") + ".");
      });
    });
    out.push(RULES);
    return out.join("\n") + "\n";
  }

  // eyeling prints one derived triple per line, ":S :p :O ." (EYE without the space before the full stop).
  function parse(text) {
    var F = {};
    text.split("\n").forEach(function (line) {
      var m = /^:(\w+) :(\w+) :(\w+)\s*\.$/.exec(line.trim());
      if (!m) return;
      var by = F[m[2]] = F[m[2]] || {};
      (by[m[1]] = by[m[1]] || []).push(m[3]);
    });
    return F;
  }

  var RANK = { suitable: 0, caution: 1, not_suitable: 2 };
  function worst(a, b) { return RANK[b] > RANK[a] ? b : a; }

  // Verdict of one page under one lens, from the reasoner's facts F. Precedence: an avoid rule wins, then caution
  // (a caution rule, a way of obtaining the lens does not allow, no known way, or nothing known), else suitable.
  // A page that contains others takes the worst verdict of what it contains.
  function verdicts(st, F) {
    var byId = {}, rulesOf = {}, ruleById = {};
    st.pages.forEach(function (p) { byId[p.id] = p; });
    st.lenses.forEach(function (L) { rulesOf[L.id] = lensRules(L); rulesOf[L.id].forEach(function (r) { ruleById[r.id] = r; }); });
    function get(rel, s) { return (F[rel] && F[rel][s]) || []; }
    var memo = {};
    function own(pid, L) {
      var p = byId[pid], hits = get("hit", pid).filter(function (r) { return ruleById[r] && rulesOf[L.id].indexOf(ruleById[r]) >= 0; }).map(function (r) { return ruleById[r]; });
      var av = hits.filter(function (r) { return r.effect === "avoid"; });
      if (av.length) return { verdict: "not_suitable", rules: av };
      var res = { verdict: "caution", rules: hits, open: [], unknown: false, unknownOrigin: false };
      var composite = p && p.facts.some(function (f) { return f[0] === "contains"; });
      var known = get("under", pid).some(function (c) { return c !== pid; }) || composite;
      if (!known) { res.unknown = true; return res; }
      if (L.rulings && !composite) {
        if (!get("obtainedSome", pid).length) { res.unknownOrigin = true; return res; }
        if (get("notAllowedBy", pid).indexOf(L.id) >= 0)
          res.open = get("under", pid).filter(function (c) { return byId[c] && byId[c].kind === "process" && L.rulings[c] === undefined; });
      }
      if (hits.length || res.open.length) return res;
      return { verdict: "suitable", rules: [] };
    }
    function one(pid, L) {
      var key = pid + " " + L.id;
      if (memo[key]) return memo[key];
      var v = own(pid, L);
      v.via = [];
      get("contains", pid).forEach(function (c) {
        var cv = own(c, L);
        if (cv.verdict !== "suitable") v.via.push({ item: c, v: cv });
        v.verdict = worst(v.verdict, cv.verdict);
      });
      return (memo[key] = v);
    }
    return { of: one, rulesOf: rulesOf, ruleById: ruleById };
  }

  // Shortest chain of stated or inferred facts from page x to class c, for the "why" line.
  function chain(st, F, x, c, anyForm) {
    var byId = {};
    st.pages.forEach(function (p) { byId[p.id] = p; });
    var prev = {}, q = [x], seen = {}; seen[x] = 1;
    while (q.length) {
      var n = q.shift();
      if (n === c) break;
      var edges = (byId[n] ? byId[n].facts : []).filter(function (f) { return f[0] === "typeOf" || f[0] === "obtainedBy" || (anyForm && f[0] === "madeFrom"); });
      ((F.classifiedAs || {})[n] || []).forEach(function (d) { edges.push(["classifiedAs", d]); });
      edges.forEach(function (f) { if (!seen[f[1]]) { seen[f[1]] = 1; prev[f[1]] = [n, f[0]]; q.push(f[1]); } });
    }
    if (x !== c && !prev[c]) return [];
    var path = [];
    for (var at = c; at !== x; at = prev[at][0]) path.unshift([prev[at][0], prev[at][1], at]);
    return path;
  }

  // HermiT's stored answers: hermit.ingredients[lens][id] is "avoid" or "caution" (absent means suitable);
  // hermit.products[lens][id] is the verdict. Returns how many were checked and the pairs that differ.
  function compare(st, V, hermit) {
    var miss = [], n = 0, lens = {};
    st.lenses.forEach(function (L) { lens[L.id] = L; });
    Object.keys(hermit.ingredients).forEach(function (L) {
      st.pages.filter(function (p) { return p.kind === "ingredient"; }).forEach(function (p) {
        var h = hermit.ingredients[L][p.id], want = h === "avoid" ? "not_suitable" : h === "caution" ? "caution" : "suitable";
        var got = V.of(p.id, lens[L]).verdict;
        n++; if (got !== want) miss.push([p.id, L, got, want]);
      });
      Object.keys(hermit.products[L]).forEach(function (x) {
        var got = V.of(x, lens[L]).verdict;
        n++; if (got !== hermit.products[L][x]) miss.push([x, L, got, hermit.products[L][x]]);
      });
    });
    return { checked: n, misses: miss };
  }

  return { REL: REL, toN3: toN3, parse: parse, verdicts: verdicts, chain: chain, compare: compare, lensRules: lensRules };
})();
if (typeof module !== "undefined") module.exports = OntoCore;
