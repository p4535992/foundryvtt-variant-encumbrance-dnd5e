/**
 * Register built-in native and positional query actions.
 * @module
 */

/** @import { ModuleStatus, QueryUser } from "../types.js" */

import { moduleApi } from "../api.js";
import { moduleSocket } from "./module-socket.js";

/**
 * Read diagnostics for the client receiving this query.
 * @returns {ModuleStatus}
 */
function getStatus() {
  return moduleApi.getStatus();
}

/**
 * Allow active callers to request module status.
 * @param {QueryUser} user
 * @returns {boolean}
 */
function allowActiveUser(user) {
  return user.active;
}

/**
 * Calculate the variant encumbrance of an actor from a positional legacy call.
 * @param {...unknown} args Positional arguments forwarded to the public API.
 * @returns {Promise<object | undefined>}
 */
function calculateWeightOnActorFromId(...args) {
  return moduleApi.calculateWeightOnActorFromIdArr(...args);
}

/**
 * Calculate the variant encumbrance of a token actor from a positional legacy call.
 * @param {...unknown} args Positional arguments forwarded to the public API.
 * @returns {Promise<object | undefined>}
 */
function calculateWeightOnTokenFromId(...args) {
  return moduleApi.calculateWeightOnTokenFromIdArr(...args);
}

/**
 * Calculate the variant encumbrance of an actor from a positional legacy call.
 * @param {...unknown} args Positional arguments forwarded to the public API.
 * @returns {Promise<object | undefined>}
 */
function calculateWeightOnActor(...args) {
  return moduleApi.calculateWeightOnActorArr(...args);
}

/**
 * Register native and positional actions on this client during init.
 * @returns {void}
 */
export function registerSocketHandlers() {
  moduleSocket.register("getStatus", getStatus, { authorize: allowActiveUser });
  moduleSocket.compat.register("getStatus", getStatus, { authorize: allowActiveUser });
  // The legacy socketlib actions were readable by any active user, so the positional
  // compatibility actions keep that policy instead of the GM-only default.
  moduleSocket.compat.register("calculateWeightOnActorFromId", calculateWeightOnActorFromId, {
    authorize: allowActiveUser,
  });
  moduleSocket.compat.register("calculateWeightOnTokenFromId", calculateWeightOnTokenFromId, {
    authorize: allowActiveUser,
  });
  moduleSocket.compat.register("calculateWeightOnActor", calculateWeightOnActor, { authorize: allowActiveUser });
}
