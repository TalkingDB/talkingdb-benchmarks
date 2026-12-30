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

  // The verbs besides eat that a lens can have a rule for. To teach one more, add it here: "wear|carry" (benchmarks#47)
  var VERBS = "wear";
  var LENS_VERBS = [
    [new RegExp("^(?:does not|doesn't|do not|don't|cannot|can't|can not|should not|shouldn't|must not|never)\\s+(" + VERBS + ")s?\\s+", "i"), "avoid"],
    [/^(?:does not|doesn't|do not|don't|cannot|can't|can not|should not|shouldn't|must not|never)\s+(?:eat|eats|consume|have|drink)\s+/i, "avoid"],
    [/^(?:avoids?|denies|deny|excludes?|forbids?|rejects?)\s+/i, "avoid"],
    [/^(?:is|are|am)\s+careful\s+with\s+/i, "caution"],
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
  var SPLIT = /\s+(?=(?:does not|doesn't|do not|don't|cannot|can't|can not|should not|shouldn't|must not|never|avoids?|denies|deny|excludes?|forbids?|rejects?|is careful|are careful|am careful|should limit|limits?|allows?|accepts?|permits?|can eat|eats?|is also|are also|is a type|is a kind|is a sort|are a type|are a kind|is-a|is made|are made|is prepared|comes? from|is derived|is obtained|are obtained|contains?|includes?|has ingredients?|grows?|is|are|has|have)\b)/i;

  function lensSubject(subject, ctx) {
    var s = key(subject).replace(/\s+diet$/, "").replace(/\s+(?:people|followers|persons?)$/, "");
    var id = ctx.lens(s) || ctx.lens(s.replace(/s$/, ""));
    var one = /[^s]s$/.test(s) ? s.slice(0, -1) : s;
    return { id: id, name: one ? one.charAt(0).toUpperCase() + one.slice(1) : "" };
  }

  // "any pork, eggs nor honey at all" -> pork, eggs, honey
  function foods(s) {
    return splitList(String(s).replace(/\s+at\s+all\s*$/i, "").replace(/\s+n?or\s+/gi, ", ")).map(function (w) { return w.replace(/^(?:any|all)\s+/i, ""); });
  }

  // A custom lens in a few words: a lens, then what is also eaten ("vegan with honey", "vegetarian who eats egg") or
  // not ("vegetarian without dairy", "... but no onion"). Returns { base, allow, avoid, text } or null when the first
  // words are not a lens or nothing follows them.
  var CONN = /\s+((?:(?:but|and)\s+)?with(?:out|\s+no)?|plus|minus|(?:but|who|that|and)\s+(?:also\s+)?eats?|(?:but|who|that|and)\s+(?:does\s+not|doesn't|do\s+not|don't|never)\s+eats?|but\s+(?:not|no)|and\s+no)\s+/i;
  function lensPhrase(text, ctx) {
    var t = clean(text).replace(/,\s*(?=(?:but|and|who|that|with|plus|minus)\b)/gi, " ");
    var parts = t.split(new RegExp(CONN.source, "gi"));
    if (parts.length < 3) return null;
    // "without candies with gelatin": the "with" belongs to the candies, and what is eaten is not said
    for (var g = 3; g < parts.length; g += 2) if (/^with$/i.test(parts[g]) && /out$|minus|not|n't|never|no$/i.test(parts[g - 2])) return null;
    // "eats candies with gelatin": a "with" right after what is eaten says where it is eaten, not a second allowance
    for (var j = 3; j + 1 < parts.length; j += 2) if (/^with$/i.test(parts[j]) && /eats?$/i.test(parts[j - 2])) { parts.splice(j - 1, 3, parts[j - 1] + " with " + parts[j + 1]); j -= 2; }
    var base = lensSubject(parts[0], ctx).id;
    if (!base) return null;
    var out = { base: base, baseName: lensSubject(parts[0], ctx).name, allow: [], avoid: [], within: [], text: key(t) };
    for (var i = 1; i + 1 < parts.length; i += 2) {
      var words = foods(parts[i + 1]);
      if (!words.length) return null;
      var no = /out$|minus|not|n't|never|no$/i.test(parts[i]);
      if (!no && /\bnor\b/i.test(parts[i + 1])) return null;   // "eats prawns nor garlic" says neither
      words.forEach(function (w) {
        // only inside a kind of product: "candies with gelatin", "candies that contain gelatin", "gelatin in candies"
        var m = !no && /^(.+?)\s+(?:with|that\s+contains?|containing)\s+(.+)$/i.exec(w), n = !no && !m && /^(.+?)\s+in\s+(.+)$/i.exec(w);
        if (m || n) out.within.push({ allow: clean(m ? m[2] : n[1]), within: clean(m ? m[1] : n[2]) });
        else (no ? out.avoid : out.allow).push(w);
      });
    }
    return out;
  }

  // In a lens phrase a food means its kind when the ontology has one by the same name: "egg" is Egg (kind), so egg
  // in any form is allowed, not only the one ingredient called Egg. Every name counts, so it stays so when one is renamed.
  function kindOf(id, byId) {
    var p = byId[id], k = null, names = function (x) { return [x.name].concat(x.alt || []); };
    if (!p) return id;
    var own = names(p).map(key);
    p.facts.forEach(function (f) {
      var c = byId[f[1]];
      if (f[0] === "typeOf" && c && names(c).some(function (n) { return /\(kind\)\s*$/i.test(n) && own.indexOf(key(n.replace(/\s*\(kind\)\s*$/i, ""))) >= 0; })) k = c.id;
    });
    return k || id;
  }

  // A lens for one question ("Can a vegan with honey eat ...?"), never stored. A word the ontology does not know, or
  // knows in two meanings, is reported instead: { problems: [{ word, ids }] }.
  function lensFromPhrase(ph, st) {
    if (!ph) return { problems: [{ word: "", ids: [] }] };
    var ctx = makeContext(st), problems = [];
    var find = function (w) {
      var c = ctx.kinds(w);
      if (c.length !== 1) { problems.push({ word: clean(w), ids: c }); return null; }
      return c[0];
    };
    var allow = ph.allow.map(find), rules = [];
    ph.avoid.forEach(function (w) {
      var c = ctx.covers(w);
      if (!c.length) find(w);
      c.forEach(function (a) { rules.push({ effect: "avoid", target: a, except: [], anyForm: true, why: "", sources: [], written: true, words: [key(w)] }); });
      ctx.free(w).forEach(function (r) { if (r.effect === "caution") rules.push(Object.assign({}, r, { written: true })); });
    });
    var within = (ph.within || []).map(function (x) { var c = ctx.senses(x.within); if (c.length !== 1) problems.push({ word: clean(x.within), ids: c }); return { allow: find(x.allow), within: c[0], by: "your question", said: ph.text }; });
    if (problems.length) return { problems: problems };
    allow.forEach(function (a) { lift(rules, a, st); });
    var name = ph.text.charAt(0).toUpperCase() + ph.text.slice(1);
    return { lens: { id: "ZzLens", name: name, short: name, person: (/^[aeiou]/.test(ph.text) ? "an " : "a ") + ph.text, about: "", sources: [],
      rulings: null, why: {}, published: false, base: ph.base, allows: allow, aka: [], exceptions: within,
      rules: rules } };
  }

  // a food and everything it is a type of or made from
  function above(id, st) {
    var facts = {}, up = {}, todo = [id];
    st.pages.forEach(function (p) { facts[p.id] = p.facts; });
    while (todo.length) { var x = todo.pop(); if (up[x]) continue; up[x] = 1; (facts[x] || []).forEach(function (f) { if (f[0] === "typeOf" || f[0] === "madeFrom") todo.push(f[1]); }); }
    return up;
  }
  // what you eat is taken out of the rules you wrote that cover it; within: only inside those products
  function lift(rules, a, st, within) {
    var up = above(a, st), k = within ? "within" : "except", v = within || a;
    rules.forEach(function (r) { if (r.written && !r.verb && !r.fromBase && up[r.target] && (r[k] || []).indexOf(v) < 0) r[k] = (r[k] || []).concat(v); });
  }

  // "I ..." in one shape, so every sentence about you is your own diet or is not read: { text, allergy, reason, also }, or { hint }.
  // A reason is left out only when it is nothing but a reason. One that names a food or a diet, or runs on, is handed back.
  var ONE = "Write one sentence for each, for example \u201cI am vegetarian\u201d, then \u201cI do not eat onion\u201d.";
  function aboutYou(text, ctx) {
    var t = text.replace(/^my(?:\s+own)?\s+(?:diet|lens)\s+(?:is|means)\s+/i, "I am ").replace(/\bi\s*(?:'ll|'d\s+rather)\b/gi, "I").replace(/^i\s*,\s*personally\s*,\s*/i, "I ").replace(/\bi\s*'m\b/gi, "I am").replace(/\bi\s*'ve\b/gi, "I have"), out = { also: [] };
    // "We avoid nuts": a diet is one person's, and "We" is not the name of a lens
    if (/^(?:we|me\s+and|my\s+\w+\s+and\s+(?:i|me))\s.*\b(?:avoid|eat|allergic|intolerant)\b/i.test(t)) return { hint: "I read only sentences that start with \u201cI\u201d as your own diet. " + ONE };
    // "I" as the speaker anywhere, not a numeral ("Caramel I is ...") and not a question ("Can I eat ...")
    if (!/^i\s+(?:and|or)\b|(?:^|[\s,;(])i(?:['\s,]\s*)(?!(?:is|are|was|does|has|contains?|comes?|grows?|and|or)\b)/i.test(t) || /^(?:can|could|may|might|should|shall|do|does|is|am|are|what|which|when\s+can|how)\b/i.test(t)) return null;
    out.allergy = /\ballerg|\bintoleran|\bco?eliac/i.test(t);
    t = t.replace(/,?\s*\bsince\s+(?:19|20)\d\d\b,?/gi, " ").trim();
    t = t.replace(/^(?:because|since|as)\s+(.+)[,\s]\s*(?=i\s)/i, function (all, why) { out.reason = clean(why.replace(/,\s*$/, "")); return ""; })
      .replace(/,?\s+(?:because|since)\s+(.+)$/i, function (all, why) { out.reason = (out.reason ? out.reason + "; " : "") + clean(why); return ""; });
    t = t.replace(/^(?:(?:also|now|personally|and|so|but)\s*,?\s+)+(?=i\s)/i, "")
      .replace(/^i\s+(?:(?:also|always|really|strictly|personally|still|now|just|simply|usually|sometimes|only|must|should|need\s+to|have\s+to|try\s+to|want\s+to|prefer\s+to)\s+)+(?=(?:avoid|do|don't|can|cannot|can't|never|am|have|eat|limit|must|should)\b)/i, "I ")
      .replace(/^i\s+am\s+(?:also|still|now|strictly)\s+/i, "I am ")
      .replace(/^i\s+(?:am|have)\s+(?:an?\s+)?co?eliac(?:\s+disease)?$/i, "I am gluten free")
      .replace(/^i\s+(?:am|have)\s+(?:an?\s+)?(?:allergic|intolerant|allergy|allergies|intolerance)\s+to\s+/i, "I am allergic to ")
      .replace(/^i\s+(?:am|have)\s+(?:an?\s+)?(.+?)[\s-]+(?:intolerant|intolerance|allergy|allergies)$/i, "I am allergic to $1");
    t = t.replace(/^i\s+(?:follow|keep|am\s+on)\s+(?:an?\s+)?(.+?)\s+diet$/i, "I am $1").replace(/^(i\s+am\s+allergic\s+to\s+)(?:(?:an?|severe|serious|bad|strong|mild)\s+)+/i, "$1");
    if (!/^i\s/i.test(t)) return { hint: "I read only sentences that start with \u201cI\u201d as your own diet. " + ONE };
    if (out.reason) {
      var ill = /^(?:i\s+(?:am|have)\s+|of\s+)?(?:an?\s+)?(?:(?:allergic|intolerant|allergy|intolerance)(?:\s+to\s+(.+))?|(.+?)[\s-]+(?:intolerant|intolerance|allergy))$/i.exec(out.reason);
      if (/^(?:i\s+(?:am|have)\s+)?(?:an?\s+)?co?eliac(?:\s+disease)?$/i.test(out.reason)) out.also = ["gluten"];
      else if (ill) out.also = foods(ill[1] || ill[2] || "").filter(function (w) { return !/^(?:them|it|that|this|those|these|all of them)$/i.test(w); });
      else if (runsOn(out.reason, ctx)) return { hint: "I leave out a reason, but \u201c" + out.reason + "\u201d says more than that. " + ONE };
    }
    out.text = t;
    return out;
  }
  // more than a reason: it goes on after a comma, a bracket or an "and", or it names a diet or a thing the ontology knows
  function runsOn(why, ctx) {
    if (/[,;:.()&+\/]|\s[-\u2013\u2014]\s|\b(?:and|or|but|nor|also|plus|so|too|as\s+well\s+as|with|then|same|neither|avoid\w*|eat\w*)\b/i.test(why)) return true;
    var w = key(why).split(" ");
    for (var i = 0; i < w.length; i++) for (var n = 1; n <= 4 && i + n <= w.length; n++) {
      var x = w.slice(i, i + n).join(" ");
      if (!/^(?:i|me|my|it|a|an|the|do|be|no|not)$/.test(x) && (ctx.lens(x) || ctx.kinds(x).length)) return true;
    }
    return false;
  }

  // One statement -> { ok, kind, ... , reads } or { ok: false, hint }
  function parseStatement(line, ctx) {
    var text = clean(line).replace(/\b(do|does|ca)nt\b/gi, "$1n't").replace(/^im\b/i, "I am");
    if (!text || /^#|^\/\//.test(text)) return { ok: false, empty: true };
    var you = aboutYou(text, ctx);
    if (you) {
      if (you.hint) return { ok: false, hint: you.hint };
      var s = parseOwn(you.text, ctx, clean(line));
      if (!s.ok) return s;
      if (you.also.length && s.effect === "caution") return { ok: false, hint: ONE };
      if (you.also.length) { if (s.kind === "rule") s.targets = s.targets.concat(you.also); else s.avoid = s.avoid.concat(you.also); }
      if (you.reason) s.reason = you.reason;
      s.allergy = !!(s.allergy || you.allergy);
      return s;
    }
    if (/\b(?:allergic|intolerant)\s+to\b/i.test(text)) return { ok: false, hint: "Write it as a diet, for example \u201cRahul does not eat nuts\u201d, or \u201cI am allergic to nuts\u201d for yourself." };
    return parseOne(text, ctx);
  }
  // a sentence about you: a diet you know by name, an allergy, or what you do not eat. Anything else is not read.
  function parseOwn(text, ctx, said) {
    var s = parseOne(text, ctx, said);
    return !s.ok || s.mine ? s : { ok: false, hint: "Start with a diet I know, for example \u201cI am vegetarian\u201d, or say what you do not eat, for example \u201cI do not eat onion\u201d." };
  }
  function parseOne(text, ctx, wrote) {
    // your own diet as a lens and changes ("I am vegan but I eat honey"), or a named one ("Beegan is vegan with honey")
    var iam = /^i\s+am\s+(?:an?\s+)?(.+)$/i.exec(text);
    if (iam && !/^(?:allergic|careful)\b/i.test(iam[1])) {
      var said = iam[1].replace(/\b(but|and)\s+i\s+(?:also\s+)?eat\b/gi, "$1 eats").replace(/\b(but|and)\s+i\s+(?:(?:do\s+not|don't|never|cannot|can\s*not|can't)\s+eat|avoid)\b/gi, "$1 does not eat");
      var mp = lensPhrase(said, ctx), only = lensSubject(said, ctx);
      // "vegan and gluten free": one diet, and any number of EU allergen lenses, whose rules are added to it
      var ls = mp ? [{ id: mp.base, name: mp.baseName }] : only.id ? [only] : said.split(/\s*(?:,|&|\band\b)\s*/i).filter(Boolean).map(function (w) { return lensSubject(w, ctx); });
      var diets = ls.filter(function (x) { return !ctx.allergen(x.id); });
      if (ls.every(function (x) { return x.id; }) && diets.length < 2) return { ok: true, kind: "lensdef", mine: true, name: "My diet", base: diets.length ? diets[0].id : null, baseName: ls.map(function (x) { return x.name; }).join(" and "),
        free: ls.filter(function (x) { return diets.indexOf(x) < 0; }).map(function (x) { return x.id; }), allow: mp ? mp.allow : [], avoid: mp ? mp.avoid : [], within: mp ? mp.within : [], said: wrote || text };
      if (ls.every(function (x) { return x.id; })) return { ok: false, hint: "I build on one diet at a time. Write the one that rules out most, for example \u201cI am " + ls[0].name + "\u201d, and then what else you do not eat." };
      return { ok: false, hint: "I do not know that diet. Start with one I know, for example \u201cI am vegetarian\u201d, or say what you do not eat. Write one sentence for each." };
    }
    var named = /^(.+?)\s+(?:is|means)\s+(?:an?\s+)?(.+)$/i.exec(text), np = named && !ctx.senses(named[1]).length && lensPhrase(named[2], ctx);
    if (np) return { ok: true, kind: "lensdef", name: clean(named[1]).replace(/^(?:a|an|the)\s+/i, ""), base: np.base, baseName: np.baseName, allow: np.allow, avoid: np.avoid, within: np.within, said: text };
    if (/\b(?:is|are)\s+not\b|\bisn't\b|\baren't\b/i.test(text)) return { ok: false, hint: "Negative facts are not stored. Write what something is, contains or grows from." };
    var allergic = /^i\s+am\s+allergic\s+to\s+(.+)$/i.exec(text);
    if (allergic) return { ok: true, kind: "rule", effect: "avoid", lens: ctx.lens("my diet"), lensName: "My diet", mine: true, allergy: true, targets: foods(allergic[1]), except: [], anyForm: true };
    var m = SPLIT.exec(text);
    if (!m) return { ok: false, hint: "Start with what you describe, then a verb such as is a type of, contains, grows underground, or does not eat." };
    var subject = text.slice(0, m.index), rest = text.slice(m.index + 1);
    var dietSubject = /\bdiet$/i.test(clean(subject));
    var me = /^(?:i|me|my(?:\s+own)?\s+(?:diet|lens))$/i.test(clean(subject));
    for (var i = 0; i < LENS_VERBS.length; i++) {
      var lv = LENS_VERBS[i];
      if (!lv[0].test(rest)) continue;
      var L = lensSubject(subject, ctx), verb = (lv[0].exec(rest)[1] || "").toLowerCase();
      if (verb && me) return { ok: false, hint: "Your own diet is only about what you eat. Write this rule for a lens by its name, for example: Jain does not " + verb + " leather." };
      var isLens = !me && (!!L.id || dietSubject || lv[1] !== "allow");
      if (me && lv[1] !== "allow") L = { id: ctx.lens("my diet"), name: "My diet" };
      else if (me) break;
      if (!me && /\si$/i.test(clean(subject))) return { ok: false, hint: "I read only sentences that start with \u201cI\u201d as your own diet. " + ONE };
      if (!isLens && !me) break;   // "Butterfly eats nectar" is not a diet rule
      var body = rest.replace(lv[0], "");
      var anyForm = /\s+in\s+any\s+form$/i.test(body);
      body = body.replace(/\s+in\s+any\s+form$/i, "");
      var exc = [];
      var em = /\s+(?:except|but\s+not|other\s+than)\s+(.+)$/i.exec(body);
      if (em) { exc = splitList(em[1]); body = body.slice(0, em.index); }
      var targets = foods(body);
      if (!targets.length) return { ok: false, hint: "Say what the lens does not eat, for example: Jain does not eat root vegetables." };
      // your own lens avoids a thing in any form: "I do not eat onion" also means onion powder (read back before use)
      if (me) return { ok: true, kind: "rule", effect: lv[1], lens: L.id, lensName: "My diet", mine: true, targets: targets, except: exc, anyForm: true };
      return Object.assign({ ok: true, kind: "rule", effect: lv[1], lens: L.id, lensName: L.id ? null : L.name, targets: targets, except: exc, anyForm: anyForm }, verb ? { verb: verb } : {});
    }
    if (me) return { ok: false, hint: "Start with a diet I know, for example \u201cI am vegetarian\u201d, or say what you do not eat, for example \u201cI do not eat onion\u201d." };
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
        var genus = clean(fm[1]).replace(/^(?:type|kind|sort)s?\s+of\s+(?:an?\s+)?/i, "");
        // the same words as the fact "X grows underground"; "grows underwater" is neither
        if (prop === "grows") value = FACT_VERBS.filter(function (x) { return /^grows/.test(x[1]) && x[0].test("grows " + value); }).map(function (x) { return x[1] === "growsUnder" ? "Underground" : "Above ground"; })[0];
        var one = function (x) { return !!x && (!!ctx.concept(x) || !/[,;&]|\s(?:and|or|but|except|which|that)\s/i.test(x)); };
        if (!one(genus) || !one(value)) return { ok: false, hint: "A definition says one thing, for example: Thandai is a beverage that contains milk. Write the rest in sentences of their own: Thandai contains almonds. For grows, it is underground or above ground." };
        return { ok: true, kind: "define", subject: subj, genus: genus, prop: prop, value: value };
      }
      var list = fv[1] === "alias" ? splitList(rest.replace(fv[0], "")) : splitList(rest.replace(fv[0], ""));
      if (!list.length) break;
      return { ok: true, kind: fv[1] === "alias" ? "alias" : "fact", subject: subj, rel: fv[1], targets: list };
    }
    return { ok: false, hint: "Not a pattern I know. Try: is a type of, contains, is made from, grows underground, is also called, or a diet rule such as Jain does not eat onion." };
  }

  // Questions -> { kind: "diet" | "isa" | "contains" | "avoids" | "notfor" | "eats" | "verb" | "what", ... } or { kind: "unknown" }
  function parseQuestion(q, ctx) {
    var t = clean(q).replace(/^(?:please|tell me|i want to know|do you know)\s+/i, "");
    var low = t.toLowerCase();
    var lensOf = function (s) { var L = lensSubject(s, ctx); return L.id; };
    // "Is honey never vegan?", "Is honey forbidden for a vegan?": our Yes or No would answer the opposite question
    if (/^(?:is|are)\b/i.test(t) && /\b(?:not|never|hardly|rarely|barely|scarcely|seldom|unsuitable|unfit|harmful|disallowed|restricted|excluded|forbidden|banned|prohibited|avoided|bad|false|anything\s+but|off[\s-]limits)\b|n['’]t\b/i.test(t.replace(/\([^)]*\)/g, ""))) return { kind: "unknown" };
    // "a Jain and nut free person" is two lenses; "I" is your own lens, if you wrote one
    var lensesOf = function (s) {
      var k = key(s);
      if (k === "i" || k === "me") return [ctx.lens("my diet") || "?mine"];
      var one = lensOf(s);
      if (one) return [one];
      var parts = k.replace(/\s+(?:person|people|persons|someone|somebody)$/, "").split(/\s*(?:,|&|\+|\band\b)\s*/).filter(Boolean);
      if (parts.length < 2) { phraseHit = lensPhrase(s, ctx); return phraseHit ? ["?phrase"] : null; }
      var ids = parts.map(lensOf);
      return ids.every(Boolean) ? ids.filter(function (x, i) { return ids.indexOf(x) === i; }) : null;
    };
    var phraseHit = null;
    var diet = function (ls, th) {
      if (ls[0] === "?phrase") return { kind: "diet", lens: null, phrase: phraseHit, thing: thing(th) };
      return ls[0] === "?mine" ? { kind: "diet", lens: null, needsMine: true, thing: thing(th) } : { kind: "diet", lens: ls[0], lenses: ls, thing: thing(th) };
    };
    var ls;
    var thing = function (s) {
      return clean(s).replace(/^(?:a|an|the|some)\s+(?=\S)/i, "")
        .replace(/^(?:food|foods|anything|something|products?|snacks?|drinks?|packets?|packs?|bags?|bottles?|boxes?)\s+(?:of|with|that\s+(?:has|have|contains?)|which\s+(?:has|have|contains?)|containing)\s+/i, "");
    };
    var m;
    // lists and lookups first, so "Which products are not for a Jain?" is not read as a single item
    if ((m = /^(?:which|what)\s+(?:products?|foods?|items?)\s+(?:are|is)\s+not\s+(?:ok\s+|okay\s+|suitable\s+|fine\s+|allowed\s+)?for\s+(.+)$/i.exec(t)) && lensOf(m[1]))
      return { kind: "notfor", lens: lensOf(m[1]) };
    if ((m = /^(?:what|which\s+\w+)\s+(?:(?:does|do|can|can't|cannot|can\s+not)\s+(.+?)\s+(?:not\s+eat|avoid|deny)|(?:can't|cannot|can\s+not)\s+(.+?)\s+eat)$/i.exec(t)) && lensOf(m[1] || m[2]))
      return { kind: "avoids", lens: lensOf(m[1] || m[2]) };
    // "What do vegans eat?" asks for the other list (benchmarks#46)
    if ((m = /^(?:what|which\s+\w+)\s+(?:does|do|can|may)\s+(.+?)\s+eat$/i.exec(t) || /^(?:which|what)\s+(?:products?|foods?|items?)\s+(?:are|is)\s+(?:(?:ok|okay|suitable|fine|allowed)\s+)?(?:for\s+)?(.+)$/i.exec(t)) && lensOf(m[1]))
      return { kind: "eats", lens: lensOf(m[1]) };
    if ((m = /^(?:what|which)\s+(?:products?\s+|foods?\s+|things?\s+)?(?:contains?|has|have|include|includes|uses?)\s+(.+)$/i.exec(t)))
      return { kind: "contains", thing: thing(m[1]) };
    // diet questions; key() drops a leading a, an or the from the lens words
    if ((m = /^as\s+(.+?),?\s+(?:can|may|should)\s+i\s+(?:eat|have|drink|take|consume|use):?\s+(.+)$/i.exec(t)) && (ls = lensesOf(m[1])))
      return diet(ls, m[2]);
    if ((m = /^(?:why\s+)?(?:can|may|could|should|would)\s+(.+?)\s+(?:eat|have|drink|take|consume|use):?\s+(.+)$/i.exec(t)) && (ls = lensesOf(m[1])))
      return diet(ls, m[2]);
    if ((m = new RegExp("^(?:why\\s+)?(?:can|may|could|should|would|does|do)\\s+(.+?)\\s+(" + VERBS + "):?\\s+(.+)$", "i").exec(t)) && (ls = lensesOf(m[1])) && ls.length === 1 && ls[0] !== "?phrase")
      return { kind: "verb", verb: m[2].toLowerCase(), lens: ls[0] === "?mine" ? null : ls[0], thing: thing(m[3]) };
    if ((m = /^(?:why\s+)?(?:is|are)\s+(.+?)\s+(?:not\s+)?(?:ok|okay|fine|safe|allowed|suitable|good|alright)\s+for\s+(.+)$/i.exec(t)) && (ls = lensesOf(m[2])))
      return diet(ls, m[1]);
    if ((m = /^why\s+(?:is|are)\s+(.+?)\s+not\s+(?:for\s+)?(.+)$/i.exec(t)) && lensOf(m[2]))
      return { kind: "diet", lens: lensOf(m[2]), thing: thing(m[1]) };
    // "Is oat flour vegan?", "Is ghee strict Jain?": a lens name ends it, the longest first, and the words before it are the
    // food. A split that leaves a food the ontology knows comes first: "Is vitamin A vegan?" asks about vitamin A.
    if ((m = /^(?:is|are)\s+(?:an?\s+)?(.+)$/i.exec(t))) {
      for (var w = m[1].split(/\s+/), hit = null, n = Math.min(3, w.length - 1); n > 0; n--) {
        var food = w.slice(0, -n).join(" "), last = lensOf(w.slice(-n).join(" ")), known = last && ctx.senses(food).length;
        if (known || (last && !hit && !/\s(?:a|an)\s/i.test(food))) hit = { kind: "diet", lens: last, thing: thing(food) };
        if (known) break;
      }
      if (hit) return hit;
    }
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

  // Name lookups over the current pages and lenses. A word is looked up in three tiers: exact names, other names and
  // senses; then names without a bracketed note; then plurals. The first tier that knows the word decides. When that
  // tier gives two concepts, the word has two senses: concept() returns null and senses() lists both, so the caller
  // asks which one instead of picking by page order.
  function makeContext(st) {
    var bare = function () { return Object.create(null); }, tiers = [bare(), bare(), bare()], senseRec = {}, lensNames = bare();
    var put = function (t, k, id) { k = key(k); if (!k) return; var m = tiers[t]; if (!m[k]) m[k] = []; if (m[k].indexOf(id) < 0) m[k].push(id); };
    var words = function (p) { return [p.name].concat(p.alt || [], (p.senses || []).map(function (x) { return x.word; })); };
    st.pages.forEach(function (p) {
      words(p).forEach(function (n) { put(0, n, p.id); });
      (p.senses || []).forEach(function (x) { senseRec[key(x.word) + " " + p.id] = x; });
    });
    st.pages.forEach(function (p) { put(1, p.name.replace(/\s*\([^)]*\)\s*/g, " "), p.id); });
    st.pages.forEach(function (p) {
      words(p).concat(p.name.replace(/\s*\([^)]*\)\s*/g, " ")).forEach(function (n) { put(2, plural(clean(n)), p.id); put(2, clean(n) + "s", p.id); });
    });
    var lput = function (k, id) { k = key(k); if (k && !lensNames[k]) lensNames[k] = id; };
    st.lenses.forEach(function (L) { [L.id, L.name, L.short, L.name.replace(/\s*\([^)]*\)\s*/g, " ")].concat(L.aka || []).forEach(function (n) { lput(n, L.id); lput(n + "s", L.id); }); });
    var cands = function (n) { var k = key(n); for (var t = 0; t < 3; t++) if (tiers[t][k]) return tiers[t][k]; return []; };
    var pById = {}, said = {}, lById = {};
    st.pages.forEach(function (p) { pById[p.id] = p; p.facts.forEach(function (f) { said[f[1]] = 1; }); });
    st.lenses.forEach(function (L) { lById[L.id] = L; });
    var allergen = function (id) { return !!lById[id] && lById[id].group === "EU allergens"; };
    // a page with no fact, that no fact points to, says nothing: a rule on it would never apply
    var known = function (id) { var p = pById[id]; return !!p && (p.facts.length > 0 || !!p.def || !!said[id]); };
    var add = function (all, xs) { xs.forEach(function (x) { if (all.indexOf(x) < 0) all.push(x); }); return all; };
    var isA = function (id, classes, seen) {
      if (classes.indexOf(id) >= 0) return true;
      if (seen[id] || !pById[id]) return false;
      seen[id] = 1;
      return pById[id].facts.some(function (f) { return f[0] === "typeOf" && isA(f[1], classes, seen); });
    };
    return {
      isA: function (ids, classes) { return ids.length > 0 && ids.every(function (x) { return isA(x, classes, {}); }); },
      allergen: allergen, known: known, name: function (id) { return (pById[id] || {}).name || id; },
      // what the EU allergen lens for this word avoids: "milk" is every dairy food, "gluten" the cereals that have it. "Nuts"
      // are peanuts too, and who avoids lactose avoids what the milk lens avoids.
      free: function (n) {
        var k = this.kinds(n), w = key(n), out = [];
        // "doodh" is milk, and what is now called milk sugar is still lactose
        var ws = lensNames[w + " free"] || k.length !== 1 ? [w] : [pById[k[0]].name.replace(/\s*\([^)]*\)/g, "")].concat(pById[k[0]].alt || []).map(function (x) { return key(x.replace(/\s*\(kind\)\s*$/i, "")); });
        ws.forEach(function (w) {
          var one = w.replace(/s$/, "");
          [w, one].concat(one === "nut" ? ["peanut"] : one === "lactose" ? ["milk"] : []).forEach(function (x) {
            var id = lensNames[x + " free"];
            if (allergen(id)) lById[id].rules.forEach(function (r) { if (!out.some(function (y) { return y.target === r.target && y.effect === r.effect; })) out.push(r); });
          });
        });
        return out;
      },
      // every page a rule must name to avoid this word, or none: the word is not known, or has two meanings
      covers: function (n) { var k = this.kinds(n), f = this.free(n).filter(function (r) { return r.effect === "avoid"; }).map(function (r) { return r.target; }); return f.length ? add(f, k) : k.length === 1 ? k : []; },
      // in a lens phrase: the senses folded into their kinds, so "eggs" (Egg or Egg (kind)) is one meaning, Egg (kind)
      kinds: function (n) { var out = []; cands(n).forEach(function (id) { if (known(id)) add(out, [kindOf(id, pById)]); }); return out; },
      concept: function (n) { var c = cands(n); return c.length === 1 ? c[0] : null; },
      senses: function (n) { return cands(n).slice(); },
      sense: function (n) { var c = cands(n); return c.length === 1 ? (senseRec[key(n) + " " + c[0]] || { word: clean(n), concept: c[0] }) : null; },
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

  // What a rule cannot check: an amount ("sugar above 10 g") or something missing ("product without a unit"). As the
  // name of a thing nothing is ever under it, so the rule would be saved and never apply (benchmarks#35). A name that
  // only starts with a number stays a name: "2% milk", "E920 L-cysteine", "10 mm bolts".
  var AMOUNT = /\s*(?:\b(?:more|less|[a-z]+er)\s+than\b|\bat\s+(?:least|most)\b|\btoo\s+(?:much|many)\b|\ba\s+(?:lot|little|few|pinch|bit)\s+(?:of\b)?|\b(?:excess(?:ive)?|much|(?:small|large)\s+amounts?\s+of)\b|(?:\b(?:above|below|over|under|up\s+to|to|exceeding|within|between)\b|[<>≤≥=])\s*(?:(?:[$£€₹]|rs\.?\s*|(?:grade|class)\s+)?[a-z]{0,2}\.?\d|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[a-z]+teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty|hundred|half(?:\s+an?)?|an?(?=\s+(?:grams?|ounces?|pounds?|cups?|(?:tea|table)?spoons?|servings?)\b))\b)|\b(?:with|containing)\s+\d+(?:[.,]\d+)?\s*(?:%|per\s*cent)|(?:(?<![\w.,/])(?!\d{3}L\b|5G\b)\d+(?:[.,/]\d+)?|[½¼¾⅓⅔]|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[a-z]+teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty|hundred|half(?:\s+an?)?|an?(?=\s+(?:grams?|ounces?|pounds?|cups?|(?:tea|table)?spoons?|servings?)\b)))\s*(?:(?:%|per\s*cent)(?=\s*(?:of\b|$))|(?:mg|milligrams?|mcg|µg|kg|gms?|g|grams?|oz|ounces?|lbs?|pounds?|ml|lit(?:er|re)s?|l|(?:mm|cm|inch(?:es)?)(?=\s*$|\s+(?:of|or|and|in|at)\b|\s+(?:long|wide|thick|deep|high|tall|across|apart|diameter|max(?:imum)?|min(?:imum)?)(?:\s*$|\s+(?:or|and)\b))|kcal|kj|calories|ppm|servings?|(?:tea|table)?spoons?|tsps?|tbsps?|cups?)(?![\w-]))).*$/i;
  // the same without a number: "a little", "in moderation", "twice a week", "one glass of milk", "honey up to"
  var VAGUE = /\s*(?:\ba\s+(?:lot|little|few|pinch|bit|drop|dash|touch|hint)\b|\b(?:lots|plenty)\s+of\b|\b(?:in\s+)?(?:small|tiny|little|large|big|huge|high|low|moderate|limited|excessive|any)\s+(?:amounts?|quantit(?:y|ies)|portions?|doses?)(?=\s+of\b|\s*$)|\bin\s+moderation\b|\b(?:occasionally|sometimes|rarely|seldom|sparingly|moderately|once|twice|daily|weekly)\s*$|\b(?:(?:once|twice|\w+\s+times)\s+)?(?:every|per|an?)\s+(?:day|week|month|year)\b|\b(?:\d+|an?|one|two|three|four|five|six|half(?:\s+an?)?)\s+(?:drops?|glass(?:es)?|bottles?|bowls?|pieces?|slices?|bites?|sips?|dash(?:es)?|handfuls?|(?:tea|table)?spoonfuls?)(?=\s+of\b|\s*$)|\b(?:above|below|(?<!left\s)over|under|up\s+to)\s*$).*$/i;
  // how, when or on what condition: said of the thing before it, not a thing of its own
  var ASIDE_RULE = /^(?:but|only|just|on|in|at|if|when|while|unless|until|from|for|with|without|not|never|maybe|perhaps|sometimes|usually|mostly|mainly|rarely|preferably|provided|as|than|by|during|after|before|every|each|some)\b/i;
  var MISSING = /\s*\b(?:without|missing|lack(?:s|ing)?|never|(?:with|has|have|having|contains?|lists?)\s+no|not\s+having|(?:do|does|has|have)(?:\s+not|n['’]t)|not\s+(?:containing|listing|showing|stated))\b.*$/i;
  // An example is given only for what a rule avoids: "allows butter" instead of "allows butter up to 5 g" would allow more.
  function cannotCheck(words, ctx, eg) {
    for (var i = 0; i < words.length; i++) {
      var w = clean(words[i]), rx = ctx.kinds(w).length ? null : AMOUNT.test(w) ? AMOUNT : VAGUE.test(w) ? VAGUE : MISSING.test(w) ? MISSING : null;
      if (!rx) continue;
      var kind = w.replace(rx, "").replace(/(?:\s+(?:with|of|that|which|is|are|has|have|having|contain(?:s|ing)?|to|by|at|but|only|just))+$/i, "");
      return "I cannot check " + (rx === MISSING ? "what is missing" : "amounts") + " yet: “" + w + "”" + (!eg ? "" : ". Write a kind of thing instead" + (kind ? ", for example “" + kind + "”" : ""));
    }
    return "";
  }

  // the id of a source in st.sources, which is stored the first time
  function cite(st, source) {
    var sid = "studio" + String(source.date || "").replace(/\D/g, "") + String(source.by || "").replace(/[^A-Za-z]/g, "").slice(0, 12);
    st.sources = st.sources || {};
    if (!st.sources[sid]) st.sources[sid] = source;
    return sid;
  }

  // Apply one understood statement to st (pages and lenses). Returns {changes: [...], created: [...]} in plain words.
  // source: who wrote it, {kind, by, date}; it is stored once in st.sources and each new fact points to it.
  function apply(s, st, source) {
    var ctx = makeContext(st), taken = {}, out = { changes: [], created: [], ambiguous: [], about: [] };
    var was = JSON.stringify(st.lenses);
    if (s.kind === "rule" || s.kind === "lensdef") out.refused = cannotCheck((s.effect === "allow" ? [] : s.targets || []).concat(s.avoid || []), ctx, true) ||
      cannotCheck([].concat(s.effect === "allow" ? s.targets : [], s.except || [], s.allow || [], (s.within || []).map(function (x) { return x.allow; }), (s.within || []).map(function (x) { return x.within; })), ctx);
    // Allowing only the part that was understood would allow more than was written: "allows dairy except butter", "allows honey, on Sundays".
    // A sentence about yourself has its own rule for words it does not know.
    if (!out.refused && !s.mine) {
      var may = s.kind === "rule" && s.effect === "allow" ? s.targets : s.kind === "lensdef" ? s.allow || [] : [], odd = may.length > 1 && may.filter(function (w) { return ASIDE_RULE.test(clean(w)) && !ctx.kinds(clean(w)).length; })[0];
      if (s.kind === "rule" && s.effect === "allow" && (s.except || []).length) out.refused = "I cannot save an exception to what a lens allows yet: “" + clean(may.join(", ")) + " except " + s.except.join(", ") + "”. Allow each thing by its name";
      else if (odd) out.refused = "I cannot check “" + clean(odd) + "” yet, and allowing only the rest could allow more than you mean. Write one thing in each sentence";
    }
    // a name points at one concept: when another one answers to it, nothing of the sentence is kept
    var called = s.kind === "alias" ? ctx.senses(s.subject) : [];
    if (s.kind === "alias" && called.length < 2) out.refused = s.targets.map(function (t) {
      if (!called.length && key(t) === key(s.subject)) return "\u201c" + clean(t) + "\u201d is the name itself";
      var others = ctx.senses(t).filter(function (x) { return x !== called[0]; });
      return others.length ? "\u201c" + clean(t) + "\u201d is already a name of " + others.map(ctx.name).join(" and ") : "";
    }).filter(Boolean).join("; ");
    if (out.refused) return out;
    var sid = null;
    if (source) {
      if (typeof source === "string") source = { kind: "written", by: source };
      sid = cite(st, source);
    }
    st.pages.forEach(function (p) { taken[p.id] = 1; });
    st.lenses.forEach(function (L) { taken[L.id] = 1; });
    var byId = {}; st.pages.forEach(function (p) { byId[p.id] = p; });
    // what a lens avoids or is careful with is the whole kind: "pork" is Pork (kind), so bacon too, not the one ingredient
    var ruled = (s.avoid || []).concat(s.kind === "rule" && s.effect !== "allow" ? s.targets : []);
    var lensWords = (s.allow || []).concat((s.within || []).map(function (x) { return x.allow; }));
    // in your own diet a word the ontology does not know would be a rule that never applies, and the answer a wrong Yes. Nothing
    // is kept, and the word is named. Another lens may name a thing first and say what it is later: out.about tells the page.
    if (s.mine) {
      out.unknown = ruled.filter(function (n) { return !ctx.covers(n).length && !ctx.kinds(n).length; })
        .concat(lensWords.concat(s.kind === "rule" && !ruled.length ? s.targets : [], s.except || [], (s.within || []).map(function (x) { return x.within; })).filter(function (n) { return !ctx.kinds(n).length; }))
        .map(clean).filter(function (n, i, all) { return all.indexOf(n) === i; });
      if (out.unknown.length) {
        out.refused = out.unknown.map(function (n) { return "\u201c" + n + "\u201d"; }).join(" and ") + (out.unknown.length > 1 ? " are" : " is") + " not in the ontology, so nothing is used yet";
        return out;
      }
    }
    // a word with two meanings is never resolved by guessing: the whole statement waits until it names one
    [s.subject, s.genus, s.value].concat(s.kind === "alias" ? [] : s.targets || [], s.except || [], lensWords, ruled, (s.within || []).map(function (x) { return x.within; })).filter(function (n, i, all) { return all.indexOf(n) === i; }).forEach(function (n) {
      var c = !n || (ruled.indexOf(n) >= 0 && ctx.covers(n).length) ? [] : lensWords.concat(ruled).indexOf(n) >= 0 ? ctx.kinds(n) : ctx.senses(n);
      if (c.length > 1) out.ambiguous.push({ word: clean(n), ids: c });
    });
    if (out.ambiguous.length) return out;
    function page(name) {
      var c = ctx.senses(name);
      if (c.length > 1) { out.ambiguous.push({ word: clean(name), ids: c }); return null; }
      var id = c[0];
      if (id) return id;
      var nm = clean(name); nm = nm.charAt(0).toUpperCase() + nm.slice(1);
      id = idFor(nm, taken); taken[id] = 1;
      var p = { id: id, name: nm, kind: "page", alt: [], text: "", facts: [], src: [], history: [] };
      if (sid) p.nameSrc = sid;
      st.pages.push(p); byId[id] = p; ctx = makeContext(st); out.created.push(nm);
      return id;
    }
    function kindPage(w) { var c = ctx.kinds(w); return c.length === 1 ? c[0] : page(w); }
    function fact(subj, rel, to) {
      if (!subj || !to) return;
      var p = byId[subj];
      if (p.facts.some(function (f) { return f[0] === rel && f[1] === to; })) return;
      p.facts.push(sid ? [rel, to, sid] : [rel, to]);
      out.changes.push([subj, rel, to]);
    }
    // the later sentence wins: a rule you add takes back what the lens allowed under it and replaces the one you wrote before,
    // and what you allow after it is lifted from the rules that cover it
    function addRule(L, effect, tid, exc, anyForm, more) {
      if (effect === "avoid") {
        var back = function (a) { return exc.indexOf(a) < 0 && above(a, st)[tid]; };
        if (L.allows) L.allows = L.allows.filter(function (a) { return !back(a); });
        if (L.exceptions) L.exceptions = L.exceptions.filter(function (e) { return e.within || !back(e.allow); });
      }
      var same = function (r) { return !r.verb && !r.fromBase && r.effect === effect && r.target === tid && !r.with; };
      // every word it was written with: "beans", then "kidney beans", are one page and two sets of names
      if (more && more.words) L.rules.forEach(function (r) { if (same(r)) (r.words || []).forEach(function (w) { if (more.words.indexOf(w) < 0) more.words.push(w); }); });
      if (L.rules.some(function (r) { return same(r) && (!more || !more.words || (r.words || []).length === more.words.length) && !!r.anyForm === !!anyForm && (r.except || []).join() === exc.join() && (r.written ? !r.within : !(L.allows || []).length); })) return;
      L.rules = L.rules.filter(function (r) { return !(r.written && same(r)); });
      L.rules.push(Object.assign({ effect: effect, target: tid, except: exc, anyForm: !!anyForm, why: "", sources: [], written: true }, sid ? { prov: sid } : {}, more));
      out.changes.push([L.id, effect, tid]);
    }
    // a word, with what its EU lens avoids and what that lens is not sure of
    function addWord(L, effect, w, exc, anyForm) {
      var eu = effect === "avoid" ? ctx.free(w) : [];
      var ids = ctx.covers(w);
      (ids.length ? ids : [kindPage(w)]).forEach(function (id) {
        out.about.push([id, !!anyForm]);
        var r = eu.filter(function (x) { return x.target === id && x.effect === "avoid"; })[0];
        // the EU's exceptions are for an allergy: lactitol is still made from milk
        addRule(L, effect, id, exc.concat((s.allergy && r && r.except || []).filter(function (e) { return exc.indexOf(e) < 0; })), anyForm || !!(r && r.anyForm), { words: [key(w)] });
      });
      eu.forEach(function (r) { if (r.effect === "caution") addRule(L, "caution", r.target, [], r.anyForm, { why: r.why || "", sources: r.sources || [], words: [] }); });
    }
    if (s.kind === "fact") { var fid = page(s.subject); if (fid) s.targets.forEach(function (t) { fact(fid, s.rel, page(t)); }); }
    else if (s.kind === "alias") {
      var aid = page(s.subject);
      if (aid) s.targets.forEach(function (t) {
        if ([byId[aid].name].concat(byId[aid].alt).some(function (n) { return key(n) === key(t); })) return;
        byId[aid].alt.push(t); out.changes.push([aid, "alias", t]);
        if (sid) (byId[aid].altSrc = byId[aid].altSrc || {})[t] = sid;
      });
    }
    else if (s.kind === "define") {
      var did = page(s.subject), g = page(s.genus), v = page(s.value);
      if (!did || !g || !v) return out;
      byId[did].def = sid ? { genus: g, prop: s.prop, value: v, src: sid } : { genus: g, prop: s.prop, value: v };
      fact(did, "typeOf", g);
      fact(did, s.prop, v); // a definition collects the others; the thing itself has the property too
      out.changes.push([did, "define", g]);
    } else if (s.kind === "lensdef") {
      var B = null, D = null;
      st.lenses.forEach(function (x) { if (x.id === s.base) B = x; if (s.mine ? x.id === "Mine" : key(x.name) === key(s.name) || key(x.short) === key(s.name)) D = x; });
      if ((!B && !(s.free || []).length) || (D && (D.published || (B && D.id === B.id)))) { out.refused = !B ? "no such lens" : D.published ? D.name + " is a published lens; give yours another name" : "a lens cannot be based on itself"; return out; }
      var al = s.allow.map(kindPage);
      var wi = (s.within || []).map(function (x) { return { allow: kindPage(x.allow), within: page(x.within) }; });
      if (al.some(function (x) { return !x; }) || wi.some(function (x) { return !x.allow || !x.within; })) return out;
      if (!D) {
        var did2 = s.mine && !taken.Mine ? "Mine" : idFor(s.name, taken); taken[did2] = 1;
        D = { id: did2, name: s.name, short: s.name, person: (/^[aeiou]/i.test(s.name) ? "an " : "a ") + s.name.toLowerCase(), about: "", sources: [], rulings: null, why: {}, rules: [], aka: [key(s.name)], published: false };
        if (s.mine) Object.assign(D, { person: "you", about: "Your own diet, written in the studio.", aka: ["my diet", "my lens", "me"] });
        st.lenses.push(D); out.created.push(s.name + " (lens)");
      }
      // an EU allergen lens is added to the diet you have, so "I am gluten free" and "I am vegan" hold together
      (s.free || []).forEach(function (id) {
        D.allergy = true;
        st.lenses.filter(function (x) { return x.id === id; })[0].rules.forEach(function (r) { addRule(D, r.effect, r.target, (r.except || []).slice(), r.anyForm, { why: r.why || "", sources: r.sources || [], words: [] }); });
      });
      if (B && D.base && D.base !== B.id) out.instead = " It takes the place of the " + (st.lenses.filter(function (x) { return x.id === D.base; })[0] || { name: D.base }).name + " lens you wrote before.";
      if (B) { D.base = B.id; out.changes.push([D.id, "base", B.id]); D.allows = []; D.exceptions = []; }
      if (s.allergy) D.allergy = true;
      s.avoid.forEach(function (w) { addWord(D, "avoid", w, [], true); });   // before what you eat: "without dairy but I eat ghee"
      al.forEach(function (a) { if ((D.allows = D.allows || []).indexOf(a) < 0) D.allows.push(a); lift(D.rules, a, st); out.about.push([a, true]); out.changes.push([D.id, "allows", a]); });
      // each exception keeps who wrote it, when, and the sentence; the verdicts that use it say so
      var who = { by: (source && source.by) || "", at: (source && (source.at || source.date)) || "", said: s.said || "" };
      D.exceptions = (D.exceptions || []).concat(al.map(function (a) { return Object.assign({ allow: a }, who); }), wi.map(function (x) { return Object.assign({ allow: x.allow, within: x.within }, who); }));
      wi.forEach(function (x) { lift(D.rules, x.allow, st, x.within); out.changes.push([D.id, "allows", x.allow + " in " + x.within]); });
    } else if (s.kind === "rule") {
      var L = null;
      st.lenses.forEach(function (x) { if (x.id === s.lens) L = x; });
      if (!L) {
        var lid = s.mine && !taken.Mine ? "Mine" : idFor(s.lensName || "Lens", taken); taken[lid] = 1;
        L = { id: lid, name: s.lensName, short: s.lensName, person: "someone on the " + s.lensName + " lens", about: "", sources: [], rulings: null, why: {}, rules: [], aka: [s.lensName.toLowerCase()], published: false };
        if (s.mine) Object.assign(L, { person: "you", about: "Your own diet, written in the studio.", aka: ["my diet", "my lens", "me"] });
        st.lenses.push(L); out.created.push(s.lensName + " (lens)");
      }
      var exc = s.except.map(page);
      if (exc.some(function (e) { return !e; })) return out;
      if (s.allergy) L.allergy = true;
      s.targets.forEach(function (t) {
        // kept beside the eating rules, and takes nothing back from what the lens allows to eat
        if (s.verb) {
          var vid = kindPage(t);
          if (!vid || L.rules.some(function (r) { return r.verb === s.verb && r.target === vid && !!r.anyForm === s.anyForm && (r.except || []).join() === exc.join(); })) return;
          L.rules = L.rules.filter(function (r) { return !(r.written && r.verb === s.verb && r.target === vid); });
          L.rules.push(Object.assign({ effect: s.effect, verb: s.verb, target: vid, except: exc, anyForm: s.anyForm, why: "", sources: [], written: true, words: [key(t)] }, sid ? { prov: sid } : {}));
          out.about.push([vid, s.anyForm]); out.changes.push([L.id, s.verb, vid]);
          return;
        }
        if (s.effect !== "allow") { addWord(L, s.effect, t, exc, s.anyForm); return; }
        var tid = page(t);
        if (!tid) return;
        L.allows = L.allows || []; if (L.allows.indexOf(tid) < 0) L.allows.push(tid);
        out.about.push([tid, !!s.anyForm]); lift(L.rules, tid, st); out.changes.push([L.id, "allows", tid]);
      });
    }
    // taking back what a lens allowed, or an allergy, writes no rule and is still a change to keep
    if (!out.changes.length && JSON.stringify(st.lenses) !== was) out.changes.push([s.lens || "Mine", "changed", ""]);
    return out;
  }

  // ---------- changes made on a concept page ----------
  // What a visitor takes out is kept in st.gone, in order, so that a newer seed can be read without it (redo).
  function gone(st, what) { (st.gone = st.gone || []).push(what); }
  function unname(st, id, name) {
    st.pages.forEach(function (p) {
      if (p.id !== id) return;
      p.alt = p.alt.filter(function (a) { if (key(a) !== key(name)) return true; if (p.altSrc) delete p.altSrc[a]; return false; });
    });
    gone(st, ["name", id, name]);
  }
  function pageOf(st, id) { return st.pages.filter(function (p) { return p.id === id; })[0]; }
  // where the main name of a concept came from: who wrote or renamed it, the import that brought it, or the ontology itself
  function nameSource(st, p) { return p.nameSrc || p.from || (p.kind === "page" ? "" : st.defaultSource); }
  // a name p goes on being found by, with its source; also without its bracket, unless that finds another concept
  function keepName(st, p, name, src) {
    [name, clean(name.replace(/\s*\([^)]*\)\s*/g, " "))].forEach(function (n, i) {
      if (!key(n) || [p.name].concat(p.alt).some(function (a) { return key(a) === key(n); })) return;
      if (i && makeContext(st).senses(n).some(function (x) { return x !== p.id; })) return;
      p.alt.push(n);
      if (src) (p.altSrc = p.altSrc || {})[n] = src;
    });
  }
  // The new name goes on the same concept, so its facts, other names and sources stay. The old name stays as an other name:
  // an app may still send it. Returns { refused } when nothing was changed.
  function rename(st, id, name, source) {
    var p = pageOf(st, id), nm = clean(name), was = p.name, src = nameSource(st, p), ctx = makeContext(st);
    nm = nm.charAt(0).toUpperCase() + nm.slice(1);
    if (!key(nm)) return { refused: "Write the new name first" };
    if (nm === was) return { refused: "That is its name now" };
    var others = ctx.senses(nm).filter(function (x) { return x !== id; });
    if (others.length) return { refused: "\u201c" + nm + "\u201d is already a name of " + others.map(ctx.name).join(" and "), ids: others };
    var own = p.alt.filter(function (a) { return key(a) === key(nm); })[0];
    p.nameSrc = own ? (p.altSrc || {})[own] || st.defaultSource : cite(st, source);
    if (own) unname(st, id, own); // also taken out of a newer seed, so it does not come back beside the new name
    p.name = nm;
    keepName(st, p, was, src);
    return {};
  }
  // Everything that names a concept: a fact or a definition of another one, or a lens with a rule, an allowance or a ruling on it
  function pointsTo(st, id) {
    var out = [];
    st.pages.forEach(function (p) {
      if (p.id === id) return;
      p.facts.forEach(function (f) { if (f[1] === id) out.push({ page: p.id, fact: f }); });
      if (p.def && (p.def.genus === id || p.def.value === id)) out.push({ page: p.id, def: true });
    });
    st.lenses.forEach(function (L) {
      var ids = (L.allows || []).concat(L.base ? [] : Object.keys(L.rulings || {}));
      L.rules.forEach(function (r) { if (!r.fromBase) ids = ids.concat(r.target, r.except || [], r.with || [], r.within || []); });
      (L.exceptions || []).forEach(function (e) { ids.push(e.allow, e.within); });
      if (ids.indexOf(id) >= 0) out.push({ lens: L.id });
    });
    return out;
  }
  // The classes the studio's own rules look for by their id: onto-core.js for the first three, the reader of plant milks for the rest.
  function builtIn(id) { return ["Product", "Ingredient", "UnstatedSource"].concat(MILKED, FLAVOURS).indexOf(id) >= 0; }
  function drop(st, id) {
    st.pages = st.pages.filter(function (p) { return p.id !== id; });
    gone(st, ["page", id]);
  }
  // Two entries for one thing become one, a. It keeps the facts and the names of both, each with its source; what pointed at b
  // points at a. A fact both had keeps the second source in f[4], a name both had keeps both in a list.
  function join(st, a, b) {
    var B = pageOf(st, b), A = pageOf(st, a), D = st.defaultSource;
    var to = function (x) { return x === b ? a : x; }, once = function (xs) { return xs.filter(function (x, i) { return x && xs.indexOf(x) === i; }); };
    var turn = function (o, k) { if (o && o[k]) o[k] = Array.isArray(o[k]) ? once(o[k].map(to)) : to(o[k]); };
    var both = function (x, y) { var all = once([].concat(x || D, y || D)); return all.length > 1 ? all : all[0]; };
    var put = function (p, f) {
      var g = p.facts.filter(function (x) { return x[0] === f[0] && x[1] === f[1]; })[0];
      if (!g) { p.facts.push(f); return; }
      if (!g[2]) g[2] = D;
      [[f[2] || D, f[3]]].concat(f[4] || []).forEach(function (s) {
        if (s[0] === g[2] || (g[4] || []).some(function (x) { return x[0] === s[0]; })) return;
        g[3] = g[3] || null; g[4] = (g[4] || []).concat([s]);
      });
    };
    gone(st, ["merge", a, b]);
    if (!B) return;
    if (!A) st.pages.push(A = { id: a, name: B.name, kind: "page", alt: [], text: "", facts: [], src: [], history: [] }); // redo: a concept the visitor made
    // one without a source of its own came with its page: say which source that is, before the links of both pages are put together
    [A, B].forEach(function (p) {
      p.facts.forEach(function (f) { if (!f[2]) f[2] = D; });
      p.alt.forEach(function (n) { p.altSrc = p.altSrc || {}; if (!p.altSrc[n]) p.altSrc[n] = D; });
      if (p.def && !p.def.src) p.def.src = D;
    });
    var names = [[B.name, nameSource(st, B)]].concat(B.alt.map(function (n) { return [n, B.altSrc[n]]; }));
    A.src = once((A.src || []).concat(B.src || []));
    A.facts = A.facts.concat(B.facts);
    if (B.senses) A.senses = (A.senses || []).concat(B.senses);
    if (B.kind === "class") A.kind = "class";
    ["def", "text", "wikidata", "ref", "dish", "settle"].forEach(function (k) { if (!A[k] && B[k]) A[k] = B[k]; });
    st.pages = st.pages.filter(function (p) { return p !== B; });
    st.pages.forEach(function (p) {
      turn(p.def, "genus"); turn(p.def, "value");
      if (p !== A && !p.facts.some(function (f) { return f[1] === b; })) return;
      var facts = p.facts; p.facts = [];
      facts.forEach(function (f) { f[1] = to(f[1]); if (f[1] !== p.id) put(p, f); });
    });
    st.lenses.forEach(function (L) {
      L.rules.concat(L.exceptions || []).forEach(function (r) { ["target", "except", "with", "within", "allow"].forEach(function (k) { turn(r, k); }); });
      turn(L, "allows");
      [L.rulings, L.why].forEach(function (m) { if (m && m[b] !== undefined) { m[a] = m[b]; delete m[b]; } });
    });
    names.forEach(function (n) {
      var same = [A.name].concat(A.alt).filter(function (x) { return key(x) === key(n[0]); })[0];
      if (!same) keepName(st, A, n[0], n[1]);
      else if (same === A.name) A.nameSrc = both(nameSource(st, A), n[1]);
      else A.altSrc[same] = both(A.altSrc[same], n[1]);
    });
  }
  // How a lens names a concept, with the lens it is based on: "avoid" for a rule on it, "except" for an exception to one
  function rolesIn(st, L, id, seen) {
    if (!L || seen[L.id]) return [];
    seen[L.id] = 1;
    var out = [], has = function (v) { return [].concat(v || []).indexOf(id) >= 0; };
    L.rules.forEach(function (r) {
      if (r.target === id) out.push(r.with ? "with" : r.effect + !!r.anyForm);
      ["except", "with", "within"].forEach(function (k) { if (has(r[k])) out.push(k); });
    });
    (L.exceptions || []).forEach(function (e) { if (e.allow === id || e.within === id) out.push("allow"); });
    if (has(L.allows)) out.push("allow");
    if ((L.rulings || {})[id]) out.push("ruling");
    return out.concat(rolesIn(st, st.lenses.filter(function (x) { return x.id === L.base; })[0], id, seen));
  }
  // The concept called name goes into the concept id. Returns { refused } when nothing was changed.
  function merge(st, id, name) {
    var ctx = makeContext(st), exact = st.pages.filter(function (p) { return key(p.name) === key(name); });
    var ids = exact.length === 1 ? [exact[0].id] : ctx.senses(name), A = pageOf(st, id), B = pageOf(st, ids[0]);
    if (!key(name)) return { refused: "Write the name of the other concept first" };
    if (!ids.length) return { refused: "I do not know \u201c" + clean(name) + "\u201d" };
    if (ids.length > 1) return { refused: "\u201c" + clean(name) + "\u201d is a name of " + ids.map(ctx.name).join(" and ") + ", so write the main name of the one you mean", ids: ids };
    if (A === B) return { refused: "\u201c" + clean(name) + "\u201d is a name of " + A.name + " already" };
    if (builtIn(B.id)) return { refused: "The studio's own rules use " + B.name + ", so open it and merge " + A.name + " into it", ids: [B.id] };
    var sort = function (p) { return p.kind === "process" || p.kind === "value" ? p.kind : "thing"; };
    if (sort(A) !== sort(B)) return { refused: A.name + " and " + B.name + " are not the same sort of entry: " + [A, B].map(function (p) { return p.name + " is " + { process: "a way to obtain something", value: "a property", thing: "a thing" }[sort(p)]; }).join(", "), ids: [B.id] };
    var uses = function (p, q) { return p.def && (p.def.genus === q.id || p.def.value === q.id); };
    if ((A.def && B.def) || uses(A, B) || uses(B, A)) return { refused: (A.def && B.def ? "Both have a definition" : "The definition of " + (uses(A, B) ? A : B).name + " names the other") + ", so remove a definition first", ids: [B.id] };
    // one a lens avoids and one it allows would turn a No into a Yes, or the other way, without a word
    var split = st.lenses.filter(function (L) {
      var x = rolesIn(st, L, A.id, {}), y = rolesIn(st, L, B.id, {}), all = x.concat(y);
      return x.length && y.length && (all.some(function (r) { return r !== all[0]; }) || !/^(avoid|caution)/.test(all[0]));
    });
    if (split.length) return { refused: split.map(function (L) { return L.name; }).join(", ") + (split.length > 1 ? " have" : " has") + " different rules for " + A.name + " and " + B.name + ", so change those rules first", ids: [B.id] };
    var was = B.name;
    join(st, A.id, B.id);
    return { merged: was, into: { from: B.id, to: A.id } };
  }
  function redo(st, list) {
    list.forEach(function (g) { if (g[0] === "name") unname(st, g[1], g[2]); else if (g[0] === "merge") join(st, g[1], g[2]); else drop(st, g[1]); });
    return st;
  }

  // A diet saved by an older studio kept each word you wrote as one food. Read it again, so it covers what the word covers
  // now, on a published lens too. Your own diet is taken out when it rests on a word nothing is known about, so the studio asks
  // for it again: it gave a wrong Yes. A lens built on it stays, and never says Yes until you do. What you eat stays out of a
  // wider rule ("no dairy", but ghee); when both name the same food the order is not known, so the answer stays No.
  function mend(st) {
    var gone = [], one = st.lenses.some(function (L) { return L.id === "Mine"; });
    // "My diet is vegan with honey" made a lens of its own in an older studio: it is yours, or an earlier one beside yours
    st.lenses.forEach(function (L) {
      if (L.id === "Mine" || L.published !== false || key(L.name) !== "my diet") return;
      if (one) { L.name = L.short = "My earlier diet"; L.aka = ["my earlier diet"]; return; }
      var id = L.id; one = true;
      Object.assign(L, { id: "Mine", person: "you", aka: ["my diet", "my lens", "me"] });
      st.lenses.forEach(function (x) { if (x.base === id) x.base = "Mine"; });
    });
    // "I am gluten free" was a lens built on the EU one, and the next diet took its place: now its rules are your own
    st.lenses.forEach(function (L) {
      var B = L.id === "Mine" && st.lenses.filter(function (x) { return x.id === L.base && x.group === "EU allergens"; })[0];
      if (!B) return;
      delete L.base; L.allergy = true;
      L.rules = L.rules.filter(function (r) { return !r.fromBase; }).concat(B.rules.map(function (r) { return Object.assign({}, r, { written: true, words: [] }); }));
    });
    var ctx = makeContext(st);
    st.lenses = st.lenses.filter(function (L) {
      var lost = L.id === "Mine" && L.rules.some(function (r) { return r.written && !r.fromBase && !ctx.known(r.target) && !ctx.covers(ctx.name(r.target)).length; });
      if (lost) gone.push(L.name);
      return !lost;
    });
    st.lenses.forEach(function (L) {
      var rules = [], seen = {}, unsure = [], own = function (r) { return r.written && !r.fromBase && !r.words; };   // this studio keeps the words, so it is repaired once
      if (!L.rules.some(own)) return;
      L.rules.forEach(function (r) {
        var to = own(r) ? ctx.covers(ctx.name(r.target)) : [];
        if (!to.length || ctx.known(r.target)) to = [r.target].concat(to);
        var eu = own(r) && r.effect === "avoid" ? ctx.free(ctx.name(r.target)) : [];
        unsure = unsure.concat(eu.filter(function (x) { return x.effect === "caution"; }));
        to.forEach(function (t) {
          var any = r.anyForm || eu.some(function (x) { return x.target === t && x.effect === "avoid" && x.anyForm; });
          var k = [t, r.effect, r.with, any, r.except, r.within, r.fromBase].join("|");
          if (!seen[k]) { seen[k] = 1; rules.push(Object.assign({}, r, { target: t }, any ? { anyForm: true } : {}, own(r) ? { words: [] } : {})); }
        });
      });
      unsure.forEach(function (x) { if (!rules.some(function (r) { return r.effect === "caution" && r.target === x.target; })) rules.push(Object.assign({}, x, { written: true, words: [] })); });
      L.rules = rules;
      (L.allows || []).slice().forEach(function (a) {
        if (rules.some(function (r) { return r.written && !r.fromBase && r.effect === "avoid" && r.target === a && (r.except || []).indexOf(a) < 0; })) L.allows = L.allows.filter(function (x) { return x !== a; });
        else lift(rules, a, st);
      });
    });
    return gone;
  }

  // ---------- reading an ingredient label ----------
  // The rules follow SustainableShopping/ingredient-extraction (section finding, allergen sentences, additive codes,
  // fail closed) and the Open Food Facts approach (a nested tree; "A and B" is checked against the known names).
  // Function names: the 26 functional classes of Regulation (EC) No 1333/2008, Annex I.
  var ROLES = ["sweetener", "colour", "preservative", "antioxidant", "carrier", "acid", "acidity regulator", "anti-caking agent",
    "anti-foaming agent", "bulking agent", "emulsifier", "emulsifying salt", "firming agent", "flavour enhancer", "foaming agent",
    "gelling agent", "glazing agent", "humectant", "modified starch", "packaging gas", "propellant", "raising agent", "sequestrant",
    "stabiliser", "thickener", "flour treatment agent"];
  function roleOf(s) {
    var k = String(s).toLowerCase().replace(/\s+/g, " ").trim().replace(/\bcolor/g, "colour").replace(/\bflavor/g, "flavour")
      .replace(/stabiliz/g, "stabilis").replace(/\banti ?caking/g, "anti-caking").replace(/\banti ?foaming/g, "anti-foaming");
    var one = k.replace(/(salt|gas|agent|starch|regulator|enhancer)(?:e?s)$/, "$1").replace(/(?:ies)$/, "y").replace(/([^s])s$/, "$1");
    return ROLES.indexOf(k) >= 0 ? k : ROLES.indexOf(one) >= 0 ? one : null;
  }
  // "Permitted natural colours", "Thickeners & stabilisers": the name only says what the additive is for
  function onlyFunction(s) {
    return String(s).split(/\s*(?:&|\/|\band\b)\s*/i).every(function (x) {
      x = x.replace(/^(?:(?:contains|permitted|natural|nature[ -]identical|artificial|synthetic|added|edible|food|class\s+\w+)\s+)+/i, "");
      return roleOf(x) || /^(?:leavening agents?|dough conditioners?|(?:flour )?improvers?|(?:food )?additives?)$/i.test(x);
    });
  }
  var HEADING = /(?:^|\n)[ \t]*i?ngr[eé]d[il]ents?\b[ \t]*[:.\-]?/i;
  var PLACE = "(?:facilit(?:y|ies)|factor(?:y|ies)|plant|unit|equipment|premises|machinery|environment|kitchen|bakery|lines?|site)\\b";
  var STOP = new RegExp("(?<![(\\[{]\\s?)\\b(?:made|produced|packe?d|packaged|processed|prepared|manufactured)\\s+(?:in|on|at)\\s+[^.,;()]{0,60}?\\b" + PLACE +
    "|\\b(?:contains\\s*:|(?:may|might|could|can)\\s+(?:also\\s+)?contain|allergen|allergy\\s+advice|nutrition(?:al)?\\s+(?:information|info|facts?|values?|declaration)|best\\s+before|use\\s+by|expiry|manufactured\\s+(?:by|for|in)|mfd\\b|marketed\\s+by|packed\\s+by|storage|store\\s+(?:in|at)|net\\s+(?:wt|weight|qty|quantity)|directions|how\\s+to\\s+use|fssai|customer\\s+care)", "i");
  // "Free from: milk, egg" ends a list after a period, or on a line of its own. "oats\nfree from gluten, milk powder" goes on
  var FREE = /(?<=\.\s{0,3})[Ff](?:ree|REE)\s+(?:from|of|From|Of|FROM|OF)\b|(?<=\n\s{0,3})(?:F(?:ree|REE)\s+(?:from|of|From|Of|FROM|OF)\b|free\s+(?:from|of)\s*:)/;
  // no colon and more names behind it: are they absent too, or the next items?
  var TWO_WAYS = /^free\s+(?:from|of)\b(?!\s*:)[^]*[,;•·●]/i;
  var CONTAINS_SENTENCE = /(?:^|\n|\.\s+)\s*contains\b(?!\s*(?:less|\d|one|two|:))/i;
  var END_PERIOD = /(?<!\d)\.(?=[ \t]*(?:\n|$|\*))/;
  // what an allergen statement starts with; its list runs to the period or to the next thing a label says
  var MAY = "(?:may|might|could|can)\\s+(?:also\\s+)?contain\\b", ALLERGEN = new RegExp("(?:\\ballerg(?:ens?|y|ies|enic\\s+ingredients?)(?:\\s+(?:information|info|advice|warning|statement|declaration|notice|present|contained))?(?:\\s*\\(?\\s*in\\s+bold\\)?)?\\s*[:!\\n(–—-]\\s*(?!free\\b)(?:contains\\b|" + MAY + ")?" +
    "|(?:^|(?<=\\n)|(?<=\\.\\s))allergens\\s+(?!are\\b|in\\b|is\\b|may\\b|can\\b|see\\b|listed\\b|shown\\b|highlighted\\b)|\\bcontains\\s*:|\\b" + MAY +
    "|(?:^|(?<=\\n)|(?<=\\.\\s))contains\\b(?!\\s*(?:less|no\\b|\\d|one|two)))\\s*:?\\s*(?:(?:the\\s+following\\s+)?allergens?\\s*[:(]\\s*)?(?:traces?\\s+of\\s*:?\\s*)?", "gi");
  // "For allergens, see ingredients in bold" points at the list and names nothing
  var POINTER = /(\bfor\s+allergens?\b(?:(?!\bcontains\b|\bi?ngr)[^.:]){0,120}?)?\bsee\s+(?:(?:the|ingredients?|allergens?|underlined|highlighted|bold|text|type|in|above|below|capitals|list|front|back|base|side|lid|cap|of|pack|packaging)\b[\s*]*)+|\b(?:allergens?|ingredients?)\s+(?:are\s+)?(?:(?:highlighted|listed|shown|printed|marked|underlined)\s+)?in\s+(?:bold|capitals|descending\s+order)\b(?:\s+(?:type|text|are\s+allergens))*(?!\s*\)?\s*:)|\bno\s+(?:known\s+)?allergens?\b(?:\s+present)?|\bdoes\s+not\s+contain\s+any(?:\s+of\s+the)?(?:\s+\d+)?(?:\s+(?:major|known|common))?\s+allergens?\b/gi;
  // "Gluten free", "No added sugar", "Free from milk, egg and nuts": the name in it is what is not there
  var WORD = "(?!(?:but|and|or|nor|contains?|may|might|made|with|see|produced|processed)\\b)\\p{L}+", SOME = "(?:(?:any|of|the(?:\\s+\\d+)?|added|artificial|major|known)\\s+)*", NAME = WORD + "(?:[ \\t]+" + WORD + "){0,2}";
  // 0% and zero say there is none only of what a label counts that way; "0% yoghurts" speaks of the fat in them. A food has
  // to be the whole name: "0% soya yoghurt" and "0% peanut butter" are foods, and so is the milk of "0% fat-free milk".
  // A line break ends the name, unless a word follows that such names end with ("0% soya", then "yoghurt")
  var NONE = "(?:(?:(?:trans|saturated)\\s+fats?|fats?|sugars?|salt|sodium|cholesterol|caffeine|alcohol|gluten|lactose|palm\\s+oil|preservatives?|colou?rs?|flavou?rs?|additives?|msg)\\b(?![ \\t-]*free\\b)" +
    "|(?:dairy|eggs?|(?:pea|tree\\s+)?nuts?|soya?|wheat|maida|fish|meat|pork|honey|gelatine?|onions?|garlic)\\b(?!(?:[^\\S\\n]|-)+(?!(?:and|n?or)\\b)\\p{L})(?![\\s-]+(?:milk|yogh?o?urt|dahi|curds?|paneer|butter|cream|cheese|noodles?|pasta|sauce|oil|flour|powder|paste|protein|lecithin|chunks|bread|mayo(?:nnaise)?)\\b(?![ -]free\\b)))";
  var ABSENT = new RegExp("(?<!\\p{L})(?!(?:and|n?or|with)\\b)(?:(?:trans|saturated)\\s+fat|\\p{L}+)[ -]free\\b(?!\\s+(?:from|of)\\b)|(?<!\\bnot\\s+)\\b(?:(?:free\\s+(?:from|of)|(?:does|do)\\s+not\\s+contain)\\s*:?\\s+" + SOME + NAME + "(?:\\s*,\\s*" + NAME + ")*(?:\\s*,?\\s*(?:and|or|nor|&)\\s+" + NAME + ")?" +
    "|no\\s+(?!longer\\b)" + SOME + NAME + "(?:\\s*,\\s*" + NAME + ")+\\s*,?\\s*n?or\\s+" + NAME +
    "|(?!(?<=:\\s*)no\\s*\\n)(?:no(?!\\s+longer\\b)|without|contains\\s+no|non)[\\s-]+" + SOME + WORD + "(?:\\s+or\\s+" + WORD + ")*" +
    "|(?:zero|(?<!(?<![\\p{L}\\d])\\d+\\s?[.,·]\\s?)0\\s*%)[\\s-]+" + SOME + NONE + "(?:\\s+or\\s+" + WORD + ")*)", "giu");
  var LISTED = new RegExp("^((?:free\\s+(?:from|of)|(?:does|do)\\s+not\\s+contain|no)\\s*:?\\s+" + SOME + ")([^]*)$", "iu");
  // Blanks what a text says is not in it. In a list, a later part only when it is a name we know, so "free from gluten,
  // includes milk" keeps the milk; after other names ("contains: wheat, free from nuts, milk") only the first part.
  // In an allergen line (list) "no" and "0%" speak of what follows only where a part begins: "Nuts: No Milk" can be read in two ways.
  function absent(t, ctx, list) {
    var name = function (x) { x = clean(x); return ctx.senses(x).length > 0 || !!roleOf(x) || /^(?:colou?r|flavou?r|sweetener|additive)(?:ing)?s?$/i.test(x); };
    return t.replace(ABSENT, function (m) {
      // "lactose-free milk", "non-hydrolysed lecithin": a food whose own name says free or non
      var at = arguments[arguments.length - 2], from = Math.max(t.lastIndexOf(",", at), t.lastIndexOf(":", at), t.lastIndexOf("\n", at)) + 1;
      from += /^(?:[^]*\s(?:and|or|&)\s)?/i.exec(t.slice(from, at))[0].length;
      if (ctx.senses(clean(t.slice(from, from + 200).split(/[,;\n]|\s+and\s+/i, 1)[0])).length) return m;
      if (/\b(?:not|never|no\s+(?:longer|more)|almost|nearly|virtually|practically|mostly)\s+$/i.test(t.slice(0, at))) return m; // "no longer milk free"
      // "99% milk free" and "99% free from milk" have some in them; "99% fat free" is about the fat
      if (/\bfree\b/i.test(m) && !/^(?:free\s+(?:from|of)\s+)?(?:(?:trans|saturated)\s+)?(?:fat|sugar|salt|caffeine|alcohol)(?:[ -]free)?$/i.test(m) && /(?<!(?<![\d.,·])100(?:[.,·]0+)?\s*)(?:%|\bper\s?cent)[\s(]*$/i.test(t.slice(0, at))) return m;
      // "Nuts: No Milk", and a table with "No" on a line of its own, do not say which of the two they speak of
      var wraps = /^(?:no|zero|non|0\s*%)[^\S\n]*\n/i.test(m);
      if (/^without[^\S\n]*\n/i.test(m) && /[:\u2013\u2014-][^\S\n]*$/.test(t.slice(0, at))) return m;
      if ((wraps || (list && /^(?:no\b|zero\b|0)/i.test(m))) && !/(?:^|[,;.(+•·●]|\b(?:and|or|but|also|has|have|contains))[^\S\n]*$/i.test(wraps ? t.slice(0, at) : t.slice(0, at).replace(/\s+$/, function (x) { return /\n/.test(x) ? "," : x; }))) return m;
      var l = LISTED.exec(m), end = m.length, gap = 0, after = /\S/.test(t.slice(0, arguments[arguments.length - 2]));
      if (l) {
        end = l[1].length;
        l[2].split(/(\s*,\s*(?:(?:and|n?or|&)\s+)?|\s+(?:and|n?or|&)\s+)/i).every(function (x, i) {
          if (i % 2) { gap = x.length; return !after; }
          var w = x.split(/(\s+)/), k = w.length;
          while (k > 1 && !name(w.slice(0, k).join(""))) k -= 2;
          if (i && !name(x)) return false;
          end += gap + w.slice(0, k).join("").length;
          return k === w.length;
        });
      }
      return m.slice(0, end).replace(/[^\n]/g, " ") + m.slice(end);
    });
  }
  // "Made in a facility that also processes milk", "Traces of nuts": what follows the marker may be in the food
  var FACILITY = new RegExp("\\b(?:in|on|at|our|this|same|shared)\\s+(?:(?:an?|the|this|our|same|shared|other|also)\\s+)*(?:[a-z]+\\s+)?" + PLACE, "i");
  var MARKER = /\b(?:traces?\s+of|shared\s+with|used\s+for|in\s+which|where|process(?:es|ing)?|handl(?:es?|ing)|us(?:es?|ing)|contain(?:s|ing)?|pack(?:s|ages|ing)?|mak(?:es?|ing)|manufactures|produces|stores?|with)\b\s*:?/i;
  var FILLER = /^(?:(?:products?|also|other|foods?|items?|that|which|the|some|to|from|of|used|handled|processed|present|stored|packed|made|produced|it|this)\b\s*)+$/i;
  // text after the list that is not about what is in the food, when it also names no food and says nothing of allergens
  var ASIDE = new RegExp("\\b(?:keep|stored?|storage|refrigerat\\w*|freez\\w*|opened|opening|consume|seal|shake|airtight|best\\s+(?:before|results)|bbe?|use(?:d|\\s*-?\\s*by)?|expir\\w*|exp|pkd|mf[gd]|mktd|date|months|batch|lot|barcode|mrp|m\\.r\\.p|rs|price|net|weight|quantity|qty|size|manufactur\\w*|market\\w*|distribut\\w*|import\\w*|produced\\s+(?:by|for|in)|made\\s+(?:in|for|by)|pack(?:ed|aged)\\s+(?:in|by|for|on|under)|packaging|ltd|limited|pvt|inc|llc|gmbh|company|industr\\w*|regd|office|address|fssai|lic|licen[cs]e|customer|consumer|contact|call|tel|phone|e-?mail|visit|follow|feedback|questions|suitable\\s+for|vegetarians?|vegans?|halal|kosher|certified|organic\\s+ingredients?|ingredients\\s+are\\s+organic|gmo|recycl\\w*|planet|dispose|origin|product\\s+of|low|high|rich|source\\s+of|quality|taste|proprietary|nutrition\\w*|typical\\s+values|per\\s+\\d+\\s*(?:g|ml)?|percent\\w*|reference|daily|usda|organic$|plant[ -]based|servings?|serve|directions|instructions?|preparation|microwave|heat|cook(?:ing)?|oven|frozen|thaw\\w*|defrost\\w*|guaranteed|ready\\s+to|protect|sunlight|litter|open\\s+here|tear|recipes?|delicious|registered|trademark|rights\\s+reserved|patent|qr\\s+code|join|verified|producer|agriculture|haccp|fsc|iso|boil|choking|children|contents|how\\s+to\\s+use)\\b|www\\.|https?:|@|\\.com\\b|₹", "i");
  // from the nutrition table or the maker's address on, an unknown word is not a food name either
  var REST = /\b(?:nutrition(?:al)?\s+(?:information|info|facts?|values?|declaration)|typical\s+values|(?:manufactured|marketed|packed|distributed|imported|mfd|mfg|mktd)\.?\s+by|customer\s+care|directions|how\s+to\s+use)/i;
  var NUTRIENT = /\b(?:energy|calories|cholesterol|carbohydrates?|(?:trans|total|saturated)?\s*fat|(?:mono|poly|un)?-?(?:un)?saturate[sd]?|polyols|starch|thiamine?|riboflavin|niacin|folate|folic\s+acid|biotin|pantothenic\s+acid|phosphorus|magnesium|zinc|selenium|iodine|copper|manganese|(?:added|total)?\s*sugars?|fib(?:re|er)|protein|salt|sodium|vitamins?(?:\s+[a-k]\d*)?|calcium|iron|potassium|water)\b/gi;
  // a nutrition row holds nothing else than a nutrient, an amount and these
  var ROW = /^(?:[^\p{L}]|(?:k?g|mg|mcg|µg|iu|kj|k?cal|oz|m?l|of|which|per|serving|less|than|about|low|high|rich|good|excellent|source|zero|in|and|a|is|dietary|total|added|includes?|daily|values?|r?dv|rda|nrv|ri|content|max|min|naturally|occurring)(?!\p{L}))*$/iu;
  // what to do with the food at home: the foods in it are the cook's
  var COOK = /^[^\p{L}]*(?:(?:pre)?heat(?!\s*-?\s*treated)|cook|boil|fry|add|stir|mix(?!\s+of)|bake|simmer|pour|drain|sprinkle)\b(?!-)(?!.*\b(?:made|our|contents?|sachet|packet|pouch|powder|seasoning|inside|included|provided|enclosed|supplied)\b)[^:\n]*$/iu;
  var ADDRESS = /(?:\b[A-Z][A-Za-z.]+\s+)?\b[A-Z][A-Za-z.]+,\s*[A-Z]{2}\s+\d{5}\b/g; // "Orange, CA 92868"
  // words a label uses that are also names in the ontology
  var LABELWORD = /\b(?:dates?\s+of|date(?!\s+(?:syrup|paste|sugar|powder|pur[eé]e|palm|flavou?r))|products?|ingredients?|additives?|plant[ -]based|(?:pure\s+)?veg)\b/gi;
  // said outside the list, these always matter: who should not eat it, and any other word on allergens or contents
  var UNFIT = /\bno[\s-]+(?:longer|more)\b(?!\s+(?:than|keep|store))|\bno\s+(?:veg(?:an)?s?|vegetarians?)\b|\b(?:not|un|no\s+longer)\s*(?:suitable|recommended|fit)\s+for\b(?!\s+(?:children|infants|babies|microwav|freez|home))|\bcannot\s+guarantee|\bnon\s*-?\s*veg|\b(?:not|never|no\s+longer|isn['’]?t)\s+(?:(?:a|an|for|be|intended|meant|safe|applicable|strictly|100\s*%)\s+)*(?:vegan|vegetarian|jain|halal|kosher)|\b(?:vegan|vegetarian|jain|halal|kosher)s?\s*[:?-]\s*no\b|\b(?:not(?!\s+contain)|never|no\s+longer|cannot|can['’]?t|isn['’]?t)\b[^.,\n]{0,40}\b(?:free|without)\b/i;
  var SAYS = /\ballerg|\bcontain(?:s|ing|ed)?\b(?!\s*(?:no\b|naturally|about|approx|(?:\d+|two|three|four|five|six)\s*(?:x\s*\d+\s*)?(?:servings?|portions?|pieces?|pcs|packs?|sachets?|units?|slices?|biscuits?|k?g|m?l|k?cal|calories)\b))|\btraces?\s+(?:of|amounts?)\b|\b(?:may|might|could)\s+be\s+present\b|\b(?:contient|contenir|contiene|contener|contenere|cont[eé]m|conter|enth[aä]lt|enthalten|bevat(?:ten)?|spuren|sporen|trazas|tracce|tra[cç]os)\b/i;
  // ponytail: animal words the ontology has no entry for yet; drop one when its entry is accepted
  var ANIMAL = /\b(?:animal|beef|pork|veal|mutton|lamb|bacon|lard|tallow|suet|collagen|lanolin|whey|casein\w*|squid|octopus|cuttlefish|shellac|carmine|cochineal|isinglass)\b/i;
  var UNREADABLE = /(?!\p{Script=Latin})\p{L}/u; // a script the reader does not know can name anything
  var LETTERS = /\p{L}[\p{L}\p{M}]/u;
  var CODE = /^(ins|e)?\s*-?\s*(\d{3,4})\s*([a-z]?)\s*(?:\(\s*([ivx]+)\s*\))?$/i;
  var PERCENT = /^(\d+(?:[.,]\d+)?)\s*%$/;
  var LEAD = /^(?:(?:and|&|with)\s+|contains\s+(?:less\s+than\s+)?\d+(?:[.,]\d+)?\s*%\s*(?:or\s+less\s+)?(?:of\s*)?:?\s*|(?:less\s+than\s+)?\d+(?:[.,]\d+)?\s*%\s*or\s+less\s+of\s*:?\s*)/i;
  var OPEN = "([{", CLOSE = ")]}", SEP = ",;•·●";

  function codeText(s) {
    var m = CODE.exec(clean(s));
    return m ? (m[1] ? (m[1].toLowerCase() === "e" ? "E" : "INS ") : "") + m[2] + m[3].toLowerCase() + (m[4] ? "(" + m[4].toLowerCase() + ")" : "") : null;
  }
  function codeConcept(code, ctx) {
    var m = CODE.exec(code), n = m[2] + m[3].toLowerCase();
    return ctx.concept("E" + n) || ctx.concept("E" + m[2]) || ctx.concept("INS " + n) || null;
  }
  // printed text -> name: a word broken across lines with a hyphen is joined ("Malto-\ndextrin")
  function nameText(s) { return clean(s.replace(/([A-Za-z])-[ \t]*\n[ \t]*([a-z])/g, "$1$2")).replace(/[*\s]+$/, ""); }

  // One bracket level: items split by separators; a bracket group is read recursively. Returns {items, i} or {error}.
  function scan(s, i, end, inside) {
    var items = [], cur = { start: i, groups: [] };
    for (; i < end; i++) {
      var c = s.charAt(i);
      if (OPEN.indexOf(c) >= 0) {
        var r = scan(s, i + 1, end, true);
        if (r.error) return r;
        cur.groups.push({ start: i, end: r.i + 1, items: r.items });
        i = r.i;
      } else if (CLOSE.indexOf(c) >= 0) {
        if (!inside) return { error: "A bracket closes that never opened, so the nesting cannot be read." };
        cur.end = i; items.push(cur);
        return { items: items, i: i };
      } else if (SEP.indexOf(c) >= 0) {
        cur.end = i; items.push(cur); cur = { start: i + 1, groups: [] };
      }
    }
    if (inside) return { error: "A bracket does not close, so the list is cut off or the nesting cannot be read." };
    cur.end = end; items.push(cur);
    return { items: items, i: end };
  }

  // where the list stops; "(wheat flour, packed in a facility with milk)" is inside a bracket and stops nothing
  function stopIn(body) {
    var rx = new RegExp(STOP.source, "gi"), at = new RegExp(PLACE + "$", "i"), m;
    while ((m = rx.exec(body)) && at.test(m[0]) && body.slice(0, m.index).split(/[(\[{]/).length > body.slice(0, m.index).split(/[)\]}]/).length);
    return m;
  }
  // whether a text names a food, read word by word, whatever stands between the names
  function foodsIn(t, ctx) {
    return t.split(/[^\p{L}\p{N}\s'-]+/u).some(function (x) { return x.split(NOT_PART).some(function (y) { return namedParts(y, ctx).parts.length; }); });
  }
  function readLabel(text, ctx) {
    var blank = function (m) { return m.replace(/[^\n]/g, " "); };
    // a very long run of blanks is one line break; then words that only point at the list are blanked, so places stay true
    text = String(text || "").replace(/\s{200,}/g, "\n").replace(POINTER, function (m, lead) {
      return lead && (ANIMAL.test(lead) || foodsIn(lead.replace(/cereals\s+containing\s+gluten/i, " "), ctx)) ? "   " + lead.slice(3) + blank(m.slice(lead.length)) : blank(m); // "For allergens (milk, egg) see ..."
    });
    var out = { ok: false, items: [], allergens: [], notRead: [], skipped: [] };
    var h = HEADING.exec(text), b0 = h ? h.index + h[0].length : 0;
    if (!h && /\n/.test(text.trim()) && !/[,;•·●]/.test(text)) { out.why = "No ingredient list found: there is no Ingredients heading and no commas between items."; return out; }
    var body = text.slice(b0), b1 = body.length, why = "end";
    [END_PERIOD, { exec: stopIn }, FREE, CONTAINS_SENTENCE, HEADING].forEach(function (rx) { var m = rx.exec(body); if (m && m.index < b1) { b1 = m.index; why = "stop"; } });
    b1 += b0;
    statements(text, h ? h.index : 0, b1, ctx, out);
    var sec = text.slice(b0, b1);
    if (!clean(sec)) { out.why = "No ingredient list found after the heading."; return out; }
    if (why === "end" && /[,;\-([{&]\s*$/.test(sec)) { out.why = "The list is cut off: it ends with “" + sec.trim().slice(-1) + "”."; return out; }
    var r = scan(text, b0, b1, false);
    if (r.error) { out.why = r.error; return out; }
    r.items.forEach(function (it) { item(text, it, ctx, out.notRead).forEach(function (n) { out.items.push(n); }); });
    sec.replace(/\.(?:\s?\.)+/g, function (m, at) { out.notRead.push({ text: m, span: [b0 + at, b0 + at + m.length], why: "It says there is more." }); });
    if (!out.items.length) { out.why = "No ingredient names found in the list."; return out; }
    out.allergens.forEach(function (s) { s.items.forEach(function (x) { if (!x.id && !x.senses) x.parts = wordsOf(x.text, ctx); }); });
    out.ok = true; out.section = [b0, b1]; out.heading = !!h;
    return out;
  }

  // A claim the label itself turns down: "Vegan ❌", "❌ Dairy free", "Vegan: No". A line that starts with a mark has its marks
  // before the claims, any other line behind them; in a table the mark can stand on a line of its own. Only a diet and "free"
  // of a food count: "Plastic free ❌" says nothing about the food, and "Dairy ❌" or "❌ No dairy" says it is not in it.
  // Returns the text with what it read blanked, so that the rest is read as before.
  var MARK = "(?:(?:[❌❎✖✗✘✕🚫⛔✅✔✓☑]\\uFE0F?|(?<!\\d\\s*)×(?!\\s*\\d))\\)?)", CROSS = /^[❌❎✖✗✘✕🚫⛔×]/u;
  var CLAIM = /(?<!\p{L})(?:(vegan|vegetarian|jain|halal|kosher|plant[ -]based)s?(?!\p{L})|(\p{L}+(?: \p{L}+)?)[ -]free(?!\p{L}|\s+(?:from|of)\b)|free\s+(?:from|of)\s+(\p{L}+(?: \p{L}+)?))/giu;
  function turnedDown(text, from, to, ctx, out) {
    var pad = function (x) { return x.replace(/[^]/g, " "); }, food = function (x) { return [x, x.split(" ").pop(), x.split(" ")[0]].filter(function (w) { return ctx.senses(w).length || ctx.lens(w + " free"); })[0]; };
    var t = text.slice(from, to).replace(/\s*[:?|\u2013\u2014-]\s*(?:no|x)(?=\s*(?:[,;|.\n]|$))/gi, function (x) { return pad(x.slice(1)) + "✗"; });
    var alone = new RegExp("(?:^|\\n)[ \\t|]*" + MARK + "[ \\t|]*(?=\\n|$)", "u").exec(t);
    if (alone) t = t.replace(/\p{L}[^\n]*\s*$/u.test(t.slice(0, alone.index)) ? new RegExp("\\s*\\n(?=[ \\t|]*" + MARK + "[ \\t|]*(?:\\n|$))", "gu") : new RegExp("(?<=" + MARK + "[ \\t|]*)\\n\\s*", "gu"), pad);
    var at = from;
    t.split("\n").forEach(function (line) {
      var bits = line.split(new RegExp("(" + MARK + ")", "u")), behind = LETTERS.test(bits[0]), pos = at;
      bits.forEach(function (x, k) {
        var claim = behind ? bits[k - 1] : bits[k + 1], a = pos, b = pos += x.length;
        if (!(k % 2) || !CROSS.test(x) || UNFIT.test(claim)) return;
        if (behind) a -= (claim = claim.replace(/^[^]*[.;|]\s+(?=\S)/, "")).length; else b += claim.length;
        var names = Array.from(claim.matchAll(CLAIM), function (m) { var f = m[1] ? null : food(m[2] || m[3]); return m[1] ? m[1].toLowerCase().replace("jain", "Jain") : f && f.toLowerCase() + " free"; }).filter(Boolean);
        if (!names.length) return;
        out.notRead.push({ text: clean(text.slice(a, b)), span: [a, b], why: "The label turns the claim down.", says: "The label says it is not " + names.join(" or ") });
        text = text.slice(0, a) + text.slice(a, b).replace(/[^\n]/g, " ") + text.slice(b);
      });
      at += line.length + 1;
    });
    return text;
  }
  // What the label says outside the list. An allergen statement or a facility line becomes items. Any other sentence that
  // names a food, speaks of allergens or is not plainly about storage, nutrition or the maker is kept as not read, so the
  // answer is check first. The rest is kept as skipped, so the page can say what it left out.
  function statements(text, head, b1, ctx, out) {
    var SPLIT = /\s*[,;()[\]{}•·●/&]\s*|\s+(?:and|or)\s+/i, rest = "", done = 0, cut = [b1], m, rx = new RegExp(ALLERGEN.source, "gi");
    text = turnedDown(turnedDown(text, 0, head, ctx, out), b1, text.length, ctx, out);
    var say = function (from, lead, to, kind, split) {
      var pad = function (x) { return x.replace(/[^\n]/g, " "); };
      var full = text.slice(from + lead, to).replace(/[.\s]+$/, ""), left = absent(full, ctx, true), gone = full.replace(/[^]/g, function (x, at) { return left.charAt(at) !== x ? x : /\s/.test(x) ? x : "|"; }).split("|").map(clean).filter(Boolean).join(", "), turned = UNFIT.test(full);
      var list = left.replace(/\b(?:but|however)\b(?:\s+(?:it\s+)?(?:also\s+)?contains?\b)?/gi, function (x) { return "," + pad(x.slice(1)); }), pos = 0, items = [], dropped = [];
      list.split(split).forEach(function (x) {
        // a line break inside a name is only wrapping when the ontology knows the whole name
        (/\n/.test(x) && !ctx.senses(clean(x)).length ? x.split("\n") : [x]).forEach(function (y) {
          var t = nameText(y);
          if (!/\p{L}/u.test(t) || FILLER.test(t) || (/^(?:none|nil|n\/?a|n|no|not\s+(?:applicable|known|present)|does\s+not\s+contain|contains\s+no|free\s+from)\b/i.test(t) && !foods(t) && (!/\s/.test(t) || dropped.push(t)))) return;
          var at = list.indexOf(y, pos), sx = ctx.senses(t); pos = at + y.length;
          items.push(Object.assign({ text: t, span: [from + lead + at, from + lead + at + y.length], id: ctx.concept(t) }, sx.length > 1 ? { senses: sx } : {}));
        });
      });
      gone = [gone].concat(dropped).filter(Boolean).join(", ");
      // "Contains: soy, no longer milk free", "non vegan": it takes a claim back, and no item says so
      if (turned) out.notRead.push({ text: clean(full), span: [from, to], why: "It can be read in two ways." });
      else if (items.length && LETTERS.test(gone)) out.skipped.push({ text: gone, span: [from, to], why: "It says this is not in the food." });
      if (items.length) out.allergens.push({ kind: kind, text: clean(text.slice(from, to)), span: [from, to], items: items });
      else if (LETTERS.test(text.slice(from + lead, to))) out.skipped.push({ text: clean(text.slice(from, to)), span: [from, to], why: "It names nothing that is in the food." });
    };
    var foods = function (t) { return foodsIn(t, ctx); };
    while ((m = rx.exec(text))) {
      var from = m.index + m[0].length, to = text.length, u = UNFIT.exec(text.slice(from));
      if (u && !text.slice(from, from + u.index).trim()) continue; // "Allergy advice: not suitable for ..." is a sentence, not a list
      [/\.(?!\d|(?<=(?<![\p{L}\d])\d+\.)\s?\d+\s*%)/u, /\b(?:not|un)\s*(?:suitable|recommended|fit)\s+for\b/i, STOP, FREE, /\b(?:keep|refrigerat\w*|suitable\s+for|www\.)/i, HEADING].forEach(function (r) { var e = r.exec(text.slice(from, to)); if (e && from + e.index < to) to = from + e.index + (/^\\\./.test(r.source) ? 1 : 0); });
      // "Allergens: no gluten, milk": is the milk in it or not?
      if (!/contain/i.test(m[0]) && /^\s*no\b[^\n]*,/i.test(text.slice(from, to))) out.notRead.push({ text: clean(text.slice(m.index, to)), span: [m.index, to], why: "It can be read in two ways." });
      else say(m.index, m[0].length, to, /\b(?:may|might|could|can)\s/i.test(m[0]) ? "may contain" : "contains", SPLIT);
      rest += text.slice(done, m.index) + text.slice(m.index, to).replace(/[^\n]/g, " ");
      rx.lastIndex = done = to; cut.push(to);
    }
    rest += text.slice(done);
    // the list itself is read elsewhere: blanked, with a period so that no sentence runs across it
    rest = rest.slice(0, head) + "." + rest.slice(head + 1, b1).replace(/[^\n]/g, " ") + rest.slice(Math.max(b1, head + 1));
    rest = rest.replace(/\b(mf[gd]|mktd|pkd|lic|nos?|rs|m\.r\.p|ltd|pvt|co|inc|wt|qty|regd|incl|approx|exp|st)\.(?=\s)/gi, "$1 "); // "Lic. No. 5" is one sentence
    // sentences: to a period or a line break, unless the next line goes on in lower case
    var line = /(?:[^.\n]|\.(?=\S)|\n(?=[ \t]*[a-z(]))+/g, tail = false;
    while ((m = line.exec(rest))) {
      var raw = m[0].trim(), i = m.index + m[0].indexOf(raw), end = i + raw.length;
      // what it says is absent is blanked; what is left decides
      var t = absent(raw, ctx).replace(ADDRESS, " "), mark = MARKER.exec(t), unfit = UNFIT.test(raw);
      if (!LETTERS.test(raw)) continue;
      if (cut.indexOf(i) >= 0 && TWO_WAYS.test(raw)) { out.notRead.push({ text: clean(raw), span: [i, end], why: "It can be read in two ways." }); continue; }
      if (!unfit && mark && (FACILITY.test(t) || /^trace/i.test(mark[0])) && !/\b(?:not|never)\b/i.test(t)) {
        say(i, mark.index + mark[0].length, end, "may contain", new RegExp(SPLIT.source + "|" + MARKER.source + "|\\b(?:is|are)\\s+(?:also\\s+)?(?:used|handled|processed|present|stored|packed|made|produced)\\b", "i"));
        if (!foods(t.slice(0, mark.index))) continue;
      } else if (i < b1 && !unfit && !SAYS.test(t)) continue; // before the list: the name on the front of the pack
      var again = HEADING.test(t);
      tail = tail || REST.test(t);
      var plain = t.replace(LABELWORD, " "), row = tail || /\d|\b(?:low|high|rich|source|zero)\b/i.test(raw), facts = row ? plain.replace(NUTRIENT, " ") : plain;
      var why = again ? "A second list. Ask about it on its own." : unfit || SAYS.test(t) || UNREADABLE.test(t) || ANIMAL.test(t) ? "It stands outside the ingredient list." : COOK.test(t) ? "" : foods(facts) ? "It stands outside the ingredient list." : tail || !LETTERS.test(facts) || ASIDE.test(t) || (facts !== plain && ROW.test(facts)) ? "" : "It stands after the ingredient list.";
      (why ? out.notRead : out.skipped).push({ text: clean(raw), span: [i, end], why: why || "It reads like storage, nutrition, dates or the maker." });
    }
  }

  // One raw item (start, end, bracket groups) -> one or more nodes ("A and B" may split)
  function item(s, it, ctx, notRead) {
    var a = it.start, b = it.end;
    while (a < b && /[\s.,;:*\-&•·]/.test(s.charAt(a))) a++;
    while (b > a && /[\s.,;:*•·]/.test(s.charAt(b - 1))) b--;
    for (var k = 0; k < 2; k++) { var lm = LEAD.exec(s.slice(a, b)); if (lm && lm[0].length) a += lm[0].length; }
    var groups = it.groups.filter(function (g) { return g.start >= a && g.end <= b; });
    if (a >= b) return [];
    // "and" or "&" outside brackets: split only after a bracket group, or when the ontology knows both parts
    var outside = function (p) { return !groups.some(function (g) { return p >= g.start && p < g.end; }); };
    var cuts = [], m, andRx = /\s+(?:and|&)\s+|\s*&\s*/gi, seg = s.slice(a, b), whole = ctx.concept(nameText(seg));
    while ((m = andRx.exec(seg))) {
      var p = a + m.index, q = p + m[0].length;
      if (!outside(p) || p === a) continue;
      var left = s.slice(cuts.length ? cuts[cuts.length - 1][1] : a, p), rest = s.slice(q, b);
      var nextAnd = /\s+(?:and|&)\s+|\s*&\s*/i.exec(rest), right = nextAnd ? rest.slice(0, nextAnd.index) : rest;
      var afterGroup = /[)\]}]\s*$/.test(left);
      var known = ctx.concept(bare(left)) && ctx.concept(bare(right));
      if (!whole && !/-\s*$/.test(left) && (afterGroup || known)) cuts.push([p, q]);
    }
    if (cuts.length) {
      var parts = [], from = a;
      cuts.forEach(function (c) { parts.push({ start: from, end: c[0], groups: groups }); from = c[1]; });
      parts.push({ start: from, end: b, groups: groups });
      return parts.reduce(function (acc, x) { return acc.concat(item(s, x, ctx, notRead)); }, []);
    }
    var node = node1(s, a, b, groups, ctx, notRead);
    if (node && /\s(?:and|&)\s|&/i.test(node.text) && !whole) node.keptAnd = true;
    return node ? [node] : [];
  }
  function bare(t) { return nameText(t.replace(/[(\[{][^)\]}]*[)\]}]/g, " ")).replace(/\s+\d+(?:[.,]\d+)?\s*%$/, ""); }

  function node1(s, a, b, groups, ctx, notRead) {
    // trailing bracket groups describe the item; a group followed by more words is part of the name
    var trail = [], end = b;
    for (var gi = groups.length - 1; gi >= 0; gi--) {
      var g = groups[gi];
      if (/^\s*$/.test(s.slice(g.end, end))) { trail.unshift(g); end = g.start; } else break;
    }
    var nameEnd = end;
    while (nameEnd > a && /\s/.test(s.charAt(nameEnd - 1))) nameEnd--;
    var name = nameText(s.slice(a, nameEnd));
    var n = { text: name, span: [a, nameEnd], children: [], codes: [] };
    // "Humectant: Glycerol"
    var colon = s.slice(a, nameEnd).indexOf(":");
    if (colon > 0 && roleOf(s.slice(a, a + colon))) {
      var child = node1(s, a + colon + 1 + (s.slice(a + colon + 1).match(/^\s*/)[0].length), b, groups, ctx, notRead);
      n = { text: nameText(s.slice(a, a + colon)), span: [a, a + colon], children: child ? [child] : [], codes: [], role: roleOf(s.slice(a, a + colon)), job: !!child };
      n.id = null; return n;
    }
    var asm = /\s+as\s+(?:an?\s+)?([a-z][a-z \-]+)$/i.exec(name);
    if (asm && roleOf(asm[1])) { n.role = roleOf(asm[1]); n.text = name.slice(0, asm.index); n.span = [a, a + s.slice(a, nameEnd).search(/\s+as\s+(?:an?\s+)?[a-z][a-z \-]+$/i)]; }
    var pm = /\s+(\d+(?:[.,]\d+)?)\s*%$/.exec(n.text);
    if (pm) { n.percent = parseFloat(pm[1].replace(",", ".")); n.text = n.text.slice(0, pm.index); n.span[1] = a + s.slice(a, nameEnd).lastIndexOf(pm[1]) - 1; }
    if (codeText(n.text)) n.codes.push(codeText(n.text));
    if (!/[A-Za-z]{2}/.test(n.text) && !n.codes.length) { notRead.push({ text: clean(s.slice(a, b)) || s.slice(a, b), span: [a, b], why: "Not an ingredient name." }); return null; }
    if (!n.role && roleOf(n.text)) n.role = roleOf(n.text);
    trail.forEach(function (g) {
      var inner = clean(s.slice(g.start + 1, g.end - 1)), pc = PERCENT.exec(inner);
      if (pc) { n.percent = parseFloat(pc[1].replace(",", ".")); return; }
      var raw = g.items.map(function (x) { return clean(s.slice(x.start, x.end)).replace(/^[,;\s]+|[,;.\s]+$/g, ""); }).filter(Boolean);
      if (raw.length && raw.every(codeText)) { raw.forEach(function (x) { n.codes.push(codeText(x)); }); return; }
      if (raw.length === 1 && roleOf(raw[0]) && !roleOf(n.text)) { n.role = roleOf(raw[0]); return; }
      g.items.forEach(function (x) { item(s, x, ctx, notRead).forEach(function (c) { n.children.push(c); }); });
    });
    if (n.children.length && n.percent > n.children.reduce(function (sum, c) { return sum + (c.percent === undefined ? 1 / 0 : c.percent); }, Math.min(1, n.children.length / 2)))
      notRead.push({ text: clean(s.slice(a, b)), span: [a, b], why: "Its parts add up to less than it." });
    // the name only says what its code or its bracket is for, or is the code itself; any other name counts beside them
    n.job = !!codeText(n.text) || (n.codes.length ? onlyFunction(n.text) : !!roleOf(n.text) && n.children.length > 0);
    n.id = null;
    if (n.codes.length) {
      n.codeIds = []; n.codeUnknown = [];
      n.codes.forEach(function (c) { var k = codeConcept(c, ctx); if (!k) n.codeUnknown.push(c); else if (n.codeIds.indexOf(k) < 0) n.codeIds.push(k); });
      if (n.job) n.id = n.codeIds[0] || null;
    }
    if (!n.id) n.id = ctx.concept(n.text) || null;
    if (!n.id && ctx.senses(n.text).length > 1) n.senses = ctx.senses(n.text);
    // a name the ontology does not know, with nothing else to go by: what its words name, as for a question (tsa#76)
    // "milk powder with traces of soy": what follows may be in it, so it is not counted as in it
    // "almond flour (blanched)": a bracket that names nothing known says nothing of what is in it
    var says = function (c) { return c.id || c.senses || c.codes.length || c.children.length || (c.parts || []).length; };
    if (!n.id && !n.senses && !n.job && !n.children.some(says)) n.parts = wordsOf(n.text, ctx);
    return n;
  }

  // what the words of an unknown name on a label name; what follows "traces of" is not counted
  function wordsOf(text, ctx) { return namedParts(text.replace(/\btraces?\s+(?:of|amounts?)\b[^]*$/i, ""), ctx).parts; }

  // every printed name, parents before their sub-items
  function labelNames(r) {
    var out = [];
    (function walk(ns) { ns.forEach(function (n) { out.push(n.text); walk(n.children); }); })(r.items || []);
    return out;
  }
  // The pages a label adds for the reasoner: one product that contains every item the verdict rests on. Every additive
  // code counts, and so does the food it stands beside ("Ham (E250)"). A name the ontology does not know is read by its
  // words (dishPages: never Yes); when they name nothing it becomes an empty page, so the closed world makes it "check first":
  // a parent with sub-items too (unless it is only a function name such as "Humectant"), and anything not read.
  // "May contain" items become mayContain facts.
  function labelPages(r, id, name) {
    var label = { id: id, name: name, kind: "product", alt: [], text: "", src: [], facts: [], stated: Object.create(null) }, pages = [label], n = 0;
    var unknown = function (text, senses) {
      var u = { id: id + "Unknown" + n++, name: text, kind: "page", alt: [], text: "", src: [], facts: [] };
      if (senses && senses.length > 1) u.oneOf = senses.slice();
      pages.push(u); return u.id;
    };
    // "almond flour": the parts its words name, and the rest, which nothing states
    var named = function (x) { if (!(x.parts || []).length) return; var d = dishPages(x, id + "Unknown" + n++, x.text); pages.push.apply(pages, d); return d[0].id; };
    var add = function (rel, to) { if (!label.facts.some(function (f) { return f[0] === rel && f[1] === to; })) label.facts.push([rel, to]); };
    // what the brackets behind an item name, each time the label names it; "(colour: E162)" names nothing to eat
    var stated = function (x) {
      (label.stated[x.id] = label.stated[x.id] || []).push(x.children.filter(function (c) { return !c.job && !c.codes.length; }).map(function (c) { return c.id || null; }));
    };
    (function walk(ns) {
      ns.forEach(function (x) {
        (x.codeIds || []).forEach(function (k) { add("contains", k); });
        (x.codeUnknown || []).forEach(function (c) { add("contains", unknown(codeText(x.text) ? x.text : x.text + " " + c)); });
        if (x.id) stated(x);
        if (!x.job) add("contains", x.id || named(x) || unknown(x.text, x.senses)); // "Modified starch (corn starch)": the bracket says which
        walk(x.children);
      });
    })(r.items || []);
    (r.notRead || []).forEach(function (x) {
      add("contains", unknown(x.text));
      pages[pages.length - 1].notRead = true;
      if (x.says) pages[pages.length - 1].says = x.says + ": “" + x.text + "”";
      pages[pages.length - 1].settle = x.says ? x.says + ": “" + x.text + "”. Ask the maker." : "I did not read “" + x.text + "” on the label. If it names nothing to eat, take it out and ask again.";
    });
    (r.allergens || []).forEach(function (s) { s.items.forEach(function (x) { add(s.kind === "contains" ? "contains" : "mayContain", x.id || named(x) || unknown(x.text, x.senses)); }); });
    return pages;
  }

  // A dish name states some of its parts: "chicken curry" names chicken. The name is read word by word, the longest
  // known name first. A word such as "veg", "mock", "eggless" or "flavour" changes what the other words mean, so a
  // name with one of them is not read at all. Returns { parts: [{ text, ids }], blocked: word or undefined }.
  // "almond milk": when the name ends in milk, butter, cream, cheese or yogurt directly after a nut, seed, pulse, cereal
  // or millet, it can be made from that plant, so it is not read as dairy; the part keeps those words as notDairy. Anywhere
  // else it is dairy: "almond milk chocolate", "corn cheese sandwich", "strawberry milk", "pepper cheese", "malt milk".
  var DAIRY_END = /^(?:(?:milk|butter|cream|cheese|yogh?urt|curd)s? ?)+(?:(?:powder|solids|drink|beverage|base|extract|concentrate|calcium|fortified|unsweetened|sweetened|original|organic|plain|barista|edition) ?)*$/, MILKED = ["NutOrSeed", "Pulse", "Cereal", "PseudoCereal", "Millet"],
    DAIRY = /^(?:milk|butter|cream|cheese|yogh?urt|curd)s?$/, FLAVOURS = ["Pepper", "Malt", "Cereal"], SHORT = { oat: "oats", hemp: "hemp seeds", flax: "flax seeds", pea: "green peas" };
  var NOT_PART = /\b(?:mock|veg|vegans?|vegetarians?|eggless|less|(?<!fat )free(?! range)|without|no|non|imitation|faux|fake|artificial|essence|aroma|plant based|plant(?= (?:milk|butter|cream|cheese|yogh?urt|curd))|flavou?r(?:ed|ings?|s)?|(?<!greek )style|substitutes?|replacers?|replacements?|meatless|alternatives?|analog(?:ue)?s?|(?:un)?suitable|allerg(?:y|ies|ic|ens?)|like|type)\b/i;
  function namedParts(text, ctx) {
    var k = key(String(text).replace(/\s[-\u2013\u2014]\s/g, ", ")), b = NOT_PART.exec(k);
    if (b) return { parts: [], blocked: b[0] };
    // "coconut – milk" is one known name or two foods, and the dash does not say which
    var dash = /\s[\u2013\u2014]\s/.exec(text);
    if (dash && ctx.senses(String(text).replace(/\s[\u2013\u2014]\s/g, " ")).length) return { parts: [], blocked: dash[0] };
    // plants, eggs and a cracker whose own name starts with an animal word (some only when nothing follows: "butter fruit cake" holds butter); a name never runs across a bracket or a comma
    var w = k.split(/[()\[\],]+/).map(function (x) { return x.replace(/\s+/g, " ").trim().replace(/\bbutter (?=beans?\b|peas?\b|lettuce\b)|\bmilk (?=thistles?\b|vetch\b)|\bcrab (?=apples?\b)|\begg (?=plants?\b)|\bhoney (?=dew\b|locust\b)|\bcream (?=crackers?\b|soda\b|of (?:coconut|tartar|wheat|rice|barley)\b)|\bmilk (?=of magnesia\b)|\blamb['’]?s (?=lettuce\b)|\bhoney (?=mushrooms?\b)|\bhorse (?:chestnuts?\b ?|(?=gram\b))|\bbutter nut (?=squash\b)|\bfish (?=mint\b)|\boyster (?=plant\b)|\bchicken (?=of the woods\b)|\b(?:butter|egg|milk) (?=fruits?(?: (?:pulp|powder|puree))*$)|\bmilk (?=mushrooms?$)|\bhoney (?=melons?$)|\b(?:chicken|hen|quail|turkey) (?=eggs?(?: (?:whites?|yolks?|powder|albumen|solids))*$)/g, "")
      // a butter pressed from a seed or cooked from a fruit, a curd set from soy, a ghee made of plant oil, the flesh of a fruit
      .replace(/\b(kokum|illipe|sal|mango|shorea|apple|pumpkin|plum) butter\b|\b(soya?) (?:paneer|dahi)\b|\b(tofu) cream cheese\b|\b(makki) (?:ka |ki )?atta\b|\b(vegetable|vanaspati) ghee\b|\b(coconut|jackfruit|soya?) meat$/g, "$1$2$3$4$5$6").replace(/\bhorse radish/g, "horseradish").replace(/\bhorse (?=mackerel\b)/g, "jack ").replace(/\bsunflower (?=butter\b)/g, "sunflower seeds "); }).join(" | ").trim().split(/\s+/), out = [];
    // the words from n on, when all they say is dairy and how it is sold; "|" is a dash, comma or bracket, so the milk in "oats - milk" is milk
    var dairyEnd = function (n) { var t = DAIRY.test(w[n] || "") && w.length - n < 12 ? w.slice(n).filter(function (x) { return x !== "|"; }).join(" ") : ""; return DAIRY_END.test(t) ? t : ""; };
    var plant = function (ids) { return ctx.isA(ids, MILKED) && FLAVOURS.indexOf(ids[0]) < 0; };
    for (var i = 0; i < w.length;) {
      var hit = null, last = out[out.length - 1];
      for (var j = Math.min(w.length, i + 4); j > i && !hit; j--) {
        var c = ctx.senses(w.slice(i, j).join(" "));
        if (c.length) hit = { text: w.slice(i, j).join(" "), ids: c, end: j };
      }
      // the ontology knows "oat", "hemp" and "pea" as oats, hemp seeds and green peas
      if (!hit && SHORT.hasOwnProperty(w[i]) && dairyEnd(i + 1)) hit = { text: w[i], ids: ctx.senses(SHORT[w[i]]), end: i + 1 };
      // "ragi atta" is flour of ragi: atta alone is wheat flour, after another grain it is that grain ground
      if (!hit || !hit.ids.length || (hit.text === "atta" && last && last.end === i && plant(last.ids))) { i++; continue; }
      var part = out.filter(function (x) { return x.ids.join() === hit.ids.join(); })[0], rest = dairyEnd(hit.end);
      if (!part) out.push(part = { text: hit.text, ids: hit.ids });
      part.end = hit.end;
      if (rest && plant(hit.ids)) { part.notDairy = rest; break; }
      i = hit.end;
    }
    out.forEach(function (x) { delete x.end; });
    return { parts: out };
  }
  // The pages a dish read from its name adds for the reasoner: a product that contains every part the name states,
  // and the rest of the recipe, which nothing states, so the answer is never Yes.
  function dishPages(th, id, name) {
    var dish = { id: id, name: name, kind: "product", dish: true, alt: [], text: "", src: [], facts: [] }, pages = [dish];
    th.parts.forEach(function (x, n) {
      if (x.ids.length === 1) { dish.facts.push(["contains", x.ids[0]]); return; }
      pages.push({ id: id + "Part" + n, name: x.text, kind: "page", alt: [], text: "", src: [], facts: [], oneOf: x.ids.slice() });
      dish.facts.push(["contains", id + "Part" + n]);
    });
    pages.push({ id: id + "Rest", name: "the rest of " + name.toLowerCase(), kind: "page", alt: [], text: "", src: [], facts: [],
      settle: "What else is in " + name.toLowerCase() + " is not stated. The recipe, or the maker, settles it." });
    dish.facts.push(["contains", id + "Rest"]);
    return pages;
  }

  // A thing in a question: one known concept, or a list read as a label ("potato, salt and sunflower oil"), or a dish
  // name that states its parts ("chicken curry")
  function resolveThing(text, st) {
    var ctx = makeContext(st), c = ctx.senses(text);
    if (c.length === 1) return { id: c[0] };
    if (c.length > 1) return { ambiguous: c, word: clean(text) };
    var r = readLabel(text, ctx);
    if (!r.ok || (r.items.length < 2 && !r.allergens.length && !r.items.some(function (x) { return x.children.length; }))) {
      var np = /[,;\n]/.test(text) ? { parts: [] } : namedParts(text, ctx);
      return np.parts.length ? { dish: clean(text), parts: np.parts } : { unknown: clean(text), blocked: np.blocked };
    }
    var items = [];
    (function walk(ns) { ns.forEach(function (x) { if (x.children.length) { if (x.id) items.push({ text: x.text, id: x.id }); walk(x.children); } else items.push({ text: x.text, id: x.id }); }); })(r.items);
    return { items: items, label: r };
  }

  function describeLens(s, ctx) {
    var join = function (xs) { return xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]; };
    var word = function (t) { var c = ctx.kinds(t); return c.length > 1 ? t + " (" + c.length + " meanings, say which)" : c.length ? t : t + " (new to the ontology)"; };
    var out = function (t) { return ctx.free(t).length ? covered(t, ctx) : word(t); };
    var B = s.baseName || s.base, who = s.mine ? "your own diet" : "a new lens, " + s.name, v = s.mine ? "" : "s";
    var also = s.allow.map(word).concat((s.within || []).map(function (x) { return word(x.allow) + " only in " + word(x.within); }));
    var a = also.length ? "also eat" + v + " " + join(also) : "", n = s.avoid.length ? "avoid" + v + " " + join(s.avoid.map(out)) + " in any form" : "";
    return "I read this as " + who + ": the " + B + " lens" + (a || n ? ", but " + (s.mine ? "you " : "it ") + [a, n].filter(Boolean).join(" and ") : ", as it is") + "." + left(s) + ((s.free || []).length || s.allergy ? NEVER : "");
  }
  // "nuts" -> "nuts (tree nut, almond, cashew, hazelnut and peanut)": what the rule covers besides the word itself
  function covered(t, ctx) {
    var xs = ctx.covers(t).map(function (id) { return key(ctx.name(id).replace(/\s*\(kind\)$/, "")); }).filter(function (x, i, all) { return all.indexOf(x) === i && x !== key(t) && plural(x) !== key(t); });
    return xs.length ? t + " (" + (xs.length < 2 ? "" : xs.slice(0, -1).join(", ") + " and ") + xs[xs.length - 1] + ")" : t;
  }
  function left(s) { return s.reason ? " I left out the reason, \u201c" + s.reason + "\u201d." : ""; }
  var NEVER = " For an allergy I never say Yes, only No or Check first.";

  function describe(s, ctx) {
    if (s && s.ok && s.kind === "lensdef") return describeLens(s, ctx);
    if (!s || !s.ok || s.kind !== "rule") return "";
    var join = function (xs) { return xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]; };
    var who = s.mine ? "your own diet" : s.lens ? "the " + s.lens + " lens" : "a new lens, " + s.lensName;
    var items = s.targets.map(function (t) {
      var c = s.effect === "allow" ? ctx.senses(t) : ctx.kinds(t);
      if (s.effect !== "allow" && ctx.free(t).length) return covered(t, ctx);
      return c.length > 1 ? t + " (" + c.length + " meanings, say which)" : c.length ? t : t + " (new to the ontology)";
    });
    var verb = s.effect === "avoid" ? "avoid " : s.effect === "caution" ? "check first for " : "allow ";
    return "I read this as " + who + ": " + verb + join(items) + (s.anyForm ? ", and anything made from " + (items.length > 1 ? "them" : "it") : "") +
      (s.except.length ? ", except " + join(s.except) : "") + "." + left(s) + (s.allergy ? NEVER : "");
  }

  return { clean: clean, key: key, splitList: splitList, parseStatement: parseStatement, parseQuestion: parseQuestion, describe: describe,
           makeContext: makeContext, apply: apply, unname: unname, rename: rename, pointsTo: pointsTo, builtIn: builtIn, drop: drop, merge: merge, redo: redo, mend: mend, resolveThing: resolveThing, idFor: idFor, namedParts: namedParts, dishPages: dishPages,
           readLabel: readLabel, lensPhrase: lensPhrase, lensFromPhrase: lensFromPhrase, labelNames: labelNames, labelPages: labelPages, roleOf: roleOf };
})();
if (typeof module !== "undefined") module.exports = OntoNL;
