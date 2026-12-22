/**
 * Evaluate the configurable encumbrance rules of the standard, bulk and custom systems.
 * Every system describes its N-1 thresholds as formulas evaluated against an actor context,
 * so a system can expose any number of encumbrance tiers while the module keeps a single
 * dominant system in charge of the active effects.
 * @module
 */

import { MODULE_ID } from "../constants.js";

/** Identifiers of the encumbrance systems owned by this module. */
export const ENCUMBRANCE_SYSTEMS = Object.freeze({
  STANDARD: "standard",
  BULK: "bulk",
  CUSTOM: "custom",
});

/** Fallback order used to choose the dominant system when the preferred one is disabled. */
export const ENCUMBRANCE_SYSTEM_CHAIN = Object.freeze([
  ENCUMBRANCE_SYSTEMS.STANDARD,
  ENCUMBRANCE_SYSTEMS.BULK,
  ENCUMBRANCE_SYSTEMS.CUSTOM,
]);

/** Encumbrance effect names a threshold row can apply. */
export const THRESHOLD_EFFECTS = Object.freeze({
  ENCUMBERED: "encumbered",
  HEAVILY_ENCUMBERED: "heavily_encumbered",
  OVERBURDENED: "overburdened",
});

/** Severity ranking of the encumbrance effects, used to pick the dominant system. */
export const EFFECT_SEVERITY = Object.freeze({
  none: 0,
  encumbered: 1,
  heavily_encumbered: 2,
  overburdened: 3,
});

/** Longest threshold formula accepted by the rules editor. */
export const MAX_FORMULA_LENGTH = 200;

/** Variables available to a threshold formula. */
export const FORMULA_VARIABLES = Object.freeze([
  "str",
  "strMod",
  "sizeMult",
  "strMult",
  "level",
  "prof",
  "lightMult",
  "mediumMult",
  "heavyMult",
  "slots",
  "bulkMin",
  "cargo",
]);

/** World setting holding the rules of each encumbrance system. */
export const RULES_SETTING_KEYS = Object.freeze({
  standard: "standardRules",
  bulk: "bulkRules",
  custom: "customRules",
});

/** World setting holding the preferred dominant system. */
export const DOMINANT_SYSTEM_SETTING = "dominantEncumbranceSystem";

/** Systems the custom system can inherit its threshold formulas from. */
export const CUSTOM_BASES = Object.freeze({
  STANDARD: ENCUMBRANCE_SYSTEMS.STANDARD,
  BULK: ENCUMBRANCE_SYSTEMS.BULK,
});

/** Sample actor values used to validate a formula before an actor is available. */
export const VALIDATION_CONTEXT = Object.freeze({
  str: 10,
  strMod: 0,
  sizeMult: 1,
  strMult: 1,
  level: 1,
  prof: 2,
  lightMult: 5,
  mediumMult: 10,
  heavyMult: 15,
  slots: 18,
  bulkMin: 20,
  cargo: 0,
});

/**
 * Build the default threshold rows of the standard system.
 * The formulas reproduce the multiplier thresholds used before the rules editor existed.
 * @returns {object[]} The default standard thresholds
 */
export function defaultStandardThresholds() {
  return [
    {
      id: "encumbered",
      formula: "@str * @strMult * @sizeMult * @lightMult",
      speedDecrease: 10,
      effect: THRESHOLD_EFFECTS.ENCUMBERED,
    },
    {
      id: "heavilyEncumbered",
      formula: "@str * @strMult * @sizeMult * @mediumMult",
      speedDecrease: 20,
      effect: THRESHOLD_EFFECTS.HEAVILY_ENCUMBERED,
    },
    {
      id: "overburdened",
      formula: "@str * @strMult * @sizeMult * @heavyMult",
      speedDecrease: 0,
      effect: THRESHOLD_EFFECTS.OVERBURDENED,
    },
  ];
}

/**
 * Build the default threshold rows of the bulk system.
 * The bulk system has no light tier: the inventory slots are the encumbered threshold and
 * half the slots more is the overburdened threshold.
 * @returns {object[]} The default bulk thresholds
 */
