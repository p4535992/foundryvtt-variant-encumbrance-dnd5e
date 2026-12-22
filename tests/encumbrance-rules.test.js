/**
 * Exercise the configurable encumbrance rules engine.
 * @module
 */

import assert from "node:assert/strict";
import test from "node:test";
import { buildRulesMenuHint } from "../src/scripts/applications/encumbrance-rules.js";
import { translationKey } from "../src/scripts/constants.js";
import {
  createDefaultRules,
  ENCUMBRANCE_SYSTEMS,
  evaluateFormula,
  evaluateThresholds,
  FORMULA_VARIABLES,
  getActiveSystems,
  getCustomBase,
  getEffectForTier,
  getEffectSeverity,
  getTierForThresholds,
  normalizeRules,
  resolveCustomRules,
  resolveDominantSystem,
  THRESHOLD_EFFECTS,
  validateRules,
} from "../src/scripts/lib/encumbrance-rules.js";

/**
 * Evaluate the arithmetic used by the threshold formulas without dynamic code execution.
 * @param {string} expression The expression to evaluate
 * @returns {number} The numeric result
 */
function evaluateArithmetic(expression) {
  const source = expression.replace(/\s+/g, "");
  let index = 0;
  const parseFactor = () => {
    if (source[index] === "(") {
      index += 1;
      const value = parseSum();
      if (source[index] !== ")") throw new Error("Unbalanced parenthesis");
      index += 1;
      return value;
    }
    if (source.startsWith("Math.floor(", index)) {
      index += "Math.floor(".length;
      const value = parseSum();
      if (source[index] !== ")") throw new Error("Unbalanced parenthesis");
      index += 1;
      return Math.floor(value);
    }
    if (source[index] === "-") {
      index += 1;
      return -parseFactor();
    }
    const match = /^\d+(\.\d+)?/.exec(source.slice(index));
    if (!match) throw new Error("Invalid expression");
    index += match[0].length;
    return Number(match[0]);
  };
  const parseProduct = () => {
    let value = parseFactor();
    while (source[index] === "*" || source[index] === "/") {
      const operator = source[index];
      index += 1;
      const right = parseFactor();
      value = operator === "*" ? value * right : value / right;
    }
    return value;
  };
  const parseSum = () => {
    let value = parseProduct();
    while (source[index] === "+" || source[index] === "-") {
      const operator = source[index];
      index += 1;
      const right = parseProduct();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  };
  const value = parseSum();
  if (index !== source.length) throw new Error("Invalid expression");
  return value;
}

/**
 * Install the Roll helpers used by the rules engine for the duration of one test.
 * @param {object} t The node:test context
 * @returns {void}
 */
function installRoll(t) {
  const previous = globalThis.Roll;
  globalThis.Roll = {
    replaceFormulaData(formula, data) {
      return formula.replace(/@([A-Za-z_][A-Za-z0-9_]*)/g, (match, key) =>
        Object.prototype.hasOwnProperty.call(data, key) ? String(data[key]) : match,
      );
    },
    safeEval(expression) {
      const value = evaluateArithmetic(expression);
      if (!Number.isFinite(value)) throw new Error("Roll.safeEval produced a non-numeric result");
      return value;
    },
  };
  t.after(() => {
    if (previous === undefined) delete globalThis.Roll;
    else globalThis.Roll = previous;
  });
}

/** Context of a medium character with the default multipliers. */
const STANDARD_CONTEXT = Object.freeze({
  str: 10,
  strMod: 0,
  sizeMult: 1,
  strMult: 1,
  level: 1,
  prof: 2,
  lightMult: 5,
  mediumMult: 10,
  heavyMult: 15,
  slots: 19,
  bulkMin: 5,
  cargo: 0,
});

test("the default standard rules reproduce the legacy multiplier thresholds", (t) => {
  installRoll(t);
  const rules = createDefaultRules(ENCUMBRANCE_SYSTEMS.STANDARD);
  const result = evaluateThresholds(rules, STANDARD_CONTEXT);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.thresholds, [50, 100, 150]);
  assert.equal(validateRules(rules, STANDARD_CONTEXT).valid, true);
});

