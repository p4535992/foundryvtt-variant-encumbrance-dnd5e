/**
 * Exercise the dominant system resolution of the encumbrance active effect.
 * @module
 */

import assert from "node:assert/strict";
import test from "node:test";
import { MODULE_ID } from "../src/scripts/constants.js";
import {
  isDominantEncumbranceSystem,
  isForeignSystemEffect,
  readSystemTier,
  resolveActorDominantSystem,
} from "../src/scripts/encumbrance-effects.js";

/**
 * Install the world settings read by the dominant system resolution.
 * @param {object} t The node:test context
 * @param {object} settings The setting values
 * @returns {void}
 */
function installSettings(t, settings) {
  const previous = globalThis.game;
  globalThis.game = {
    settings: {
      get(namespace, key) {
        assert.equal(namespace, MODULE_ID);
        return settings[key];
      },
    },
  };
  t.after(() => {
    if (previous === undefined) delete globalThis.game;
    else globalThis.game = previous;
  });
}

/**
 * Build an actor stub exposing the per-system encumbrance data flags.
 * @param {object} flags The actor flags
 * @returns {object} The actor stub
 */
function createActor(flags) {
  return {
    getFlag(namespace, key) {
      assert.equal(namespace, MODULE_ID);
      return flags[key];
    },
  };
}

test("the tier of a system is read from its own actor flag", () => {
  const actor = createActor({ data: { encumbranceTier: 2 }, bulk: { encumbranceTier: 1 }, custom_base: {} });
  assert.equal(readSystemTier(actor, "standard"), 2);
  assert.equal(readSystemTier(actor, "bulk"), 1);
  assert.equal(readSystemTier(actor, "custom"), 0);
  assert.equal(readSystemTier(actor, "unknown"), 0);
  assert.equal(readSystemTier({}, "standard"), 0);
});

test("the dominant system is the worst effect reached by the active systems", (t) => {
  installSettings(t, { enabled: true, enableBulkSystem: true, dominantEncumbranceSystem: "standard" });
  const actor = createActor({ data: { encumbranceTier: 1 }, bulk: { encumbranceTier: 2 } });
  const resolution = resolveActorDominantSystem(actor);
  assert.equal(resolution.dominant, "bulk");
  assert.deepEqual(resolution.tiers, { standard: 1, bulk: 2 });
  assert.deepEqual(resolution.effects, { standard: "encumbered", bulk: "overburdened" });
  assert.equal(isDominantEncumbranceSystem(actor, "bulk"), true);
  assert.equal(isDominantEncumbranceSystem(actor, "standard"), false);
});

test("the preferred system breaks a tie and a disabled preference falls back to the chain", (t) => {
  const actor = createActor({ data: { encumbranceTier: 2 }, bulk: { encumbranceTier: 1 } });
  installSettings(t, { enabled: true, enableBulkSystem: true, dominantEncumbranceSystem: "standard" });
  assert.equal(resolveActorDominantSystem(actor).dominant, "standard");
  globalThis.game.settings.get = (namespace, key) => {
    assert.equal(namespace, MODULE_ID);
    return { enabled: true, enableBulkSystem: true, dominantEncumbranceSystem: "bulk" }[key];
  };
  assert.equal(resolveActorDominantSystem(actor).dominant, "bulk");
  globalThis.game.settings.get = (namespace, key) => {
    assert.equal(namespace, MODULE_ID);
    return { enabled: true, enableBulkSystem: true, dominantEncumbranceSystem: "custom" }[key];
  };
  assert.equal(resolveActorDominantSystem(actor).dominant, "standard");
});

test("no active system leaves the actor without a dominant system", (t) => {
  installSettings(t, { dominantEncumbranceSystem: "standard" });
  const actor = createActor({ data: { encumbranceTier: 3 } });
  const resolution = resolveActorDominantSystem(actor);
  assert.equal(resolution.dominant, null);
  assert.deepEqual(resolution.tiers, {});
  assert.equal(isDominantEncumbranceSystem(actor, "standard"), false);
});

test("an effect created by another system is recognized as stale", (t) => {
  const previous = globalThis.foundry;
  globalThis.foundry = {
    utils: {
      getProperty(object, path) {
        return path.split(".").reduce((value, key) => value?.[key], object);
      },
    },
  };
  t.after(() => {
    if (previous === undefined) delete globalThis.foundry;
    else globalThis.foundry = previous;
  });
  const standardEffect = { flags: { [MODULE_ID]: { tier: 1, system: "standard" } } };
  const bulkEffect = { flags: { [MODULE_ID]: { tier: 1, system: "bulk" } } };
  const unownedEffect = { flags: { [MODULE_ID]: { tier: 1 } } };
  assert.equal(isForeignSystemEffect(standardEffect, "custom"), true);
  assert.equal(isForeignSystemEffect(standardEffect, "standard"), false);
  assert.equal(isForeignSystemEffect(bulkEffect, "bulk"), false);
  assert.equal(isForeignSystemEffect(unownedEffect, "standard"), false);
  assert.equal(isForeignSystemEffect({}, "standard"), false);
});