export function defaultBulkThresholds() {
  return [
    {
      id: "encumbered",
      formula: "@slots",
      speedDecrease: 0.5,
      effect: THRESHOLD_EFFECTS.HEAVILY_ENCUMBERED,
    },
    {
      id: "overburdened",
      formula: "@slots + Math.floor(@slots / 2)",
      speedDecrease: 0,
      effect: THRESHOLD_EFFECTS.OVERBURDENED,
    },
  ];
}

/**
 * Build the default threshold rows of one system.
 * The custom system starts from the standard thresholds so enabling it changes nothing.
 * @param {string} system The system identifier
 * @returns {object[]} The default thresholds of the system
 */
export function defaultThresholds(system) {
  if (system === ENCUMBRANCE_SYSTEMS.BULK) {
    return defaultBulkThresholds();
  }
  return defaultStandardThresholds();
}

/**
 * Build the default rules object of one system.
 * The custom system also declares the base system its rows inherit the formula from.
 * @param {string} system The system identifier
 * @returns {object} The default rules
 */
export function createDefaultRules(system) {
  const thresholds = defaultThresholds(system).map((row) => ({ ...row }));
  if (system === ENCUMBRANCE_SYSTEMS.CUSTOM) {
    return {
      version: 1,
      base: CUSTOM_BASES.STANDARD,
      thresholds: thresholds.map((row) => ({ ...row, useCustomFormula: false })),
    };
  }
  return {
    version: 1,
    thresholds,
  };
}

/**
 * Normalize a stored rules object, falling back to the supplied defaults when unusable.
 * The last threshold always carries the overburdened effect because it opens the last tier.
 * The custom system also keeps its base system and the per-row formula override switch.
 * @param {unknown} rules The stored rules
 * @param {object} [fallback] The rules used when the stored object has no threshold
 * @param {string} [system] The system identifier the rules belong to
 * @returns {object} The normalized rules
 */
export function normalizeRules(rules, fallback, system = undefined) {
  const source = rules && typeof rules === "object" ? rules : {};
  const rows = Array.isArray(source.thresholds) ? source.thresholds : [];
  const isCustom = system === ENCUMBRANCE_SYSTEMS.CUSTOM;
  const thresholds = rows
    .filter((row) => row && typeof row === "object")
    .map((row, index) => {
      const normalized = {
        id: typeof row.id === "string" && row.id.trim() ? row.id.trim() : `tier-${index + 1}`,
        formula: typeof row.formula === "string" ? row.formula.trim() : "",
        speedDecrease:
          Number.isFinite(Number(row.speedDecrease)) && Number(row.speedDecrease) >= 0 ? Number(row.speedDecrease) : 0,
        effect: Object.values(THRESHOLD_EFFECTS).includes(row.effect) ? row.effect : THRESHOLD_EFFECTS.ENCUMBERED,
      };
      if (isCustom) {
        normalized.useCustomFormula = row.useCustomFormula === true;
      }
      return normalized;
    });
  if (!thresholds.length) {
    const fallbackRows = Array.isArray(fallback?.thresholds) ? fallback.thresholds : [];
    const fallbackRules = { version: 1, thresholds: fallbackRows.map((row) => ({ ...row })) };
    if (isCustom) {
      fallbackRules.base = getCustomBase(fallback);
    }
    return fallbackRules;
  }
  thresholds[thresholds.length - 1].effect = THRESHOLD_EFFECTS.OVERBURDENED;
  const normalizedRules = { version: 1, thresholds };
  if (isCustom) {
    normalizedRules.base = getCustomBase(source?.base === undefined ? fallback : source);
  }
  return normalizedRules;
}

/**
 * Read the base system of the custom rules, falling back to the standard system.
 * @param {unknown} rules The custom rules
 * @returns {string} The base system identifier
 */
export function getCustomBase(rules) {
  return rules?.base === CUSTOM_BASES.BULK ? CUSTOM_BASES.BULK : CUSTOM_BASES.STANDARD;
}

/**
 * Resolve the effective thresholds of the custom system.
 * A row inherits the formula of the base system unless its override switch is on; the base row
 * is matched by identifier first and by position when the identifier is unknown.
 * @param {object} customRules The normalized custom rules
 * @param {object} baseRules The normalized rules of the base system
 * @returns {object} The resolved rules
 */