test("the default bulk rules reproduce the inventory slot thresholds", (t) => {
  installRoll(t);
  const rules = createDefaultRules(ENCUMBRANCE_SYSTEMS.BULK);
  const odd = evaluateThresholds(rules, STANDARD_CONTEXT);
  assert.deepEqual(odd.errors, []);
  assert.deepEqual(odd.thresholds, [19, 28]);
  const even = evaluateThresholds(rules, { ...STANDARD_CONTEXT, slots: 20 });
  assert.deepEqual(even.thresholds, [20, 30]);
  assert.equal(validateRules(rules, STANDARD_CONTEXT).valid, true);
});

test("the custom rules start from the standard thresholds and inherit their formulas", (t) => {
  installRoll(t);
  const custom = createDefaultRules(ENCUMBRANCE_SYSTEMS.CUSTOM);
  const standard = createDefaultRules(ENCUMBRANCE_SYSTEMS.STANDARD);
  assert.equal(custom.base, ENCUMBRANCE_SYSTEMS.STANDARD);
  assert.deepEqual(
    custom.thresholds,
    standard.thresholds.map((row) => ({ ...row, useCustomFormula: false })),
  );
  const resolved = resolveCustomRules(custom, standard);
  assert.deepEqual(
    resolved.thresholds.map((row) => row.formula),
    standard.thresholds.map((row) => row.formula),
  );
});

test("a custom row overrides the base formula only when its switch is on", () => {
  const custom = {
    version: 1,
    base: ENCUMBRANCE_SYSTEMS.BULK,
    thresholds: [
      { id: "encumbered", formula: "@slots * 2", speedDecrease: 0.5, effect: "encumbered", useCustomFormula: true },
      { id: "overburdened", formula: "@slots * 4", speedDecrease: 0, effect: "overburdened", useCustomFormula: false },
    ],
  };
  const base = createDefaultRules(ENCUMBRANCE_SYSTEMS.BULK);
  const resolved = resolveCustomRules(custom, base);
  assert.equal(resolved.base, ENCUMBRANCE_SYSTEMS.BULK);
  assert.equal(resolved.thresholds[0].formula, "@slots * 2");
  assert.equal(resolved.thresholds[1].formula, base.thresholds[1].formula);
  assert.equal(resolved.thresholds[0].useCustomFormula, true);
  assert.equal(resolved.thresholds[1].useCustomFormula, false);
});

test("the custom rules keep their base system and override switches when normalized", () => {
  const stored = {
    base: ENCUMBRANCE_SYSTEMS.BULK,
    thresholds: [
      { id: "encumbered", formula: "@slots", speedDecrease: 0.5, effect: "encumbered", useCustomFormula: true },
      { id: "overburdened", formula: "@slots * 3", speedDecrease: 0, effect: "encumbered" },
    ],
  };
  const normalized = normalizeRules(stored, createDefaultRules(ENCUMBRANCE_SYSTEMS.CUSTOM), ENCUMBRANCE_SYSTEMS.CUSTOM);
  assert.equal(normalized.base, ENCUMBRANCE_SYSTEMS.BULK);
  assert.equal(normalized.thresholds[0].useCustomFormula, true);
  assert.equal(normalized.thresholds[1].useCustomFormula, false);
  assert.equal(normalized.thresholds[1].effect, THRESHOLD_EFFECTS.OVERBURDENED);
  assert.equal(getCustomBase({ base: "unknown" }), ENCUMBRANCE_SYSTEMS.STANDARD);
  assert.equal(getCustomBase(undefined), ENCUMBRANCE_SYSTEMS.STANDARD);
});

test("the tier index counts the thresholds strictly below the carried weight", () => {
  const thresholds = [50, 100, 150];
  assert.equal(getTierForThresholds(0, thresholds), 0);
  assert.equal(getTierForThresholds(50, thresholds), 0);
  assert.equal(getTierForThresholds(50.1, thresholds), 1);
  assert.equal(getTierForThresholds(100, thresholds), 1);
  assert.equal(getTierForThresholds(150, thresholds), 2);
  assert.equal(getTierForThresholds(150.1, thresholds), 3);
  assert.equal(getTierForThresholds(10, []), 0);
});

