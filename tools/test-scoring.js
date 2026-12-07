// Run with: npm test   (or: node tools/test-scoring.js)
// Checks the config is valid and the scoring behaves as specified.
const assert = require("assert");
const C = require("../js/config.js");
const S = require("../js/scoring.js");

const base = { size: "2-4", experience: "2-5", management: "self", occupation: "employed", ownership: "personal", intention: "maintain" };
const run = (p, pick) => {
  const a = {};
  C.questions.forEach((q) => { const r = S.resolveQuestion(C, q, p); a[q.id] = { variant: r.variant, score: pick(q) }; });
  return S.computeResults(C, p, a);
};

// Structure
assert.strictEqual(C.questions.length, 20, "20 scored questions");
C.categories.forEach((c) => assert.strictEqual(C.questions.filter((q) => q.category === c.id).length, 4, c.id + " has 4 questions"));
C.questions.forEach((q) => [q, ...(q.variants || [])].forEach((v) =>
  assert.deepStrictEqual(v.options.map((o) => o.score), [4, 3, 2, 1, 0], `${q.id}/${v.id || "default"} uses the 5-point scale`)));

// Range
assert.strictEqual(run(base, () => 0).overall, 0, "minimum is 0");
assert.strictEqual(run(base, () => 4).overall, 100, "maximum is 100");
assert.deepStrictEqual(run(base, () => 4).services, [], "no services when no need");

// Equal weighting: perfect in one category only = 20
assert.strictEqual(run(base, (q) => (q.category === "compliance" ? 4 : 0)).overall, 20, "each category worth 20");

// Variants and stale answers
const agent = { ...base, management: "full_agent" };
assert.strictEqual(S.resolveQuestion(C, C.questions.find((q) => q.id === "f4"), agent).variant, "agent");
const r = S.computeResults(C, agent, { f4: { variant: "default", score: 4 } });
assert.ok(r.missing.includes("f4"), "answer to a different variant is treated as unanswered");

// Agent dissatisfaction suggests the middle-ground service
assert.ok(run(agent, (q) => (q.id === "f4" ? 0 : 4)).services.includes("compliance_admin"));

console.log("All scoring tests passed.");