export function resolveCustomRules(customRules, baseRules) {
  const baseRows = Array.isArray(baseRules?.thresholds) ? baseRules.thresholds : [];
  const rows = (Array.isArray(customRules?.thresholds) ? customRules.thresholds : []).map((row, index) => {
    const baseRow = baseRows.find((candidate) => candidate.id === row.id) ?? baseRows[index];
    const useCustomFormula = row.useCustomFormula === true;
    return {
      id: row.id,
      formula: useCustomFormula || !baseRow ? row.formula : baseRow.formula,
      speedDecrease: row.speedDecrease,
      effect: row.effect,
      useCustomFormula,
    };
  });
  return { version: 1, base: getCustomBase(customRules), thresholds: rows };
}

/**
 * List the formula variables that the context does not provide.
 * @param {string} expression The threshold formula
 * @param {object} context The variables available to the formula
 * @returns {string[]} The unknown variable names
 */
export function findUnknownVariables(expression, context) {
  const unknown = new Set();
  for (const match of expression.matchAll(/@([A-Za-z_][A-Za-z0-9_]*)/g)) {
    const key = match[1];
    if (!Object.prototype.hasOwnProperty.call(context ?? {}, key)) {
      unknown.add(key);
    }
  }
  return [...unknown];
}

/**
 * Evaluate one threshold formula against the actor context.
 * @param {string} formula The threshold formula
 * @param {object} context The variables available to the formula
 * @returns {{ value?: number, error?: string, variables?: string[] }} The evaluated value or the error code
 */
export function evaluateFormula(formula, context) {
  if (typeof formula !== "string" || !formula.trim()) {
    return { error: "emptyFormula" };
  }
  const expression = formula.trim();
  if (expression.length > MAX_FORMULA_LENGTH) {
    return { error: "formulaTooLong" };
  }
  const unknown = findUnknownVariables(expression, context);
  if (unknown.length) {
    return { error: "unknownVariable", variables: unknown };
  }
  try {
    const replaced = Roll.replaceFormulaData(expression, context, { missing: "0", warn: false });
    const value = Number(Roll.safeEval(replaced));
    if (!Number.isFinite(value) || value < 0) {
      return { error: "invalidFormula" };
    }
    return { value };
  } catch {
    return { error: "invalidFormula" };
  }
}

/**
 * Evaluate the thresholds of a rules object.
 * An invalid threshold is reported and replaced by zero, the caller falls back to the defaults.
 * @param {object} rules The normalized rules
 * @param {object} context The variables available to the formulas
 * @returns {{ thresholds: number[], errors: object[] }} The evaluated thresholds and the errors
 */
export function evaluateThresholds(rules, context) {
  const rows = Array.isArray(rules?.thresholds) ? rules.thresholds : [];
  const thresholds = [];
  const errors = [];
  rows.forEach((row, index) => {
    const result = evaluateFormula(row?.formula, context);
    if (result.error) {
      errors.push({ code: result.error, index, variables: result.variables ?? [] });
      thresholds.push(0);
      return;
    }
    thresholds.push(result.value);
  });
  return { thresholds, errors };
}

/**
 * Validate a rules object against the actor context.
 * @param {object} rules The rules to validate
 * @param {object} context The variables available to the formulas
 * @returns {{ valid: boolean, errors: object[] }} The validation result
 */
