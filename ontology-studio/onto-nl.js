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

  // A custom lens in a few words: a lens, then what is also eaten ("vegan with honey", "vegetarian who eats egg") or
  // not ("vegetarian without dairy", "... but no onion"). Returns { base, allow, avoid, text } or null when the first
  // words are not a lens or nothing follows them.
  var CONN = /\s+(with(?:out)?|plus|minus|(?:but|who|that|and)\s+(?:also\s+)?eats?|(?:but|who|that|and)\s+(?:does\s+not|doesn't|do\s+not|don't|never)\s+eats?|but\s+(?:not|no)|and\s+no)\s+/i;
  function lensPhrase(text, ctx) {
    var t = clean(text).replace(/,\s*(?=(?:but|and|who|that|with|plus|minus)\b)/gi, " ");
    var parts = t.split(new RegExp(CONN.source, "gi"));
    if (parts.length < 3) return null;
    // "eats candies with gelatin": a "with" right after what is eaten says where it is eaten, not a second allowance
    for (var j = 3; j + 1 < parts.length; j += 2) if (/^with$/i.test(parts[j]) && /eats?$/i.test(parts[j - 2])) { parts.splice(j - 1, 3, parts[j - 1] + " with " + parts[j + 1]); j -= 2; }
    var base = lensSubject(parts[0], ctx).id;
    if (!base) return null;
    var out = { base: base, baseName: lensSubject(parts[0], ctx).name, allow: [], avoid: [], within: [], text: key(t) };
    for (var i = 1; i + 1 < parts.length; i += 2) {
      var words = splitList(parts[i + 1].replace(/\s+or\s+/gi, ", ")).map(function (w) { return w.replace(/^(?:any|all)\s+/i, ""); });
      if (!words.length) return null;
      var no = /out$|minus|not|n't|never|no$/i.test(parts[i]);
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
  // in any form is allowed, not only the one ingredient called Egg.
  function kindOf(id, byId) {
    var p = byId[id], k = null;
    if (!p) return id;
    p.facts.forEach(function (f) {
      var c = byId[f[1]];
      if (f[0] === "typeOf" && c && /\(kind\)\s*$/i.test(c.name) && key(c.name.replace(/\s*\(kind\)\s*$/i, "")) === key(p.name)) k = c.id;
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
    var allow = ph.allow.map(find), avoid = ph.avoid.map(find);
    var within = (ph.within || []).map(function (x) { var c = ctx.senses(x.within); if (c.length !== 1) problems.push({ word: clean(x.within), ids: c }); return { allow: find(x.allow), within: c[0], by: "your question", said: ph.text }; });
    if (problems.length) return { problems: problems };
    var name = ph.text.charAt(0).toUpperCase() + ph.text.slice(1);
    return { lens: { id: "ZzLens", name: name, short: name, person: (/^[aeiou]/.test(ph.text) ? "an " : "a ") + ph.text, about: "", sources: [],
      rulings: null, why: {}, published: false, base: ph.base, allows: allow, aka: [], exceptions: within,
      rules: avoid.map(function (a) { return { effect: "avoid", target: a, except: [], anyForm: true, why: "", sources: [], written: true }; }) } };
  }

  // One statement -> { ok, kind, ... , reads } or { ok: false, hint }
  function parseStatement(line, ctx) {
    var text = clean(line);
    if (!text || /^#|^\/\//.test(text)) return { ok: false, empty: true };
    // your own diet as a lens and changes ("I am vegan but I eat honey"), or a named one ("Beegan is vegan with honey")
    var iam = /^i\s*(?:am|'m)\s+(?:an?\s+)?(.+)$/i.exec(text);
    if (iam && !/^allergic\b/i.test(iam[1])) {
      var said = iam[1].replace(/\b(but|and)\s+i\s+(?:also\s+)?eat\b/gi, "$1 eats").replace(/\b(but|and)\s+i\s+(?:do\s+not|don't|never)\s+eat\b/gi, "$1 does not eat");
      var mp = lensPhrase(said, ctx), only = lensSubject(said, ctx).id;
      if (mp || only) return { ok: true, kind: "lensdef", mine: true, name: "My diet", base: mp ? mp.base : only, baseName: mp ? mp.baseName : lensSubject(said, ctx).name, allow: mp ? mp.allow : [], avoid: mp ? mp.avoid : [], within: mp ? mp.within : [], said: text };
    }
    var named = /^(.+?)\s+(?:is|means)\s+(?:an?\s+)?(.+)$/i.exec(text), np = named && !ctx.senses(named[1]).length && lensPhrase(named[2], ctx);
    if (np) return { ok: true, kind: "lensdef", name: clean(named[1]).replace(/^(?:a|an|the)\s+/i, ""), base: np.base, baseName: np.baseName, allow: np.allow, avoid: np.avoid, within: np.within, said: text };
    if (/\b(?:is|are)\s+not\b|\bisn't\b|\baren't\b/i.test(text)) return { ok: false, hint: "Negative facts are not stored. Write what something is, contains or grows from." };
    var m = SPLIT.exec(text);
    if (!m) return { ok: false, hint: "Start with what you describe, then a verb such as is a type of, contains, grows underground, or does not eat." };
    var subject = text.slice(0, m.index), rest = text.slice(m.index + 1);
    var dietSubject = /\bdiet$/i.test(clean(subject));
    var me = /^(?:i|me)$/i.test(clean(subject));
    var allergic = /^i\s+(?:am|'m)\s+allergic\s+to\s+(.+)$/i.exec(text);
    if (allergic) return { ok: true, kind: "rule", effect: "avoid", lens: ctx.lens("my diet"), lensName: "My diet", mine: true, targets: splitList(allergic[1].replace(/\s+or\s+/gi, ", ")), except: [], anyForm: true };
    for (var i = 0; i < LENS_VERBS.length; i++) {
      var lv = LENS_VERBS[i];
      if (!lv[0].test(rest)) continue;
      var L = lensSubject(subject, ctx);
      var isLens = !me && (!!L.id || dietSubject || lv[1] !== "allow");
      if (me && lv[1] !== "allow") L = { id: ctx.lens("my diet"), name: "My diet" };
      else if (me) break;
      if (!isLens && !me) break;   // "Butterfly eats nectar" is not a diet rule
      var body = rest.replace(lv[0], "");
      var anyForm = /\s+in\s+any\s+form$/i.test(body);
      body = body.replace(/\s+in\s+any\s+form$/i, "");
      var exc = [];
      var em = /\s+(?:except|but\s+not|other\s+than)\s+(.+)$/i.exec(body);
      if (em) { exc = splitList(em[1]); body = body.slice(0, em.index); }
      var targets = splitList(body.replace(/\s+or\s+/gi, ", "));
      if (!targets.length) return { ok: false, hint: "Say what the lens does not eat, for example: Jain does not eat root vegetables." };
      // your own lens avoids a thing in any form: "I do not eat onion" also means onion powder (read back before use)
      if (me) return { ok: true, kind: "rule", effect: lv[1], lens: L.id, lensName: "My diet", mine: true, targets: targets, except: exc, anyForm: true };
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

  // Questions -> { kind: "diet" | "isa" | "contains" | "avoids" | "notfor" | "what", ... } or { kind: "unknown" }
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
    if ((m = /^(?:what|which\s+\w+)\s+(?:does|do|can't|cannot|can\s+not)\s+(.+?)\s+(?:not\s+eat|avoid|deny|eat)$/i.exec(t)) && lensOf(m[1]))
      return { kind: "avoids", lens: lensOf(m[1]) };
    if ((m = /^(?:what|which)\s+(?:products?\s+|foods?\s+|things?\s+)?(?:contains?|has|have|include|includes|uses?)\s+(.+)$/i.exec(t)))
      return { kind: "contains", thing: thing(m[1]) };
    // diet questions; key() drops a leading a, an or the from the lens words
    if ((m = /^as\s+(.+?),?\s+(?:can|may|should)\s+i\s+(?:eat|have|drink|take|consume|use):?\s+(.+)$/i.exec(t)) && (ls = lensesOf(m[1])))
      return diet(ls, m[2]);
    if ((m = /^(?:why\s+)?(?:can|may|could|should|would)\s+(.+?)\s+(?:eat|have|drink|take|consume|use):?\s+(.+)$/i.exec(t)) && (ls = lensesOf(m[1])))
      return diet(ls, m[2]);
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
    var pById = {};
    st.pages.forEach(function (p) { pById[p.id] = p; });
    var isA = function (id, classes, seen) {
      if (classes.indexOf(id) >= 0) return true;
      if (seen[id] || !pById[id]) return false;
      seen[id] = 1;
      return pById[id].facts.some(function (f) { return f[0] === "typeOf" && isA(f[1], classes, seen); });
    };
    return {
      isA: function (ids, classes) { return ids.length > 0 && ids.every(function (x) { return isA(x, classes, {}); }); },
      // in a lens phrase: the senses folded into their kinds, so "eggs" (Egg or Egg (kind)) is one meaning, Egg (kind)
      kinds: function (n) { var out = []; cands(n).forEach(function (id) { var k = kindOf(id, pById); if (out.indexOf(k) < 0) out.push(k); }); return out; },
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

  // Apply one understood statement to st (pages and lenses). Returns {changes: [...], created: [...]} in plain words.
  // source: who wrote it, {kind, by, date}; it is stored once in st.sources and each new fact points to it.
  function apply(s, st, source) {
    var ctx = makeContext(st), taken = {}, out = { changes: [], created: [], ambiguous: [], shared: [], about: [] };
    if (s.kind === "rule" || s.kind === "lensdef") out.refused = cannotCheck((s.effect === "allow" ? [] : s.targets || []).concat(s.avoid || []), ctx, true) ||
      cannotCheck([].concat(s.effect === "allow" ? s.targets : [], s.except || [], s.allow || [], (s.within || []).map(function (x) { return x.allow; }), (s.within || []).map(function (x) { return x.within; })), ctx);
    // Allowing only the part that was understood would allow more than was written: "allows dairy except butter", "allows honey, on Sundays".
    // A sentence about yourself has its own rule for words it does not know.
    if (!out.refused && !s.mine) {
      var may = s.kind === "rule" && s.effect === "allow" ? s.targets : s.kind === "lensdef" ? s.allow || [] : [], odd = may.length > 1 && may.filter(function (w) { return ASIDE_RULE.test(clean(w)) && !ctx.kinds(clean(w)).length; })[0];
      if (s.kind === "rule" && s.effect === "allow" && (s.except || []).length) out.refused = "I cannot save an exception to what a lens allows yet: “" + clean(may.join(", ")) + " except " + s.except.join(", ") + "”. Allow each thing by its name";
      else if (odd) out.refused = "I cannot check “" + clean(odd) + "” yet, and allowing only the rest could allow more than you mean. Write one thing in each sentence";
    }
    if (out.refused) return out;
    var sid = null;
    if (source) {
      if (typeof source === "string") source = { kind: "written", by: source };
      st.sources = st.sources || {};
      sid = "studio" + String(source.date || "").replace(/\D/g, "") + String(source.by || "").replace(/[^A-Za-z]/g, "").slice(0, 12);
      if (!st.sources[sid]) st.sources[sid] = source;
    }
    st.pages.forEach(function (p) { taken[p.id] = 1; });
    st.lenses.forEach(function (L) { taken[L.id] = 1; });
    var byId = {}; st.pages.forEach(function (p) { byId[p.id] = p; });
    // a word with two meanings is never resolved by guessing: the whole statement waits until it names one
    var lensWords = (s.allow || []).concat(s.avoid || [], (s.within || []).map(function (x) { return x.allow; }));
    [s.subject, s.genus, s.value].concat(s.kind === "alias" ? [] : s.targets || [], s.except || [], lensWords, (s.within || []).map(function (x) { return x.within; })).forEach(function (n) {
      var c = !n ? [] : lensWords.indexOf(n) >= 0 ? ctx.kinds(n) : ctx.senses(n);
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
      st.pages.push(p); byId[id] = p; ctx = makeContext(st); out.created.push(nm);
      return id;
    }
    function fact(subj, rel, to) {
      if (!subj || !to) return;
      var p = byId[subj];
      if (p.facts.some(function (f) { return f[0] === rel && f[1] === to; })) return;
      p.facts.push(sid ? [rel, to, sid] : [rel, to]);
      out.changes.push([subj, rel, to]);
    }
    if (s.kind === "fact") { var fid = page(s.subject); if (fid) s.targets.forEach(function (t) { fact(fid, s.rel, page(t)); }); }
    else if (s.kind === "alias") {
      var aid = page(s.subject);
      if (aid) s.targets.forEach(function (t) {
        if ((byId[aid].alt || []).indexOf(t) >= 0) return;
        var others = ctx.senses(t).filter(function (x) { return x !== aid; });
        if (others.length) out.shared.push({ word: clean(t), ids: others.concat([aid]) });
        byId[aid].alt.push(t); out.changes.push([aid, "alias", t]);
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
      if (!B || (D && (D.published || D.id === B.id))) { out.refused = !B ? "no such lens" : D.published ? D.name + " is a published lens; give yours another name" : "a lens cannot be based on itself"; return out; }
      var kindPage = function (w) { var c = ctx.kinds(w); return c.length === 1 ? c[0] : page(w); };
      var al = s.allow.map(kindPage), av = s.avoid.map(kindPage);
      var wi = (s.within || []).map(function (x) { return { allow: kindPage(x.allow), within: page(x.within) }; });
      if (al.concat(av).some(function (x) { return !x; }) || wi.some(function (x) { return !x.allow || !x.within; })) return out;
      if (!D) {
        var did2 = s.mine && !taken.Mine ? "Mine" : idFor(s.name, taken); taken[did2] = 1;
        D = { id: did2, name: s.name, short: s.name, person: (/^[aeiou]/i.test(s.name) ? "an " : "a ") + s.name.toLowerCase(), about: "", sources: [], rulings: null, why: {}, rules: [], aka: [key(s.name)], published: false };
        if (s.mine) Object.assign(D, { person: "you", about: "Your own diet, written in the studio.", aka: ["my diet", "my lens", "me"] });
        st.lenses.push(D); out.created.push(s.name + " (lens)");
      }
      D.base = B.id; out.changes.push([D.id, "base", B.id]);
      D.allows = al; out.about = al.concat(av).map(function (a) { return [a, true]; });
      D.allows.forEach(function (a) { out.changes.push([D.id, "allows", a]); });
      // each exception keeps who wrote it, when, and the sentence; the verdicts that use it say so
      var who = { by: (source && source.by) || "", at: (source && (source.at || source.date)) || "", said: s.said || "" };
      D.exceptions = al.map(function (a) { return Object.assign({ allow: a }, who); }).concat(wi.map(function (x) { return Object.assign({ allow: x.allow, within: x.within }, who); }));
      wi.forEach(function (x) { out.changes.push([D.id, "allows", x.allow + " in " + x.within]); });
      av.forEach(function (a) {
        if (D.rules.some(function (r) { return !r.fromBase && r.effect === "avoid" && r.target === a; })) return;
        D.rules.push(Object.assign({ effect: "avoid", target: a, except: [], anyForm: true, why: "", sources: [], written: true }, sid ? { prov: sid } : {}));
        out.changes.push([D.id, "avoid", a]);
      });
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
      s.targets.forEach(function (t) {
        var tid = page(t);
        if (!tid) return;
        if (s.effect !== "allow") tid = kindOf(tid, byId); // "pork" is Pork (kind), so bacon is covered too
        out.about.push([tid, !!s.anyForm]);
        if (s.effect === "allow") { L.allows = L.allows || []; if (L.allows.indexOf(tid) < 0) L.allows.push(tid); out.changes.push([L.id, "allows", tid]); return; }
        if (L.rules.some(function (r) { return r.effect === s.effect && r.target === tid && !r.with && !!r.anyForm === !!s.anyForm && (r.except || []).join() === exc.join(); })) return;
        L.rules.push(Object.assign({ effect: s.effect, target: tid, except: exc, anyForm: s.anyForm, why: "", sources: [], written: true }, sid ? { prov: sid } : {}));
        out.changes.push([L.id, s.effect, tid]);
      });
    }
    return out;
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

  // What the label says outside the list. An allergen statement or a facility line becomes items. Any other sentence that
  // names a food, speaks of allergens or is not plainly about storage, nutrition or the maker is kept as not read, so the
  // answer is check first. The rest is kept as skipped, so the page can say what it left out.
  function statements(text, head, b1, ctx, out) {
    var SPLIT = /\s*[,;()[\]{}•·●/&]\s*|\s+(?:and|or)\s+/i, rest = "", done = 0, cut = [b1], m, rx = new RegExp(ALLERGEN.source, "gi");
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
      pages[pages.length - 1].settle = "I did not read “" + x.text + "” on the label. If it names nothing to eat, take it out and ask again.";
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
    var B = s.baseName || s.base, who = s.mine ? "your own diet" : "a new lens, " + s.name, v = s.mine ? "" : "s";
    var also = s.allow.map(word).concat((s.within || []).map(function (x) { return word(x.allow) + " only in " + word(x.within); }));
    var a = also.length ? "also eat" + v + " " + join(also) : "", n = s.avoid.length ? "avoid" + v + " " + join(s.avoid.map(word)) + " in any form" : "";
    return "I read this as " + who + ": the " + B + " lens" + (a || n ? ", but " + (s.mine ? "you " : "it ") + [a, n].filter(Boolean).join(" and ") : ", as it is") + ".";
  }

  function describe(s, ctx) {
    if (s && s.ok && s.kind === "lensdef") return describeLens(s, ctx);
    if (!s || !s.ok || s.kind !== "rule") return "";
    var join = function (xs) { return xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]; };
    var who = s.mine ? "your own diet" : s.lens ? "the " + s.lens + " lens" : "a new lens, " + s.lensName;
    var items = s.targets.map(function (t) {
      var c = ctx.senses(t);
      return c.length > 1 ? t + " (" + c.length + " meanings, say which)" : c.length ? t : t + " (new to the ontology)";
    });
    var verb = s.effect === "avoid" ? "avoid " : s.effect === "caution" ? "check first for " : "allow ";
    return "I read this as " + who + ": " + verb + join(items) + (s.anyForm ? ", and anything made from " + (items.length > 1 ? "them" : "it") : "") +
      (s.except.length ? ", except " + join(s.except) : "") + ".";
  }

  return { clean: clean, key: key, splitList: splitList, parseStatement: parseStatement, parseQuestion: parseQuestion, describe: describe,
           makeContext: makeContext, apply: apply, resolveThing: resolveThing, idFor: idFor, namedParts: namedParts, dishPages: dishPages,
           readLabel: readLabel, lensPhrase: lensPhrase, lensFromPhrase: lensFromPhrase, labelNames: labelNames, labelPages: labelPages, roleOf: roleOf };
})();
if (typeof module !== "undefined") module.exports = OntoNL;
