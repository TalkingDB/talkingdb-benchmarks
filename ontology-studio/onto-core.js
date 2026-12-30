// Ontology studio core: writes the pages and lenses as N3 for an N3 reasoner (eyeling in the page, EYE runs the
// same file), reads the derived facts back, and turns them into verdicts with the chain that explains each one.
// Shared by ontology.html (inlined by make_ontology.py) and the Node check (check_ontology.mjs).
var OntoCore = (function () {
  "use strict";
  var REL = { typeOf: "is a type of", madeFrom: "is made from", contains: "contains", mayContain: "may contain", obtainedBy: "is obtained by", grows: "grows", has: "has" };
  var ATTR = ["grows", "has"];
  var SAFE = /^[A-Za-z][A-Za-z0-9]*$/;
  function id(x) { if (!SAFE.test(x)) throw new Error("unsafe id: " + x); return ":" + x; }

  // A rule with "with" (a pair rule) hits a product that contains something of the target together with
  // something of one of the "with" classes, such as a pulse together with curd.
  // Meaning of the words. "under" is "is a type of" or "is obtained by", followed any number of steps;
  // "is made from" is followed only by rules that say "in any form". A class with a definition (a genus plus a
  // property value, its differentia) collects everything that meets it. Lens rules may name exceptions.
  // Closed world: a lens that decides by how food is obtained must allow every way an ingredient is obtained.
  // "up" is "under" without the step from a thing to itself, and "viaMade" follows the paths with a "made from" on
  // them; they give the same under and underAny facts as the plain rules, with fewer joins (npm test compares them).
  var RULES = [
    "{ ?x :typeOf ?y } => { ?x :up ?y }.",
    "{ ?x :obtainedBy ?y } => { ?x :up ?y }.",
    "{ ?x :classifiedAs ?y } => { ?x :up ?y }.",
    "{ ?x :up ?y. ?y :up ?z } => { ?x :up ?z }.",
    "{ ?x :up ?y } => { ?x :under ?y }.",
    "{ ?x a :Concept } => { ?x :under ?x }.",
    "{ ?p a :Attribute. ?c ?p ?v. ?x :up ?c } => { ?x ?p ?v }.",
    "{ ?d :genus ?g; :prop ?p; :value ?v. ?x :under ?g. ?x ?p ?v } => { ?x :classifiedAs ?d }.",
    "{ ?x :madeFrom ?y } => { ?x :viaMade ?y }.",
    "{ ?x :up ?a. ?a :madeFrom ?y } => { ?x :viaMade ?y }.",
    "{ ?x :viaMade ?y. ?y :up ?z } => { ?x :viaMade ?z }.",
    "{ ?x :viaMade ?y. ?y :viaMade ?z } => { ?x :viaMade ?z }.",
    "{ ?x :under ?y } => { ?x :underAny ?y }.",
    "{ ?x :viaMade ?y } => { ?x :underAny ?y }.",
    "{ ?x :contains ?y. ?y :contains ?z } => { ?x :contains ?z }.",
    // a type of thandai holds what thandai holds
    "{ ?x :typeOf ?g. ?g :contains ?y } => { ?x :contains ?y }.",
    "{ ?x :typeOf ?g. ?g :mayContain ?y } => { ?x :mayContain ?y }.",
    "{ ?r :except ?e. ?x :under ?e } => { ?x :exempt ?r }.",
    "{ ?r :target ?c. ?x :under ?c. ?SCOPE log:notIncludes { ?x :exempt ?r } } => { ?x :hit ?r }.",
    "{ ?r :target ?c; :anyForm :yes. ?x :underAny ?c. ?SCOPE log:notIncludes { ?x :exempt ?r } } => { ?x :hit ?r }.",
    "{ ?r :pairTarget ?c; :with ?w. ?x :under ?c. ?p :contains ?x. ?p :contains ?y. ?y :under ?w } => { ?p :hit ?r }.",
    // a label's "may contain" warning: the rule would apply if the trace were there, so the answer is check first
    "{ ?p :mayContain ?y. ?y :hit ?r } => { ?p :mayHit ?r }.",
    "{ ?x :under ?p. ?p a :Process } => { ?x :obtainedSome :yes }.",
    "{ ?L :decidesByProcess :yes. ?p a :Process. ?x :under ?p. ?SCOPE log:notIncludes { ?L :allows ?p } } => { ?x :notAllowedBy ?L }."
  ].join("\n");

  // What a rule does not hold for: its own exceptions, plus what the lens itself allows. A rule you wrote keeps only its own:
  // "I am vegan but I eat honey", then "I do not eat honey".
  function exceptFor(L, r) {
    var ex = r.except || [];
    return ex.concat((r.written && !r.fromBase ? [] : L.allows || []).filter(function (a) { return ex.indexOf(a) < 0; }));
  }

  // Every lens rule as one list: written rules plus the rulings of a lens that decides by process. A rule with a verb of its own
  // ("does not wear") is no rule about eating: it is left out here, and forVerb gives the lenses with nothing but those.
  function lensRules(L) {
    // "allows" (for example "Jain diet allows ghee") is an exception to every rule of the lens, rulings included
    var allows = L.allowed || L.allows || [];
    var out = L.rules.map(function (r, n) { return Object.assign({ id: "R" + L.id + "x" + n }, r, { except: exceptFor(L, r) }); });
    if (L.rulings) Object.keys(L.rulings).forEach(function (p) {
      var v = L.rulings[p];
      if (v !== "veg") out.push({ id: "R" + L.id + "x" + p, effect: v === "not" ? "avoid" : "caution", target: p, except: allows.slice(), why: (L.why || {})[p] || "", sources: L.sources, ruling: true });
    });
    return out.filter(function (r) { return r.verb === L.verb; });
  }
  function forVerb(st, verb) {
    return Object.assign({}, st, { lenses: derive(st).lenses.map(function (L) { return Object.assign({}, L, { verb: verb, base: null, rulings: null, allows: [], allowed: [] }); }) });
  }

  // A custom lens names a base lens ("Pescatarian" is based on Vegetarian): it takes every rule and ruling of the base,
  // then its own rules, and allows what the base allows plus its own allows. Run before every use, so a change to the
  // base reaches it. A base that is missing leaves the lens with its own rules only.
  function derive(st) {
    var byId = {};
    st.lenses.forEach(function (L) { byId[L.id] = L; });
    function fill(L, seen) {
      if (!L.base || seen[L.id]) return;
      seen[L.id] = 1;
      var B = byId[L.base], own = L.rules.filter(function (r) { return !r.fromBase; });
      if (!B) { L.rules = own; L.allowed = (L.allows || []).slice(); L.baseMissing = true; return; }
      fill(B, seen);
      L.rules = B.rules.map(function (r) { return Object.assign({}, r, { fromBase: true, except: exceptFor(B, r) }); }).concat(own);
      L.rulings = B.rulings ? Object.assign({}, B.rulings) : null;
      L.why = Object.assign({}, B.why || {}, L.why || {});
      L.allowed = (B.allowed || B.allows || []).concat((L.allows || []).filter(function (a) { return (B.allowed || B.allows || []).indexOf(a) < 0; }));
      delete L.baseMissing;
    }
    st.lenses.forEach(function (L) { fill(L, {}); });
    return st;
  }

  // ---------- provenance (seed format 2.4) ----------
  // A fact is [rel, to] or [rel, to, sourceId]; st.sources[sourceId] is {kind, by, date, url, note}, where kind is
  // written, imported or derived. A fact with no source id comes from st.defaultSource, and the links listed on its
  // concept (page.src) are its sources, as in seed 2.3.
  var SS23 = { kind: "written", by: "Sustainable Shopping food ontology, version 2.3", date: "2026-11-29",
    note: "Hand curated and checked by HermiT 1.3.8. The links listed on a concept are its sources; they were not checked fact by fact." };
  // A 2.3 seed or a saved 2.3 state: add the sources table, and turn the studio's factSrc notes into source ids.
  function upgrade(st) {
    if (!st.sources) { st.sources = { ss23: Object.assign({}, SS23) }; st.defaultSource = "ss23"; }
    st.pages.forEach(function (p) {
      if (!p.factSrc) return;
      p.facts.forEach(function (f) {
        var said = p.factSrc[f[0] + " " + f[1]];
        if (!said || f[2]) return;
        var date = (/\d{4}-\d{2}-\d{2}/.exec(said) || [""])[0], sid = "studio" + date.replace(/\D/g, "");
        if (!st.sources[sid]) st.sources[sid] = { kind: "written", by: "you, in the studio", date: date, note: said };
        f[2] = sid;
      });
      delete p.factSrc;
    });
    return st;
  }
  // f is a fact [rel, to, source, proposal] or a definition {genus, prop, value, src}. A fact that came in as a
  // proposal also says who accepted it and when.
  function provOf(st, pid, f) {
    var p = (st.pages || []).find(function (x) { return x.id === pid; }) || {}, srcs = st.sources || {};
    var own = f && (f[2] || f.src), s = own ? srcs[own] : srcs[st.defaultSource];
    if (!s) return { kind: "written", by: "", date: "", links: p.src || [], note: "No source is recorded." };
    return { id: own || st.defaultSource, kind: s.kind, by: s.by || "", date: s.date || "", links: s.url ? [s.url] : own ? [] : (p.src || []), note: s.note || "",
             accepted: f && f[3] && (st.accepted || {})[f[3]] };
  }
  // Each sense of a word, judged on its own: when all agree, the answer holds whichever sense was meant.
  function sensesVerdict(V, ids, L) {
    var by = ids.map(function (x) { return { id: x, verdict: V.of(x, L).verdict }; });
    return { verdict: by.every(function (x) { return x.verdict === by[0].verdict; }) ? by[0].verdict : null, by: by };
  }
  var IRI_OK = /^https?:\/\/[^\s<>"{}|^`\\]+$/;
  function lit(v) { return JSON.stringify(String(v)); }
  // Provenance as PROV-O, for the download only. A quoted fact { :a :p :b } is a term, not a claim, so the reasoner's
  // answers do not change (npm test checks that).
  function provN3(st) {
    var out = ["@prefix prov: <http://www.w3.org/ns/prov#>.", "@prefix xsd: <http://www.w3.org/2001/XMLSchema#>."];
    var srcs = st.sources || {};
    Object.keys(srcs).forEach(function (k) {
      var s = srcs[k];
      if (!SAFE.test(k)) return;
      out.push(":src_" + k + " a prov:Entity; :kind " + lit(s.kind) + "; prov:wasAttributedTo " + lit(s.by || "") +
        (/^\d{4}-\d{2}-\d{2}$/.test(s.date || "") ? "; prov:generatedAtTime " + lit(s.date) + "^^xsd:date" : "") +
        (s.url && IRI_OK.test(s.url) ? "; prov:wasDerivedFrom <" + s.url + ">" : "") + ".");
    });
    var iris = function (list) { return (list || []).filter(function (u) { return IRI_OK.test(u); }).map(function (u) { return "<" + u + ">"; }); };
    st.pages.forEach(function (p) {
      if (iris(p.src).length) out.push(id(p.id) + " prov:wasDerivedFrom " + iris(p.src).join(", ") + ".");
      p.facts.forEach(function (f) {
        var k = f[2] || st.defaultSource;
        [k].concat((f[4] || []).map(function (x) { return x[0]; })).forEach(function (k) { // f[4]: the sources of the same fact on a concept merged into this one
          if (k && srcs[k] && SAFE.test(k)) out.push("{ " + id(p.id) + " :" + f[0] + " " + id(f[1]) + " } prov:wasDerivedFrom :src_" + k + ".");
        });
      });
    });
    st.lenses.forEach(function (L) { if (iris(L.sources).length) out.push(id(L.id) + " prov:wasDerivedFrom " + iris(L.sources).join(", ") + "."); });
    return out.join("\n");
  }

  // st: {pages: [{id, kind, facts: [[rel, to, source?]], def}], lenses: [{id, rules, rulings}]}; opts.prov adds PROV-O
  function toN3(st, opts) {
    derive(st);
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
    if (opts && opts.prov) st.lenses.forEach(function (L) { L.rules.forEach(function (r, n) {
      if (r.verb !== L.verb) out.push(id("R" + L.id + "x" + n) + " :verb " + lit(r.verb) + "; :ofLens " + id(L.id) + "; :target " + id(r.target) + (r.except || []).map(function (e) { return "; :except " + id(e); }).join("") + (r.anyForm ? "; :anyForm :yes" : "") + ".");
    }); });
    if (opts && opts.prov) out.push(provN3(st));
    out.push(RULES);
    return out.join("\n") + "\n";
  }

  // The groups a label names ("vegetables").
  function groupsOn(byId, id) {
    var p = byId[id] || {};
    return !p.stated ? [] : p.facts.map(function (f) { return f[1]; }).filter(function (c) { return byId[c] && byId[c].kind === "class"; });
  }

  // The pages one answer rests on: the seeds, everything their facts lead to, and every definition (a definition
  // collects members by itself, so nothing leads to it). A question about one thing reasons over these only.
  // also: pages that come along by themselves, without everything in their group
  function slice(pages, seeds, also) {
    var byId = {}, keep = {}, kinds = {}, q = seeds.concat(also || []);
    pages.forEach(function (p) {
      byId[p.id] = p; if (p.def) q.push(p.id);
      p.facts.forEach(function (f) { if (f[0] === "typeOf") (kinds[f[1]] = kinds[f[1]] || []).push(p.id); });
    });
    // a label that names a group ("vegetables") rests on everything in the group
    seeds.forEach(function (x) {
      everyOne(groupsOn(byId, x));
    });
    function everyOne(open) {
      for (var seen = {}, k; open.length;) if (!seen[k = open.pop()]) { seen[k] = 1; q.push(k); open = open.concat(kinds[k] || []); }
    }
    while (q.length) {
      var x = q.pop(), p = byId[x];
      if (keep[x] || !p) continue;
      keep[x] = 1;
      p.facts.forEach(function (f) { q.push(f[1]); });
      if (p.def) q.push(p.def.genus, p.def.value);
      if (p.canBe) everyOne([p.canBe]);
      (p.oneOf || []).forEach(function (o) { q.push(o); });
    }
    return pages.filter(function (p) { return keep[p.id]; });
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
    derive(st);
    var byId = {}, rulesOf = {}, ruleById = {};
    st.pages.forEach(function (p) { byId[p.id] = p; });
    st.lenses.forEach(function (L) { rulesOf[L.id] = lensRules(L); rulesOf[L.id].forEach(function (r) { ruleById[r.id] = r; }); });
    function get(rel, s) { return (F[rel] && F[rel][s]) || []; }
    var lensById = {};
    st.lenses.forEach(function (L) { lensById[L.id] = L; });
    // an EU allergen lens, a diet written with "allergic to", a lens whose base is gone, or a lens built on one (seen stops a loop)
    function allergenLens(L) {
      for (var x = L, seen = {}; x && !seen[x.id]; seen[x.id] = 1, x = lensById[x.base]) if (x.group === "EU allergens" || x.allergy || x.baseMissing) return true;
      return false;
    }
    // An exception that holds only inside a type of product ("I am vegetarian but I eat candies with gelatin"):
    // L.exceptions [{ allow, within, by, at, said }]. Inside a product under "within", an item under "allow" is
    // cleared, and the verdict lists the exception it used. Returns that exception, or null.
    function clearedBy(pid, y, L) {
      var inside = get("under", pid), uy = get("under", y);
      if (get("hit", y).some(function (r) { var x = ruleById[r]; return x && x.written && !x.fromBase && x.effect === "avoid" && rulesOf[L.id].indexOf(x) >= 0 && !(x.within || []).some(function (w) { return inside.indexOf(w) >= 0; }); })) return null;
      return (L.exceptions || []).filter(function (e) { return e.within && inside.indexOf(e.within) >= 0 && uy.indexOf(e.allow) >= 0; })[0] || null;
    }
    // the names of a page as whole words, "beans" and "bean" alike, and "chillies", "chilis" and "chilli": " kidney bean "
    var wordsOf = {};
    function words(n) { return " " + String(n).toLowerCase().replace(/\([^)]*\)/g, " ").split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(function (w) { return w.replace(/ies$/, "i").replace(/oes$/, "o").replace(/([^s])s$/, "$1").replace(/(?:ie|y)$/, "i").replace(/ll/g, "l"); }).join(" ") + " "; }
    function namesOf(id) { var p = byId[id]; return wordsOf[id] = wordsOf[id] || (p ? [p.name].concat(p.alt || []).map(words) : []); }
    // a written "avoids rice", and White rice: its name says rice and no fact does. The rule it may fall under, or null.
    // { target, said: the word it was found by, as: the other name of this page it was found in, if not its main one }
    function namedLike(pid, L) {
      var found = null, all = function (id) { return [byId[id].name].concat(byId[id].alt || []); };
      rulesOf[L.id].some(function (r) {
        if (!r.written || r.effect !== "avoid" || r.with || (r.except || []).some(function (e) { return get("under", pid).indexOf(e) >= 0; })) return false;
        // what you typed, and the names of what it means. A shorter other name is only its general kind ("bean" of "kidney
        // beans", "starch" of "corn starch"): it holds back a food only when that food does not say which one it is
        var typed = (r.words || []).map(words), names = namesOf(r.target), ends = function (w, n) { return w !== n && w.slice(-n.length) === n; };
        var kind = names.map(function (n, i) { return i && typed.length && (typed.some(function (w) { return ends(w, n); }) || (!/\S \S/.test(n) && ends(names[0], n))); });
        return namesOf(pid).some(function (n, i) { return typed.concat(names).some(function (w, k) {
          if (w.trim().length < 2 || n.indexOf(w) < 0 || (kind[k - typed.length] && get("under", pid).indexOf("UnstatedSource") < 0)) return false;
          return found = { target: r.target, said: (k < typed.length ? r.words[k] : all(r.target)[k - typed.length]).replace(/\s*\([^)]*\)/g, ""), as: i ? all(pid)[i] : null };
        }); });
      });
      return found;
    }
    function contents(id) { return byId[id].facts.some(function (f) { return f[0] === "contains" || f[0] === "mayContain"; }); }
    // The groups a page is under when nothing is written about any of them, neither what they are nor what is in them:
    // "Keema is a type of minced meat" says nothing about keema while minced meat is only a name (benchmarks#49)
    function blankGroups(pid) {
      var groups = get("under", pid).filter(function (c) { return c !== pid && byId[c] && byId[c].kind !== "process"; });
      if (groups.some(function (c) { return byId[c].kind === "class" || contents(c); })) return [];
      return groups.sort(function (a, b) { return get("under", a).length - get("under", b).length; }); // the topmost first
    }
    // "Vegetable fat" does not say which plant it is from: the oils it can be that this lens avoids. A group whose members
    // leave that open names what they can be (canBe). One that says what it is made from is that (benchmarks#50)
    function canBe(pid, L) {
      var up = get("under", pid), open = up.filter(function (c) { return byId[c] && byId[c].canBe; })[0];
      if (!open || get("viaMade", pid).length) return [];
      return st.pages.filter(function (p) {
        var u = get("under", p.id);
        return p.kind !== "class" && u.indexOf(byId[open].canBe) >= 0 && u.indexOf(open) < 0 && own(p.id, L).verdict === "not_suitable" &&
          own(p.id, L).rules.some(function (r) { return !(r.except || []).some(function (e) { return up.indexOf(e) >= 0; }); });
      }).map(function (p) { return p.id; });
    }
    var memo = {};
    // says: the label that holds it prints what is in it (told, below)
    function own(pid, L, says) {
      var p = byId[pid], hits = get("hit", pid).filter(function (r) { return ruleById[r] && rulesOf[L.id].indexOf(ruleById[r]) >= 0; }).map(function (r) { return ruleById[r]; });
      // a label word with two senses is one of them, not known which: if every sense gets the same verdict that is the
      // answer, otherwise check first and ask which one
      if (p && p.oneOf && p.oneOf.length) {
        var vs = p.oneOf.map(function (x) { return own(x, L); });
        // a sense with a reason speaks before one with only the general caveat
        if (vs.every(function (x) { return x.verdict === vs[0].verdict; })) return Object.assign({}, vs.filter(function (x) { return !x.noRule; })[0] || vs[0], { oneOf: p.oneOf });
        return { verdict: "caution", rules: [], open: [], may: [], mayItems: [], mayUnknown: [], unknown: false, unknownOrigin: false, ambiguous: p.oneOf };
      }
      var av = hits.filter(function (r) { return r.effect === "avoid"; });
      if (av.length) return { verdict: "not_suitable", rules: av };
      var res = { verdict: "caution", rules: hits, open: [], unknown: false, unknownOrigin: false };
      var mayFacts = get("mayContain", pid);
      res.may = get("mayHit", pid).filter(function (r) { return ruleById[r] && rulesOf[L.id].indexOf(ruleById[r]) >= 0; }).map(function (r) { return ruleById[r]; });
      res.mayUnknown = mayFacts.filter(function (y) { return !get("under", y).some(function (c) { return c !== y; }); });
      // a trace the lens does not clear is check first: one a rule of the lens hits, or one that is not Yes on its own
      // (a way of obtaining the lens does not rule on, for example). Decided by Aaron in chat on 8 Dec 2026.
      res.excepted = [];
      res.mayItems = mayFacts.filter(function (y) {
        if (res.mayUnknown.indexOf(y) >= 0) return false;
        var yr = one(y, L), yv = item(pid, y, L, true).group ? "caution" : yr.verdict, e = yv !== "suitable" && clearedBy(pid, y, L);
        if (e) res.excepted.push({ item: y, exception: e, was: yv, may: true });
        // a trace that is check first only because no rule applies (tsa#65) adds no reason of its own
        return yv !== "suitable" && !e && !caveat(yr);
      });
      var composite = p && contents(pid);
      var known = get("under", pid).some(function (c) { return c !== pid; }) || composite;
      if (!known) { res.unknown = true; return res; }
      // what the lens allows ("vegetarian with egg") is cleared whatever way it is obtained
      var allowed = (L.allowed || L.allows || []).some(function (a) { return get("under", pid).indexOf(a) >= 0; });
      var blank = allowed ? [] : blankGroups(pid);
      if (blank.length) { res.unknownGroup = blank; return res; }
      // a type of product with nothing on record about what is in it: finding no rule proves nothing (benchmarks#36).
      // "Made from" does not count: a lens follows it only for a rule that says "in any form".
      if (!says && !allowed && pid !== "Product" && get("under", pid).indexOf("Product") >= 0 && !p.facts.some(function (f) { return f[0] === "contains"; })) { res.unknownContents = true; return res; }
      // the contents of a dish decide; meat or a vegetable with salt in it still comes from somewhere itself
      var raw = get("under", pid).indexOf("Ingredient") >= 0 && get("under", pid).indexOf("Product") < 0;
      if (L.rulings && (raw || !composite) && !allowed && !says) {
        if (!get("obtainedSome", pid).length) { res.unknownOrigin = true; return res; }
        if (get("notAllowedBy", pid).indexOf(L.id) >= 0)
          res.open = get("under", pid).filter(function (c) { return byId[c] && byId[c].kind === "process" && L.rulings[c] === undefined; });
      }
      if (hits.length || res.open.length || res.may.length || res.mayItems.length || res.mayUnknown.length) return res;
      if (!allowed && (res.named = namedLike(pid, L))) return res;
      var can = allowed ? [] : canBe(pid, L);
      if (can.length) { res.canBe = can; return res; }
      // an allergen lens never says Yes: finding no rule does not prove a food is free of the allergen (tsa#65)
      if (allergenLens(L)) { res.noRule = true; return res; }
      return { verdict: "suitable", rules: [] };
    }
    // The label says what is in an item: each time it names it, the brackets behind it hold one of the group ("vegetables
    // (tomato)"). A type of product is never settled: nobody says what the brackets behind "marshmallow" leave out.
    function told(pid, c) {
      var all = ((byId[pid] || {}).stated || {})[c];
      return !!all && all.every(function (xs) {
        return xs.some(function (x) { return x && x !== c && get("under", x).indexOf(c) >= 0; });
      });
    }
    // "vegetables" on a label does not say which: never Yes while one of them is a No ("potato", for a Jain)
    function item(pid, c, L, trace) {
      var says = !trace && told(pid, c), v = own(c, L, says);
      if ((v.verdict !== "suitable" && !v.noRule) || says || groupsOn(byId, pid).indexOf(c) < 0) return v;
      var no = st.pages.filter(function (p) { return p.kind !== "class" && get("under", p.id).indexOf(c) >= 0 && one(p.id, L).verdict === "not_suitable"; });
      return no.length ? { verdict: "caution", rules: [], open: [], may: [], mayItems: [], mayUnknown: [], group: no.map(function (p) { return p.id; }) } : v;
    }
    function one(pid, L) {
      var key = pid + " " + L.id;
      if (memo[key]) return memo[key];
      var v = own(pid, L);
      v.via = [];
      v.excepted = v.excepted || [];
      get("contains", pid).forEach(function (c) {
        var cv = item(pid, c, L), e = cv.verdict !== "suitable" && clearedBy(pid, c, L);
        if (e) { v.excepted.push({ item: c, exception: e, was: cv.verdict }); return; }
        // an item that is check first only because no rule applies still sets the verdict, but is not a step of the why
        if (cv.verdict !== "suitable" && !cv.noRule) v.via.push({ item: c, v: cv });
        v.verdict = worst(v.verdict, cv.verdict);
      });
      return (memo[key] = v);
    }
    return { of: one, rulesOf: rulesOf, ruleById: ruleById };
  }

  // The group a page has something in it from ("Kesar thandai is a type of thandai", and thandai contains milk), or null
  // when that is written of the page itself or of something in it.
  function heldBy(st, F, pid, x) {
    var byId = {}, has = function (id) { return byId[id] && byId[id].facts.some(function (f) { return f[0] === "contains" && (f[1] === x || ((F.contains || {})[f[1]] || []).indexOf(x) >= 0); }); };
    st.pages.forEach(function (p) { byId[p.id] = p; });
    return has(pid) ? null : ((F.under || {})[pid] || []).filter(has)[0] || null;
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
      // a page added from an accepted import (p.from) has no HermiT verdict to compare with
      st.pages.filter(function (p) { return p.kind === "ingredient" && !p.from; }).forEach(function (p) {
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

  // check first only because no rule applies: a general caveat, not a reason (tsa#65)
  function caveat(v) { return !!v.noRule && v.verdict === "caution" && !v.via.length; }

  // Several lenses at once ("a Jain and nut free person"): the strictest verdict wins, and the answer names the lens
  // or lenses that gave it. A lens with only the general caveat found nothing, so it decides nothing (benchmarks#32).
  function compose(V, id, lenses) {
    var by = lenses.map(function (L) { var v = V.of(id, L); return { lens: L.id, short: L.short, v: v, caveat: caveat(v) }; });
    var top = by.reduce(function (w, x) { return worst(w, x.v.verdict); }, "suitable");
    return { verdict: top, by: by, decided: top === "suitable" ? [] : by.filter(function (x) { return x.v.verdict === top && !x.caveat; }).map(function (x) { return x.lens; }) };
  }

  // What would settle a check first: one plain sentence per open question, for the page and for what it contains.
  function settle(st, v, id, L) {
    var byId = {}, out = [];
    st.pages.forEach(function (p) { byId[p.id] = p; });
    var name = function (x) { return byId[x] ? byId[x].name : x; };
    var add = function (s) { if (out.indexOf(s) < 0) out.push(s); };
    function reasons(pid, r) {
      if (!r || r.verdict !== "caution") return;
      var n = name(pid);
      if (r.ambiguous) add("“" + n + "” can mean " + r.ambiguous.map(name).join(" or ") + ", and they get different answers. Say which one.");
      if (r.group) add(n + " is a group, and which one is in it is not stated. " + name(r.group[0]) + ", one of them, is a No for " + L.short + ". Ask the maker.");
      if (r.unknown && byId[pid] && byId[pid].settle) add(byId[pid].settle);
      else if (r.unknown) add("Nothing is known about " + n + ". Writing what it is (“" + n + " is a type of …”) or what it is made from would settle it.");
      if (r.unknownGroup) add("Nothing is known about " + name(r.unknownGroup[0]) + ", and " + n + " is a type of it. Writing what " + name(r.unknownGroup[0]) + " is (“" + name(r.unknownGroup[0]) + " is a type of …”) or what is in it would settle it.");
      if (r.canBe) add("The label does not say which plant " + n + " is from. " + name(r.canBe[0]) + ", one it can be, is a No for " + L.short + ". Ask the maker.");
      if (r.unknownContents) add("What is in " + n + " is not on record. Read the label, or write it (“" + n + " contains …”), to settle it.");
      if (r.named) add((r.named.as ? n + " is also called “" + r.named.as + "”, which has “" : "The name of " + n + " has “") + r.named.said + "” in it, and nothing on record says whether it is a kind of " + name(r.named.target) + ". If it is, write “" + n + " is a type of " + name(r.named.target) + "”. If " + L.short + " allows it, write the rule again with “except " + n + "”.");
      if (r.unknownOrigin) add("How " + n + " is obtained is not stated, and " + L.short + " decides by how food is obtained. Writing it (“" + n + " is obtained by …”) would settle it.");
      (r.open || []).forEach(function (pr) { add(L.short + " has no ruling on " + name(pr) + ". A ruling on it from a source the lens follows would settle " + n + "."); });
      (r.rules || []).filter(function (x) { return x.effect === "caution"; }).forEach(function (x) {
        add(L.short + " says check first for " + name(x.target) + (x.why ? " (" + x.why.replace(/[.\s]+$/, "") + ")" : "") + ". How " + n + " was made, or the practice you follow, settles it: ask the maker, or write your own rule.");
      });
      // a dish's "may contain" comes from what recipes for it can use, not from a label
      var dish = byId[pid] && byId[pid].dish, says = dish ? "Recipes for " + n + " can use " : "The label says it may contain ";
      (r.mayItems || []).forEach(function (y) { add(says + name(y) + ". Ask " + (dish ? "how it was made" : "the maker") + " whether " + name(y) + " is present, or treat it as present if a trace matters to you."); });
      (r.mayUnknown || []).forEach(function (y) { add(says + name(y) + ", which the ontology does not know. Write what " + name(y) + " is."); });
    }
    reasons(id, v);
    (v.via || []).forEach(function (x) { reasons(x.item, x.v); });
    // said only when nothing else was found, so a real reason (the lecithin rule, say) is never pushed down (tsa#65)
    if (!out.length && v.noRule && L.baseMissing) add("The lens " + L.short + " was built on is no longer here, so I cannot say Yes. Write that one again.");
    if (!out.length && v.noRule) add("I found nothing against " + name(id) + " for " + L.short + ", and I cannot prove it is safe. The label or the maker settles it.");
    return out;
  }

  return { REL: REL, RULES: RULES, toN3: toN3, parse: parse, slice: slice, verdicts: verdicts, chain: chain, compare: compare, lensRules: lensRules, forVerb: forVerb, derive: derive,
           upgrade: upgrade, provOf: provOf, sensesVerdict: sensesVerdict, compose: compose, settle: settle, heldBy: heldBy };
})();
if (typeof module !== "undefined") module.exports = OntoCore;
