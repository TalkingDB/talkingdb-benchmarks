// Ontology studio language layer: reads statements ("Potato grows underground.", "Jain does not eat root
// vegetables.") and questions ("Can a Jain eat aloo bhujia?") with fixed patterns. Nothing is guessed: a line or a
// question that fits no pattern comes back as not understood, with a hint. Shared by ontology.html and the Node check.
// ctx: { concept(name) -> id or null, lens(name) -> lens id or null }
var OntoNL = (function () {
  "use strict";

  function clean(s) { return String(s || "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(/[.?!;:]+$/, "").trim(); }
  function key(s) { return clean(s).toLowerCase().replace(/[-_]+/g, " ").replace(/^(?:a|an|the|some)\s+/, "").replace(/\s+/g, " ").trim(); }

  // "a, b and c" -> [a, b, c]; commas inside brackets do not split
  function splitList(s) {
    var protectedText = String(s).replace(/\([^)]*\)/g, function (m) { return m.replace(/,/g, "\u0001").replace(/ and /g, " \u0002 "); });
    return protectedText.split(/\s*,\s*|\s+and\s+|\s*&\s*/i)
      .map(function (x) { return clean(x.replace(/\u0001/g, ",").replace(/ \u0002 /g, " and ")).replace(/^(?:and|or)\s+/i, ""); })
      .filter(Boolean);
  }

  var LENS_VERBS = [
    [/^(?:does not|doesn't|do not|don't|cannot|can't|can not|should not|shouldn't|must not|never)\s+(?:eat|eats|consume|have|drink)\s+/i, "avoid"],
    [/^(?:avoids?|denies|deny|excludes?|forbids?|rejects?)\s+/i, "avoid"],
    [/^(?:is|are)\s+careful\s+with\s+/i, "caution"],
    [/^(?:should\s+)?limits?\s+/i, "caution"],
    [/^(?:allows?|accepts?|permits?|can\s+eat|eats?)\s+/i, "allow"]
  ];
  var FACT_VERBS = [
    [/^(?:is|are)\s+also\s+(?:called|known\s+as)\s+/i, "alias"],
    [/^(?:is|are)\s+(?:an?\s+)?(.+?)\s+that\s+(grows?|has|have|contains?|(?:is|are)\s+made\s+from|(?:is|are)\s+obtained\s+by)\s+(.+)$/i, "define"],
    [/^(?:is|are)\s+(?:a\s+|an\s+)?(?:type|kind|sort)\s+of\s+/i, "typeOf"],
    [/^is[\s-]a\s+/i, "typeOf"],
    [/^(?:is|are)\s+(?:made|prepared)\s+(?:from|of|with)\s+/i, "madeFrom"],
    [/^(?:comes?|is\s+derived)\s+from\s+/i, "madeFrom"],
    [/^(?:is|are)\s+obtained\s+(?:by|through|via)\s+/i, "obtainedBy"],
    [/^(?:contains?|includes?|has\s+ingredients?)\s+/i, "contains"],
    [/^grows?\s+(?:underground|under\s+(?:the\s+)?ground|below\s+(?:the\s+)?ground|in\s+the\s+soil)$/i, "growsUnder"],
    [/^grows?\s+above\s+(?:the\s+)?ground$/i, "growsAbove"],
    [/^(?:is|are)\s+(?:an?\s+)?/i, "typeOf"],
    [/^(?:has|have)\s+/i, "has"]
  ];
  // the subject is everything before the first verb the patterns know
  var SPLIT = /\s+(?=(?:does not|doesn't|do not|don't|cannot|can't|can not|should not|shouldn't|must not|never|avoids?|denies|deny|excludes?|forbids?|rejects?|is careful|are careful|should limit|limits?|allows?|accepts?|permits?|can eat|eats?|is also|are also|is a type|is a kind|is a sort|are a type|are a kind|is-a|is made|are made|is prepared|comes? from|is derived|is obtained|are obtained|contains?|includes?|has ingredients?|grows?|is|are|has|have)\b)/i;

  function lensSubject(subject, ctx) {
    var s = key(subject).replace(/\s+diet$/, "").replace(/\s+(?:people|followers|persons?)$/, "");
    var id = ctx.lens(s) || ctx.lens(s.replace(/s$/, ""));
    var one = /[^s]s$/.test(s) ? s.slice(0, -1) : s;
    return { id: id, name: one ? one.charAt(0).toUpperCase() + one.slice(1) : "" };
  }

  // One statement -> { ok, kind, ... , reads } or { ok: false, hint }
  function parseStatement(line, ctx) {
    var text = clean(line);
    if (!text || /^#|^\/\//.test(text)) return { ok: false, empty: true };
    if (/\b(?:is|are)\s+not\b|\bisn't\b|\baren't\b/i.test(text)) return { ok: false, hint: "Negative facts are not stored. Write what something is, contains or grows from." };
    var m = SPLIT.exec(text);
    if (!m) return { ok: false, hint: "Start with what you describe, then a verb such as is a type of, contains, grows underground, or does not eat." };
    var subject = text.slice(0, m.index), rest = text.slice(m.index + 1);
    var dietSubject = /\bdiet$/i.test(clean(subject));
    for (var i = 0; i < LENS_VERBS.length; i++) {
      var lv = LENS_VERBS[i];
      if (!lv[0].test(rest)) continue;
      var L = lensSubject(subject, ctx);
      var isLens = !!L.id || dietSubject || lv[1] !== "allow";
      if (!isLens) break;   // "Butterfly eats nectar" is not a diet rule
      var body = rest.replace(lv[0], "");
      var anyForm = /\s+in\s+any\s+form$/i.test(body);
      body = body.replace(/\s+in\s+any\s+form$/i, "");
      var exc = [];
      var em = /\s+(?:except|but\s+not|other\s+than)\s+(.+)$/i.exec(body);
      if (em) { exc = splitList(em[1]); body = body.slice(0, em.index); }
      var targets = splitList(body);
      if (!targets.length) return { ok: false, hint: "Say what the lens does not eat, for example: Jain does not eat root vegetables." };
      return { ok: true, kind: "rule", effect: lv[1], lens: L.id, lensName: L.id ? null : L.name, targets: targets, except: exc, anyForm: anyForm };
    }
    for (var j = 0; j < FACT_VERBS.length; j++) {
      var fv = FACT_VERBS[j], fm = fv[0].exec(rest);
      if (!fm) continue;
      var subj = clean(subject).replace(/^(?:a|an|the)\s+/i, "");
      if (!subj) break;
      if (fv[1] === "growsUnder") return { ok: true, kind: "fact", subject: subj, rel: "grows", targets: ["Underground"] };
      if (fv[1] === "growsAbove") return { ok: true, kind: "fact", subject: subj, rel: "grows", targets: ["Above ground"] };
      if (fv[1] === "define") {
        var prop = /grow/i.test(fm[2]) ? "grows" : /made/i.test(fm[2]) ? "madeFrom" : /obtained/i.test(fm[2]) ? "obtainedBy" : /contain/i.test(fm[2]) ? "contains" : "has";
        var value = clean(fm[3]);
        if (prop === "grows") value = /under|below|soil/i.test(value) ? "Underground" : /above/i.test(value) ? "Above ground" : value;
        return { ok: true, kind: "define", subject: subj, genus: clean(fm[1]), prop: prop, value: value };
      }
      var list = fv[1] === "alias" ? splitList(rest.replace(fv[0], "")) : splitList(rest.replace(fv[0], ""));
      if (!list.length) break;
      return { ok: true, kind: fv[1] === "alias" ? "alias" : "fact", subject: subj, rel: fv[1], targets: list };
    }
    return { ok: false, hint: "Not a pattern I know. Try: is a type of, contains, is made from, grows underground, is also called, or a diet rule such as Jain does not eat onion." };
  }

  // Questions -> { kind: "diet" | "isa" | "contains" | "avoids" | "notfor" | "what", ... } or { kind: "unknown" }
  function parseQuestion(q, ctx) {
    var t = clean(q).replace(/^(?:please|tell me|i want to know|do you know)\s+/i, "");
    var low = t.toLowerCase();
    var lensOf = function (s) { var L = lensSubject(s, ctx); return L.id; };
    var thing = function (s) {
      return clean(s).replace(/^(?:a|an|the|some)\s+(?=\S)/i, "")
        .replace(/^(?:food|foods|anything|something|products?|snacks?|drinks?|packets?|packs?|bags?|bottles?|boxes?)\s+(?:of|with|that\s+(?:has|have|contains?)|which\s+(?:has|have|contains?)|containing)\s+/i, "");
    };
    var m;
    // lists and lookups first, so "Which products are not for a Jain?" is not read as a single item
    if ((m = /^(?:which|what)\s+(?:products?|foods?|items?)\s+(?:are|is)\s+not\s+(?:ok\s+|okay\s+|suitable\s+|fine\s+|allowed\s+)?for\s+(.+)$/i.exec(t)) && lensOf(m[1]))
      return { kind: "notfor", lens: lensOf(m[1]) };
    if ((m = /^(?:what|which\s+\w+)\s+(?:does|do|can't|cannot|can\s+not)\s+(.+?)\s+(?:not\s+eat|avoid|deny|eat)$/i.exec(t)) && lensOf(m[1]))
      return { kind: "avoids", lens: lensOf(m[1]) };
    if ((m = /^(?:what|which)\s+(?:products?\s+|foods?\s+|things?\s+)?(?:contains?|has|have|include|includes|uses?)\s+(.+)$/i.exec(t)))
      return { kind: "contains", thing: thing(m[1]) };
    // diet questions; key() drops a leading a, an or the from the lens words
    if ((m = /^as\s+(.+?),?\s+(?:can|may|should)\s+i\s+(?:eat|have|drink|take|consume|use):?\s+(.+)$/i.exec(t)) && lensOf(m[1]))
      return { kind: "diet", lens: lensOf(m[1]), thing: thing(m[2]) };
    if ((m = /^(?:why\s+)?(?:can|may|could|should|would)\s+(.+?)\s+(?:eat|have|drink|take|consume|use):?\s+(.+)$/i.exec(t)) && lensOf(m[1]))
      return { kind: "diet", lens: lensOf(m[1]), thing: thing(m[2]) };
    if ((m = /^(?:why\s+)?(?:is|are)\s+(.+?)\s+(?:not\s+)?(?:ok|okay|fine|safe|allowed|suitable|good|alright)\s+for\s+(.+)$/i.exec(t)) && lensOf(m[2]))
      return { kind: "diet", lens: lensOf(m[2]), thing: thing(m[1]) };
    if ((m = /^why\s+(?:is|are)\s+(.+?)\s+not\s+(?:for\s+)?(.+)$/i.exec(t)) && lensOf(m[2]))
      return { kind: "diet", lens: lensOf(m[2]), thing: thing(m[1]) };
    if ((m = /^(?:is|are)\s+(.+?)\s+(\S+(?:\s+\S+)?)$/i.exec(t)) && lensOf(m[2]) && !/\s(?:a|an)\s/i.test(" " + m[1] + " "))
      return { kind: "diet", lens: lensOf(m[2]), thing: thing(m[1]) };
    if ((m = /^(.+?)\s+(?:in|for|on)\s+(.+?)(?:\s+diet)?$/i.exec(t)) && lensOf(m[2]))
      return { kind: "diet", lens: lensOf(m[2]), thing: thing(m[1]) };
    if ((m = /^(?:is|are)\s+(.+?)\s+(?:a|an)\s+(?:type\s+of\s+|kind\s+of\s+)?(.+)$/i.exec(t)))
      return { kind: "isa", thing: thing(m[1]), cls: clean(m[2]) };
    if ((m = /^(?:what\s+is|what's|what\s+are|who\s+is|define|describe)\s+(.+)$/i.exec(t)))
      return { kind: "what", thing: thing(m[1]) };
    if (low && ctx.concept(t)) return { kind: "what", thing: t };
    return { kind: "unknown" };
  }

  function plural(n) { return /[^aeiou]y$/i.test(n) ? n.slice(0, -1) + "ies" : /(?:s|x|z|ch|sh|o)$/i.test(n) ? n + "es" : n + "s"; }

  // Name lookups over the current pages and lenses: full name, name without a bracketed note, other names, plurals.
  function makeContext(st) {
    var names = {}, lensNames = {};
    var put = function (map, k, id) { k = key(k); if (k && !map[k]) map[k] = id; };
    // exact names and other names win; then names without a bracketed note; then plurals
    st.pages.forEach(function (p) { [p.name].concat(p.alt || []).forEach(function (n) { put(names, n, p.id); }); });
    st.pages.forEach(function (p) { put(names, p.name.replace(/\s*\([^)]*\)\s*/g, " "), p.id); });
    st.pages.forEach(function (p) {
      [p.name, p.name.replace(/\s*\([^)]*\)\s*/g, " ")].concat(p.alt || []).forEach(function (n) { put(names, plural(clean(n)), p.id); put(names, clean(n) + "s", p.id); });
    });
    st.lenses.forEach(function (L) { [L.id, L.name, L.short, L.name.replace(/\s*\([^)]*\)\s*/g, " ")].concat(L.aka || []).forEach(function (n) { put(lensNames, n, L.id); put(lensNames, n + "s", L.id); }); });
    return {
      concept: function (n) { return names[key(n)] || null; },
      lens: function (n) { return lensNames[key(n)] || null; }
    };
  }

  function idFor(name, taken) {
    var base = String(name).replace(/[^A-Za-z0-9 ]/g, " ").trim().split(/\s+/).map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join("") || "Page";
    if (!/^[A-Za-z]/.test(base)) base = "N" + base;
    var id = base, n = 2;
    while (taken[id]) id = base + n++;
    return id;
  }

  // Apply one understood statement to st (pages and lenses). Returns {changes: [...], created: [...]} in plain words.
  function apply(s, st, source) {
    var ctx = makeContext(st), taken = {}, out = { changes: [], created: [] };
    st.pages.forEach(function (p) { taken[p.id] = 1; });
    st.lenses.forEach(function (L) { taken[L.id] = 1; });
    var byId = {}; st.pages.forEach(function (p) { byId[p.id] = p; });
    function page(name) {
      var id = ctx.concept(name);
      if (id) return id;
      var nm = clean(name); nm = nm.charAt(0).toUpperCase() + nm.slice(1);
      id = idFor(nm, taken); taken[id] = 1;
      var p = { id: id, name: nm, kind: "page", alt: [], text: "", facts: [], src: [], history: [] };
      st.pages.push(p); byId[id] = p; ctx = makeContext(st); out.created.push(nm);
      return id;
    }
    function fact(subj, rel, to) {
      var p = byId[subj];
      if (p.facts.some(function (f) { return f[0] === rel && f[1] === to; })) return;
      p.facts.push([rel, to]);
      if (source) (p.factSrc = p.factSrc || {})[rel + " " + to] = source;
      out.changes.push([subj, rel, to]);
    }
    if (s.kind === "fact") { var sid = page(s.subject); s.targets.forEach(function (t) { fact(sid, s.rel, page(t)); }); }
    else if (s.kind === "alias") { var aid = page(s.subject); s.targets.forEach(function (t) { if ((byId[aid].alt || []).indexOf(t) < 0) { byId[aid].alt.push(t); out.changes.push([aid, "alias", t]); } }); }
    else if (s.kind === "define") {
      var did = page(s.subject), g = page(s.genus), v = page(s.value);
      byId[did].def = { genus: g, prop: s.prop, value: v };
      fact(did, "typeOf", g);
      out.changes.push([did, "define", g]);
    } else if (s.kind === "rule") {
      var L = null;
      st.lenses.forEach(function (x) { if (x.id === s.lens) L = x; });
      if (!L) {
        var lid = idFor(s.lensName || "Lens", taken); taken[lid] = 1;
        L = { id: lid, name: s.lensName, short: s.lensName, person: "someone on the " + s.lensName + " lens", about: "", sources: [], rulings: null, why: {}, rules: [], aka: [s.lensName.toLowerCase()], published: false };
        st.lenses.push(L); out.created.push(s.lensName + " (lens)");
      }
      var exc = s.except.map(page);
      s.targets.forEach(function (t) {
        var tid = page(t);
        if (s.effect === "allow") { L.allows = L.allows || []; if (L.allows.indexOf(tid) < 0) L.allows.push(tid); out.changes.push([L.id, "allows", tid]); return; }
        if (L.rules.some(function (r) { return r.effect === s.effect && r.target === tid && !r.with && !!r.anyForm === !!s.anyForm && (r.except || []).join() === exc.join(); })) return;
        L.rules.push({ effect: s.effect, target: tid, except: exc, anyForm: s.anyForm, why: "", sources: source ? [source] : [], written: true });
        out.changes.push([L.id, s.effect, tid]);
      });
    }
    return out;
  }

  // A thing in a question: one known concept, or a list of items ("potato, salt and sunflower oil")
  function resolveThing(text, st) {
    var ctx = makeContext(st), id = ctx.concept(text);
    if (id) return { id: id };
    var items = splitList(text).map(function (t) { return { text: t, id: ctx.concept(t) }; });
    return items.length > 1 ? { items: items } : { unknown: clean(text) };
  }

  return { clean: clean, key: key, splitList: splitList, parseStatement: parseStatement, parseQuestion: parseQuestion,
           makeContext: makeContext, apply: apply, resolveThing: resolveThing, idFor: idFor };
})();
if (typeof module !== "undefined") module.exports = OntoNL;