test("the tier effect follows the threshold row of the reached tier", () => {
  const standard = createDefaultRules(ENCUMBRANCE_SYSTEMS.STANDARD);
  assert.equal(getEffectForTier(standard, 0), "none");
  assert.equal(getEffectForTier(standard, 1), THRESHOLD_EFFECTS.ENCUMBERED);
  assert.equal(getEffectForTier(standard, 2), THRESHOLD_EFFECTS.HEAVILY_ENCUMBERED);
  assert.equal(getEffectForTier(standard, 3), THRESHOLD_EFFECTS.OVERBURDENED);
  assert.equal(getEffectForTier(standard, 7), THRESHOLD_EFFECTS.OVERBURDENED);
  const bulk = createDefaultRules(ENCUMBRANCE_SYSTEMS.BULK);
  assert.equal(getEffectForTier(bulk, 1), THRESHOLD_EFFECTS.HEAVILY_ENCUMBERED);
  assert.equal(getEffectForTier(bulk, 2), THRESHOLD_EFFECTS.OVERBURDENED);
  assert.equal(getEffectSeverity("none"), 0);
  assert.equal(getEffectSeverity("encumbered"), 1);
  assert.equal(getEffectSeverity("heavily_encumbered"), 2);
  assert.equal(getEffectSeverity("overburdened"), 3);
  assert.equal(getEffectSeverity("unknown"), 0);
});

test("the active systems follow the three independent toggles", () => {
  const read = (settings) => getActiveSystems((key) => Boolean(settings[key]));
  assert.deepEqual(read({ enabled: true }), ["standard"]);
  assert.deepEqual(read({ enableBulkSystem: true }), ["bulk"]);
  assert.deepEqual(read({ enableCustomSystem: true }), ["custom"]);
  assert.deepEqual(read({ enabled: true, enableBulkSystem: true }), ["standard", "bulk"]);
  assert.deepEqual(read({ enabled: true, enableBulkSystem: true, enableCustomSystem: true }), [
    "standard",
    "bulk",
    "custom",
  ]);
  assert.deepEqual(read({}), []);
});

test("the dominant system is the worst effect with the preferred system breaking the tie", () => {
  const all = ["standard", "bulk", "custom"];
  assert.equal(resolveDominantSystem([], {}, "standard"), null);
  assert.equal(resolveDominantSystem(all, { standard: 1, bulk: 2, custom: 0 }, "standard"), "bulk");
  assert.equal(resolveDominantSystem(all, { standard: 2, bulk: 2, custom: 2 }, "standard"), "standard");
  assert.equal(resolveDominantSystem(all, { standard: 2, bulk: 2, custom: 2 }, "bulk"), "bulk");
  assert.equal(resolveDominantSystem(all, { standard: 2, bulk: 2, custom: 2 }, "custom"), "custom");
  assert.equal(resolveDominantSystem(all, { standard: 2, bulk: 2, custom: 2 }), "standard");
  assert.equal(resolveDominantSystem(all, { standard: 2, bulk: 2, custom: 1 }, "custom"), "standard");
  assert.equal(resolveDominantSystem(all, { standard: 3, bulk: 3, custom: 3 }, "unknown"), "standard");
});

test("a disabled preferred system falls back to the standard, bulk, custom chain", () => {
  assert.equal(resolveDominantSystem(["bulk", "custom"], { bulk: 2, custom: 2 }, "standard"), "bulk");
  assert.equal(resolveDominantSystem(["custom"], { custom: 2 }, "bulk"), "custom");
  assert.equal(resolveDominantSystem(["bulk", "custom"], { bulk: 2, custom: 2 }, "custom"), "custom");
  assert.equal(resolveDominantSystem(["standard", "custom"], { standard: 1, custom: 1 }, "bulk"), "standard");
});

