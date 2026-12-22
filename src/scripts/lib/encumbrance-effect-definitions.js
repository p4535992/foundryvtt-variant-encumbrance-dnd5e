/**
 * Read and validate the Active Effect changes of the encumbrance effects.
 * Each encumbrance system owns the definition of the three effects it can apply: the definition
 * holds the Active Effect changes of the effect, while the effect name, the icon and the movement
 * speed penalty stay owned by the module. The shipped defaults reproduce the changes the module
 * applied before the effects became editable.
 * @module
 */

import { MODULE_ID } from "../constants.js";
import { THRESHOLD_EFFECTS } from "./encumbrance-rules.js";

/** World setting holding the effect definitions of each encumbrance system. */
export const EFFECT_SETTING_KEYS = Object.freeze({
  standard: "standardEffects",
  bulk: "bulkEffects",
  custom: "customEffects",
});

/** Change types accepted by a Foundry 14 Active Effect change. */
export const EFFECT_CHANGE_TYPES = Object.freeze([
  "add",
  "subtract",
  "multiply",
  "override",
  "upgrade",
  "downgrade",
  "custom",
]);

/** Effect identifiers a threshold row can apply, in display order. */
export const EFFECT_IDS = Object.freeze(Object.values(THRESHOLD_EFFECTS));

/** Disadvantage flags read by MidiQOL when the module applies the encumbrance effects. */
const MIDI_QOL_DISADVANTAGE_KEYS = Object.freeze([
  "flags.midi-qol.disadvantage.attack.str",
  "flags.midi-qol.disadvantage.attack.dex",
  "flags.midi-qol.disadvantage.attack.con",
  "flags.midi-qol.disadvantage.ability.check.str",
  "flags.midi-qol.disadvantage.ability.check.dex",
  "flags.midi-qol.disadvantage.ability.check.con",
  "flags.midi-qol.disadvantage.ability.save.str",
  "flags.midi-qol.disadvantage.ability.save.dex",
  "flags.midi-qol.disadvantage.ability.save.con",
]);

/**
 * Build the default changes of one encumbrance effect.
 * The encumbered effect only lowers the movement speed, which the module adds at runtime, while
 * the two heavier effects carry the MidiQOL disadvantage flags.
 * @param {string} effectId The effect identifier
 * @returns {object[]} The default changes of the effect
 */
export function defaultEffectChanges(effectId) {
  if (effectId === THRESHOLD_EFFECTS.ENCUMBERED) {
    return [];
  }
  return MIDI_QOL_DISADVANTAGE_KEYS.map((key) => ({ key, type: "custom", value: "1" }));
}

/**
 * Build the default effect definitions, shared by the three systems.
 * @returns {object} The default definitions
 */
export function createDefaultEffectDefinitions() {
  const effects = {};
  for (const effectId of EFFECT_IDS) {
    effects[effectId] = { changes: defaultEffectChanges(effectId) };
  }
  return { version: 1, effects };
}

/**
 * Copy the changes of one effect into plain change objects.
 * @param {unknown} changes The changes to copy
 * @returns {object[]} The copied changes
 */
function copyChanges(changes) {
  if (!Array.isArray(changes)) {
    return [];
  }
  return changes
    .filter((change) => change && typeof change === "object")
    .map((change) => ({
      key: typeof change.key === "string" ? change.key : "",
      type: typeof change.type === "string" ? change.type : "",
      value: change.value === undefined || change.value === null ? "" : String(change.value),
    }));
}

/**
 * Normalize the effect definitions of one system, filling the missing effects from the fallback.
 * An effect whose change list is present is kept as it is, even when the list is empty, because
 * removing every change of an effect is a valid customization.
 * @param {unknown} definitions The stored definitions
 * @param {object} [fallback] The definitions used for the missing effects
 * @returns {object} The normalized definitions
 */
export function normalizeEffectDefinitions(definitions, fallback = createDefaultEffectDefinitions()) {
  const source = definitions && typeof definitions === "object" ? definitions : {};
  const sourceEffects = source.effects && typeof source.effects === "object" ? source.effects : {};
  const fallbackEffects = fallback?.effects && typeof fallback.effects === "object" ? fallback.effects : {};
  const effects = {};
  for (const effectId of EFFECT_IDS) {
    const stored = sourceEffects[effectId];
    const changes =
      stored && Array.isArray(stored.changes)
        ? copyChanges(stored.changes)
        : copyChanges(fallbackEffects[effectId]?.changes);
    effects[effectId] = { changes };
  }
  return { version: 1, effects };
}

/**
 * Validate the effect definitions of one system.
 * @param {object} definitions The normalized definitions
 * @returns {{ valid: boolean, errors: object[] }} The validation result
 */
export function validateEffectDefinitions(definitions) {
  const errors = [];
  for (const effectId of EFFECT_IDS) {
    const changes = Array.isArray(definitions?.effects?.[effectId]?.changes)
      ? definitions.effects[effectId].changes
      : [];
    changes.forEach((change, index) => {
      const key = typeof change?.key === "string" ? change.key.trim() : "";
      if (!key) {
        errors.push({ code: "emptyKey", effect: effectId, index });
      }
      if (!EFFECT_CHANGE_TYPES.includes(change?.type)) {
        errors.push({ code: "invalidType", effect: effectId, index });
      }
    });
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Read the normalized effect definitions of one system from the world settings.
 * @param {string} system The system identifier
 * @returns {object} The normalized definitions
 */
export function readEffectDefinitions(system) {
  const fallback = createDefaultEffectDefinitions();
  const key = EFFECT_SETTING_KEYS[system];
  if (!key) {
    return fallback;
  }
  return normalizeEffectDefinitions(game.settings.get(MODULE_ID, key), fallback);
}

/**
 * Read the changes of one effect of one system, as a copy the caller can extend.
 * The effect builders append the movement speed changes to the returned list, so the stored
 * definition is never handed out directly.
 * @param {string} system The system identifier
 * @param {string} effectId The effect identifier
 * @returns {object[]} The changes of the effect
 */
export function readEffectChanges(system, effectId) {
  const definitions = readEffectDefinitions(system);
  const changes = definitions.effects[effectId]?.changes;
  return Array.isArray(changes) ? changes.map((change) => ({ ...change })) : [];
}
