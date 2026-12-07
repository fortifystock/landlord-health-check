/*
 * Deterministic scoring engine for the Landlord Portfolio Health Check.
 * Pure functions, no DOM - shared by the browser (app.js) and the Netlify
 * function, so the backend recalculates every score itself.
 *
 * Scoring method
 *  - Every scored question has 5 options scored 4..0.
 *  - Category score = points earned / points available x 100  (0-100).
 *  - Overall score  = mean of the five category scores, so each category
 *    contributes exactly 20 points. Minimum possible overall score is 0.
 */
(function (root) {
  function textFor(profile) {
    var one = profile && profile.size === "1";
    return {
      your_property: one ? "your property" : "your properties",
      portfolio: one ? "your property" : "your portfolio",
      each_property: one ? "your property" : "each property"
    };
  }

  function personalise(text, profile) {
    var t = textFor(profile);
    return String(text || "").replace(/\{(your_property|portfolio|each_property)\}/g, function (m, k, offset, whole) {
      var v = t[k];
      // Capitalise at the start of a sentence
      var before = whole.slice(0, offset).trim();
      if (before === "" || /[.!?:]$/.test(before)) v = v.charAt(0).toUpperCase() + v.slice(1);
      return v;
    });
  }

  function profileMatches(cond, profile) {
    return Object.keys(cond).every(function (k) {
      return cond[k].indexOf(profile[k]) !== -1;
    });
  }

  // ctx: { profile, categoryScores: {id: n}, answerScores: {qid: n}, questionsByCat: {cat: [qid]} }
  function evaluateRule(rule, ctx) {
    if (!rule) return true;
    if (rule.all) return rule.all.every(function (r) { return evaluateRule(r, ctx); });
    if (rule.any) return rule.any.some(function (r) { return evaluateRule(r, ctx); });
    if (rule.profile) return profileMatches(rule.profile, ctx.profile || {});
    if (rule.category) {
      var s = ctx.categoryScores ? ctx.categoryScores[rule.category] : undefined;
      return typeof s === "number" && s < rule.below;
    }
    if (rule.anyInCategory) {
      var ids = (ctx.questionsByCat && ctx.questionsByCat[rule.anyInCategory]) || [];
      return ids.some(function (id) {
        var v = ctx.answerScores && ctx.answerScores[id];
        return typeof v === "number" && v <= rule.atMost;
      });
    }
    if (rule.question) {
      var a = ctx.answerScores && ctx.answerScores[rule.question];
      return typeof a === "number" && a <= rule.atMost;
    }
    return false;
  }

  // Returns the wording/options that apply to this profile.
  function resolveQuestion(config, q, profile) {
    var chosen = null;
    (q.variants || []).some(function (v) {
      if (evaluateRule(v.when, { profile: profile || {} })) { chosen = v; return true; }
      return false;
    });
    var src = chosen || q;
    return {
      id: q.id,
      category: q.category,
      type: q.type,
      variant: chosen ? chosen.id : "default",
      text: personalise(src.text, profile),
      options: src.options.map(function (o) { return { label: personalise(o.label, profile), score: o.score }; }),
      action: personalise(q.action, profile)
    };
  }

  function bandFor(list, score) {
    for (var i = 0; i < list.length; i++) if (score >= list[i].min) return list[i];
    return list[list.length - 1];
  }

  /*
   * answers: { [questionId]: { variant: "default", score: 0-4 } }
   * Answers whose variant no longer matches the profile are treated as unanswered.
   */
  function computeResults(config, profile, answers) {
    profile = profile || {};
    answers = answers || {};
    var max = config.scale.maxPerQuestion;
    var resolved = config.questions.map(function (q) { return resolveQuestion(config, q, profile); });
    var answerScores = {};
    var missing = [];
    resolved.forEach(function (rq) {
      var a = answers[rq.id];
      var valid = a && a.variant === rq.variant &&
        rq.options.some(function (o) { return o.score === a.score; });
      if (valid) answerScores[rq.id] = a.score; else missing.push(rq.id);
    });

    var questionsByCat = {};
    var categoryScores = {};
    var categories = config.categories.map(function (c) {
      var qs = resolved.filter(function (rq) { return rq.category === c.id; });
      questionsByCat[c.id] = qs.map(function (rq) { return rq.id; });
      var earned = qs.reduce(function (s, rq) { return s + (answerScores[rq.id] || 0); }, 0);
      var possible = qs.length * max;
      var pct = possible ? (earned / possible) * 100 : 0;
      categoryScores[c.id] = Math.round(pct);
      var band = bandFor(config.categoryBands, pct);
      return {
        id: c.id, label: c.label, short: c.short,
        score: Math.round(pct), exact: pct, band: band.id, bandLabel: band.label,
        advice: personalise(c.advice[band.id], profile),
        about: personalise(c.about, profile)
      };
    });

    var overallExact = categories.reduce(function (s, c) { return s + c.exact; }, 0) / categories.length;
    var overall = Math.round(overallExact);
    var band = bandFor(config.bands, overall);

    var priorityMin = config.categoryBands[0].min; // below "strong" = improvement area
    var priorities = categories
      .filter(function (c) { return c.exact < priorityMin; })
      .sort(function (a, b) { return a.exact - b.exact; })
      .slice(0, 3)
      .map(function (c) { return c.id; });

    var actions = resolved
      .filter(function (rq) { return typeof answerScores[rq.id] === "number" && answerScores[rq.id] <= 1; })
      .map(function (rq) { return { question: rq.id, category: rq.category, score: answerScores[rq.id], text: rq.action }; })
      .sort(function (a, b) { return a.score - b.score; });

    var ctx = { profile: profile, categoryScores: categoryScores, answerScores: answerScores, questionsByCat: questionsByCat };

    var contextNotes = (config.contextNotes || [])
      .filter(function (n) { return evaluateRule(n.when, ctx); })
      .slice(0, 2)
      .map(function (n) { return personalise(n.text, profile); });

    var services = [];
    var excluded = {};
    config.services.forEach(function (s) {
      if (excluded[s.id]) return;
      if (evaluateRule(s.when, ctx)) {
        services.push(s.id);
        (s.excludes || []).forEach(function (x) { excluded[x] = true; });
      }
    });
    services = services.filter(function (id) { return !excluded[id]; }).slice(0, config.maxServices || 3);

    return {
      complete: missing.length === 0,
      missing: missing,
      overall: overall,
      band: band.id,
      bandLabel: band.label,
      summary: personalise(band.summary, profile),
      categories: categories,
      priorities: priorities,
      actions: actions,
      contextNotes: contextNotes,
      services: services,
      answerScores: answerScores,
      configVersion: config.version
    };
  }

  var API = {
    personalise: personalise,
    evaluateRule: evaluateRule,
    resolveQuestion: resolveQuestion,
    computeResults: computeResults
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.FortifyScoring = API;
})(typeof window !== "undefined" ? window : globalThis);
