/**
 * Install wrappers and initialize client diagnostics.
 * @module
 */

import { setupEncumbrance } from "../encumbrance.js";
import { initializeSettings } from "../settings.js";
import { registerConfiguredWrappers } from "../wrappers.js";

/**
 * Register configured wrappers and initialize client diagnostics.
 * @returns {Promise<void>}
 */
export async function onSetup() {
  initializeSettings();
  registerConfiguredWrappers();
  await setupEncumbrance();
}