test("the validation reports the unusable threshold rows", (t) => {
  installRoll(t);
  const rules = createDefaultRules(ENCUMBRANCE_SYSTEMS.STANDARD);
  assert.deepEqual(validateRules(rules, STANDARD_CONTEXT).errors, []);
  assert.deepEqual(validateRules({ thresholds: [] }, STANDARD_CONTEXT).errors, [
    { code: "empty", index: -1, variables: [] },
  ]);
  const unknown = validateRules(
    { thresholds: [{ id: "a", formula: "@missing * 2", speedDecrease: 0, effect: "overburdened" }] },
    STANDARD_CONTEXT,
  );
  assert.deepEqual(unknown.errors, [{ code: "unknownVariable", index: 0, variables: ["missing"] }]);
  const unordered = validateRules(
    {
      thresholds: [
        { id: "a", formula: "@str * 10", speedDecrease: 0, effect: "encumbered" },
        { id: "b", formula: "@str * 5", speedDecrease: 0, effect: "overburdened" },
      ],
    },
    STANDARD_CONTEXT,
  );
  assert.deepEqual(unordered.errors, [{ code: "notAscending", index: 1, variables: [] }]);
  const duplicated = validateRules(
    {
      thresholds: [
        { id: "same", formula: "@str", speedDecrease: 0, effect: "encumbered" },
        { id: "same", formula: "@str * 2", speedDecrease: 0, effect: "overburdened" },
      ],
    },
    STANDARD_CONTEXT,
  );
  assert.deepEqual(duplicated.errors, [{ code: "invalidId", index: 1, variables: [] }]);
  const lastEffect = validateRules(
    { thresholds: [{ id: "a", formula: "@str", speedDecrease: 0, effect: "encumbered" }] },
    STANDARD_CONTEXT,
  );
  assert.deepEqual(lastEffect.errors, [{ code: "lastEffect", index: 0, variables: [] }]);
});

test("the normalization repairs the stored rules and falls back to the defaults", () => {
  const fallback = createDefaultRules(ENCUMBRANCE_SYSTEMS.STANDARD);
  assert.deepEqual(normalizeRules(undefined, fallback), fallback);
  assert.deepEqual(normalizeRules({ thresholds: [] }, fallback), fallback);
  assert.deepEqual(normalizeRules({ thresholds: "broken" }, fallback), fallback);
  const normalized = normalizeRules(
    {
      thresholds: [
        { id: " first ", formula: " @str * 2 ", speedDecrease: -3, effect: "heavily_encumbered" },
        { formula: "", speedDecrease: "2", effect: "encumbered" },
      ],
    },
    fallback,
  );
  assert.deepEqual(normalized.thresholds, [
    { id: "first", formula: "@str * 2", speedDecrease: 0, effect: "heavily_encumbered" },
    { id: "tier-2", formula: "", speedDecrease: 2, effect: "overburdened" },
  ]);
});

test("the formula evaluation rejects the invalid expressions", (t) => {
  installRoll(t);
  assert.deepEqual(evaluateFormula("", STANDARD_CONTEXT), { error: "emptyFormula" });
  assert.deepEqual(evaluateFormula("@missing", STANDARD_CONTEXT), {
    error: "unknownVariable",
    variables: ["missing"],
  });
  assert.deepEqual(evaluateFormula("@str *", STANDARD_CONTEXT), { error: "invalidFormula" });
  assert.deepEqual(evaluateFormula("@str - @str * 2", STANDARD_CONTEXT), { error: "invalidFormula" });
  assert.deepEqual(evaluateFormula("x".repeat(201), STANDARD_CONTEXT), { error: "formulaTooLong" });
  assert.deepEqual(evaluateFormula("@str * @strMult * @lightMult", STANDARD_CONTEXT), { value: 50 });
  const evaluated = evaluateThresholds(
    { thresholds: [{ formula: "@missing" }, { formula: "@str" }] },
    STANDARD_CONTEXT,
  );
  assert.deepEqual(evaluated.thresholds, [0, 10]);
  assert.deepEqual(evaluated.errors, [{ code: "unknownVariable", index: 0, variables: ["missing"] }]);
});

test("the settings menu hint lists every formula variable with its localized description", (t) => {
  const previousGame = globalThis.game;
  globalThis.game = { i18n: { localize: (key) => `loc:${key}` } };
  t.after(() => {
    if (previousGame === undefined) delete globalThis.game;
    else globalThis.game = previousGame;
  });
  const hint = buildRulesMenuHint(ENCUMBRANCE_SYSTEMS.STANDARD);
  assert.ok(hint.startsWith(`loc:${translationKey("rules.menu.standard.hint")} `));
  assert.ok(hint.includes(`loc:${translationKey("rules.variables")} `));
  for (const name of FORMULA_VARIABLES) {
    assert.ok(hint.includes(`@${name} = loc:${translationKey(`rules.variable.${name}`)}`), name);
  }
});