export function validateRules(rules, context) {
  const rows = Array.isArray(rules?.thresholds) ? rules.thresholds : [];
  const errors = [];
  if (!rows.length) {
    errors.push({ code: "empty", index: -1, variables: [] });
    return { valid: false, errors };
  }
  const seen = new Set();
  let previous = -Infinity;
  rows.forEach((row, index) => {
    const id = typeof row?.id === "string" ? row.id.trim() : "";
    if (!id || seen.has(id)) {
      errors.push({ code: "invalidId", index, variables: [] });
    }
    seen.add(id);
    const speed = Number(row?.speedDecrease);
    if (!Number.isFinite(speed) || speed < 0) {
      errors.push({ code: "invalidSpeed", index, variables: [] });
    }
    const result = evaluateFormula(row?.formula, context);
    if (result.error) {
      errors.push({ code: result.error, index, variables: result.variables ?? [] });
      return;
    }
    if (result.value <= previous) {
      errors.push({ code: "notAscending", index, variables: [] });
    }
    previous = result.value;
  });
  if (rows[rows.length - 1]?.effect !== THRESHOLD_EFFECTS.OVERBURDENED) {
    errors.push({ code: "lastEffect", index: rows.length - 1, variables: [] });
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Read the tier reached by a weight against the evaluated thresholds.
 * Tier zero is unencumbered, tier N is the overburdened tier beyond the last threshold.
 * @param {number} totalWeight The carried weight
 * @param {number[]} thresholds The evaluated thresholds in ascending order
 * @returns {number} The reached tier index
 */
export function getTierForThresholds(totalWeight, thresholds) {
  const list = Array.isArray(thresholds) ? thresholds : [];
  let tier = 0;
  for (let index = 0; index < list.length; index += 1) {
    if (totalWeight > list[index]) {
      tier = index + 1;
    } else {
      break;
    }
  }
  return tier;
}

/**
 * Read the effect applied by a tier of a rules object.
 * @param {object} rules The normalized rules
 * @param {number} tier The reached tier index
 * @returns {string} The effect name, or none for the unencumbered tier
 */
export function getEffectForTier(rules, tier) {
  if (!Number.isFinite(tier) || tier <= 0) {
    return "none";
  }
  const rows = Array.isArray(rules?.thresholds) ? rules.thresholds : [];
  if (!rows.length) {
    return "none";
  }
  const row = rows[Math.min(tier, rows.length) - 1];
  return row?.effect ?? THRESHOLD_EFFECTS.OVERBURDENED;
}

/**
 * Read the severity ranking of an effect name.
 * @param {string} effect The effect name
 * @returns {number} The severity ranking, zero when unknown
 */
export function getEffectSeverity(effect) {
  return EFFECT_SEVERITY[effect] ?? 0;
}

/**
 * List the systems enabled by the module settings.
 * @param {(key: string) => boolean} readSetting Read one module setting
 * @returns {string[]} The active system identifiers
 */
export function getActiveSystems(readSetting) {
  const active = [];
  if (readSetting("enabled")) {
    active.push(ENCUMBRANCE_SYSTEMS.STANDARD);
  }
  if (readSetting("enableBulkSystem")) {
    active.push(ENCUMBRANCE_SYSTEMS.BULK);
  }
  if (readSetting("enableCustomSystem")) {
    active.push(ENCUMBRANCE_SYSTEMS.CUSTOM);
  }
  return active;
}

/**
 * List the systems enabled by the current world settings.
 * A system whose setting is not registered yet counts as disabled.
 * @returns {string[]} The active system identifiers
 */
export function readActiveSystems() {
  return getActiveSystems((key) => {
    try {
      return Boolean(game.settings.get(MODULE_ID, key));
    } catch {
      return false;
    }
  });
}

/**
 * Read the normalized rules of one system from the world settings.
 * @param {string} system The system identifier
 * @returns {object} The normalized rules
 */
export function readRules(system) {
  const fallback = createDefaultRules(system);
  const key = RULES_SETTING_KEYS[system];
  if (!key) {
    return fallback;
  }
  return normalizeRules(game.settings.get(MODULE_ID, key), fallback, system);
}

/**
 * Choose the system in charge of the active effects.
 * The system with the worst effect wins; on a tie the preferred system wins when it is active,
 * otherwise the first active system of the standard, bulk, custom chain wins.
 * @param {string[]} activeSystems The active system identifiers
 * @param {Record<string, number>} severities The effect severity reached by each system
 * @param {string} [preferred] The preferred dominant system
 * @returns {string | null} The dominant system, or null when no system is active
 */
export function resolveDominantSystem(activeSystems, severities, preferred) {
  const active = Array.isArray(activeSystems) ? activeSystems : [];
  if (!active.length) {
    return null;
  }
  const severityOf = (system) => Number(severities?.[system] ?? 0);
  const highest = Math.max(...active.map(severityOf));
  const candidates = active.filter((system) => severityOf(system) === highest);
  if (preferred && candidates.includes(preferred)) {
    return preferred;
  }
  return ENCUMBRANCE_SYSTEM_CHAIN.find((system) => candidates.includes(system)) ?? candidates[0];
}
