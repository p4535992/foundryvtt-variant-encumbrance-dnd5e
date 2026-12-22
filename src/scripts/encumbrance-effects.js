/**
 * Resolve the dominant encumbrance system of an actor and keep a single Active Effect.
 * Every active system computes its own tier and stores it in its actor flag; this module
 * compares the reached effects and lets only the dominant system manage the effect.
 * @module
 */

import { MODULE_ID } from "./constants.js";
import {
  DOMINANT_SYSTEM_SETTING,
  ENCUMBRANCE_SYSTEMS,
  getEffectForTier,
  getEffectSeverity,
  readActiveSystems,
  readRules,
  resolveDominantSystem,
} from "./lib/encumbrance-rules.js";

/** Actor flag holding the computed data of each encumbrance system. */
export const SYSTEM_DATA_FLAGS = Object.freeze({
  [ENCUMBRANCE_SYSTEMS.STANDARD]: "data",
  [ENCUMBRANCE_SYSTEMS.BULK]: "bulk",
  [ENCUMBRANCE_SYSTEMS.CUSTOM]: "custom_base",
});

/**
 * Read the encumbrance tier computed by one system and stored on the actor.
 * @param {object} actorEntity The actor to inspect
 * @param {string} system The system identifier
 * @returns {number} The reached tier index, zero when the system never computed its data
 */
export function readSystemTier(actorEntity, system) {
  const flag = SYSTEM_DATA_FLAGS[system];
  if (!flag || typeof actorEntity?.getFlag !== "function") {
    return 0;
  }
  const data = actorEntity.getFlag(MODULE_ID, flag);
  const tier = Number(data?.encumbranceTier ?? 0);
  return Number.isFinite(tier) && tier > 0 ? tier : 0;
}

/**
 * Resolve the dominant encumbrance system of an actor.
 * The system reaching the worst effect wins; on a tie the preferred system wins when active,
 * otherwise the first active system of the standard, bulk, custom chain wins.
 * @param {object} actorEntity The actor to inspect
 * @param {string[]} [activeSystems] The active systems, read from the settings by default
 * @returns {{ dominant: string | null, tiers: Record<string, number>, effects: Record<string, string> }} The resolution
 */
export function resolveActorDominantSystem(actorEntity, activeSystems = readActiveSystems()) {
  const tiers = {};
  const effects = {};
  const severities = {};
  for (const system of activeSystems) {
    const tier = readSystemTier(actorEntity, system);
    const effect = getEffectForTier(readRules(system), tier);
    tiers[system] = tier;
    effects[system] = effect;
    severities[system] = getEffectSeverity(effect);
  }
  const preferred = readPreferredSystem();
  const dominant = resolveDominantSystem(activeSystems, severities, preferred);
  return { dominant, tiers, effects };
}

/**
 * Read the preferred dominant system, treating a missing setting as the standard system.
 * @returns {string} The preferred dominant system
 */
function readPreferredSystem() {
  try {
    return game.settings.get(MODULE_ID, DOMINANT_SYSTEM_SETTING) ?? ENCUMBRANCE_SYSTEMS.STANDARD;
  } catch {
    return ENCUMBRANCE_SYSTEMS.STANDARD;
  }
}

/**
 * Check whether one system owns the active effect of an actor.
 * @param {object} actorEntity The actor to inspect
 * @param {string} system The system identifier
 * @returns {boolean} True when the system is the dominant one
 */
export function isDominantEncumbranceSystem(actorEntity, system) {
  return resolveActorDominantSystem(actorEntity).dominant === system;
}

/**
 * Check whether an active effect was created by another encumbrance system.
 * Only the dominant system keeps its effect applied, so an effect flagged with a different
 * system is stale and must be removed when the dominance changes.
 * @param {object} effectEntity The active effect to inspect
 * @param {string} system The system that is currently synchronizing the effects
 * @returns {boolean} True when the effect belongs to another system
 */
export function isForeignSystemEffect(effectEntity, system) {
  const effectSystem = foundry.utils.getProperty(effectEntity, `flags.${MODULE_ID}.system`);
  return Boolean(effectSystem) && effectSystem !== system;
}
