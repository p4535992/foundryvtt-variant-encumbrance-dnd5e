/**
 * Connect the encumbrance features to the template lifecycle stages.
 * @module
 */

import { initHooks, readyHooks, setupHooks } from "./main.js";
import { registerEncumbranceSettings } from "./settings-encumbrance.js";

/**
 * Check whether the active game system is the supported D&D 5th Edition system.
 * @returns {boolean}
 */
function isSupportedSystem() {
  return globalThis.game?.system?.id === "dnd5e";
}

/**
 * Register the encumbrance settings and the initialization hooks.
 * @returns {void}
 */
export function initializeEncumbrance() {
  if (!isSupportedSystem()) return;
  registerEncumbranceSettings();
  initHooks();
}

/**
 * Run the encumbrance setup hooks.
 * @returns {Promise<void>}
 */
export async function setupEncumbrance() {
  if (!isSupportedSystem()) return;
  await setupHooks();
}

/**
 * Run the encumbrance ready hooks.
 * @returns {Promise<void>}
 */
export async function readyEncumbrance() {
  if (!isSupportedSystem()) return;
  await readyHooks();
}
