/**
 * Exercise the per-actor effect synchronization and the prepare-time variant values.
 * @module
 */

import assert from "node:assert/strict";
import test from "node:test";
import { MODULE_ID } from "../src/scripts/constants.js";
import { calculateEncumbranceThresholds } from "../src/scripts/lib/lib.js";
import { VariantEncumbranceDnd5eHelpers } from "../src/scripts/lib/variant-encumbrance-dnd5e-helpers.js";
import { VariantEncumbranceImpl } from "../src/scripts/variant-encumbrance-impl.js";

test("effect synchronization serializes the callbacks of one actor and keeps other actors free", async () => {
  const actor = { uuid: "Actor.one" };
  const otherActor = { uuid: "Actor.two" };
  const events = [];
  let releaseFirst;
  const firstGate = new Promise((resolve) => {
    releaseFirst = resolve;
  });

  const first = VariantEncumbranceDnd5eHelpers.runEffectSync(actor, async () => {
    events.push("first:start");
    await firstGate;
    events.push("first:end");
  });
  const second = VariantEncumbranceDnd5eHelpers.runEffectSync(actor, async () => {
    events.push("second:start");
  });
  const parallel = VariantEncumbranceDnd5eHelpers.runEffectSync(otherActor, async () => {
    events.push("other:start");
  });

  await parallel;
  assert.deepEqual(events, ["first:start", "other:start"]);
  releaseFirst();
  await Promise.all([first, second]);
  assert.deepEqual(events, ["first:start", "other:start", "first:end", "second:start"]);
});

test("a failing effect synchronization does not block the next one of the same actor", async () => {
  const actor = { id: "actor-failure" };
  const events = [];

  await assert.rejects(
    VariantEncumbranceDnd5eHelpers.runEffectSync(actor, async () => {
      events.push("failing");
      throw new Error("Effect synchronization failed");
    }),
    /Effect synchronization failed/,
  );
  await VariantEncumbranceDnd5eHelpers.runEffectSync(actor, async () => {
    events.push("recovered");
  });
  assert.deepEqual(events, ["failing", "recovered"]);
});

test("the prepare-time variant values need the enabled setting and the per-actor weight flag", (t) => {
  const previousGame = globalThis.game;
  const settings = { enabled: true, useVarianEncumbranceWithSpecificType: "character" };
  globalThis.game = {
    settings: {
      get(namespace, key) {
        assert.equal(namespace, MODULE_ID);
        return settings[key];
      },
    },
  };
  const calls = [];
  const originalCalculateEncumbrance = VariantEncumbranceImpl.calculateEncumbrance;
  VariantEncumbranceImpl.calculateEncumbrance = (...args) => {
    calls.push(args);
    return {};
  };
  t.after(() => {
    VariantEncumbranceImpl.calculateEncumbrance = originalCalculateEncumbrance;
    if (previousGame === undefined) delete globalThis.game;
    else globalThis.game = previousGame;
  });

  const items = { contents: [{ id: "item-1", type: "loot" }] };
  const flagReads = [];
  let weightFlag;
  const actor = {
    type: "character",
    system: { attributes: {} },
    items,
    getFlag(namespace, key) {
      flagReads.push([namespace, key]);
      return weightFlag;
    },
  };

  VariantEncumbranceImpl.applyVariantEncumbranceOnPrepare(undefined);
  VariantEncumbranceImpl.applyVariantEncumbranceOnPrepare({ type: "character" });
  VariantEncumbranceImpl.applyVariantEncumbranceOnPrepare(actor);
  assert.deepEqual(calls, []);
  assert.deepEqual(flagReads, [[MODULE_ID, "enabledwe"]]);

  weightFlag = true;
  settings.enabled = false;
  VariantEncumbranceImpl.applyVariantEncumbranceOnPrepare(actor);
  assert.deepEqual(calls, []);

  settings.enabled = true;
  settings.useVarianEncumbranceWithSpecificType = "vehicle";
  VariantEncumbranceImpl.applyVariantEncumbranceOnPrepare(actor);
  assert.deepEqual(calls, []);

  settings.useVarianEncumbranceWithSpecificType = "character";
  VariantEncumbranceImpl.applyVariantEncumbranceOnPrepare(actor);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], [actor, items.contents, false, false, true]);
});

/**
 * Build an actor carrying one enabled active effect with the supplied changes.
 * @param {object[]} changes The active effect changes
 * @returns {object} The actor stub read by the effect lookup
 */
function createThresholdActor(changes) {
  return {
    documentName: "Actor",
    effects: [{ disabled: false, system: { changes } }],
  };
}

/**
 * Compare the three thresholds allowing the floating point rounding of the ratios.
 * @param {object} actual The computed thresholds
 * @param {object} expected The expected thresholds
 * @returns {void}
 */
function assertThresholds(actual, expected) {
  for (const key of ["lightMax", "mediumMax", "heavyMax"]) {
    assert.ok(Math.abs(actual[key] - expected[key]) < 1e-9, `${key}: ${actual[key]} instead of ${expected[key]}`);
  }
}

test("the variant thresholds follow the DAE maximum and the encumbrance level keys", (t) => {
  const previousGame = globalThis.game;
  const previousRoll = globalThis.Roll;
  globalThis.game = { user: { isGM: true } };
  globalThis.Roll = { safeEval: (expression) => Number(expression) };
  t.after(() => {
    if (previousGame === undefined) delete globalThis.game;
    else globalThis.game = previousGame;
    if (previousRoll === undefined) delete globalThis.Roll;
    else globalThis.Roll = previousRoll;
  });

  const multipliers = { strengthScore: 16, lightMultiplier: 5, mediumMultiplier: 10, heavyMultiplier: 15 };
  const calculate = (changes, daeIntegration = true) =>
    calculateEncumbranceThresholds(createThresholdActor(changes), { ...multipliers, daeIntegration });

  assertThresholds(calculate([]), { lightMax: 80, mediumMax: 160, heavyMax: 240 });
  assertThresholds(calculate([{ key: "system.attributes.encumbrance.max", type: "add", value: "100", priority: 0 }]), {
    lightMax: 340 / 3,
    mediumMax: 680 / 3,
    heavyMax: 340,
  });
  assertThresholds(
    calculate([{ key: "system.attributes.encumbrance.thresholds.encumbered", type: "add", value: "50", priority: 0 }]),
    { lightMax: 130, mediumMax: 160, heavyMax: 240 },
  );
  assertThresholds(
    calculate([
      {
        key: "system.attributes.encumbrance.thresholds.heavilyEncumbered",
        type: "override",
        value: "200",
        priority: 0,
      },
    ]),
    { lightMax: 80, mediumMax: 200, heavyMax: 240 },
  );
  assertThresholds(calculate([{ key: "system.attributes.encumbrance", type: "add", value: "30", priority: 0 }]), {
    lightMax: 110,
    mediumMax: 160,
    heavyMax: 240,
  });
  assertThresholds(
    calculate([{ key: "system.attributes.encumbrance.heavily", type: "add", value: "40", priority: 0 }]),
    { lightMax: 80, mediumMax: 200, heavyMax: 240 },
  );
  assertThresholds(
    calculate([
      { key: "system.attributes.encumbrance.max", type: "add", value: "100", priority: 0 },
      { key: "system.attributes.encumbrance.thresholds.encumbered", type: "add", value: "50", priority: 0 },
    ]),
    { lightMax: 340 / 3 + 50, mediumMax: 680 / 3, heavyMax: 340 },
  );
  assertThresholds(
    calculate([
      { key: "system.attributes.encumbrance.thresholds.encumbered", type: "override", value: "120", priority: 0 },
      { key: "system.attributes.encumbrance", type: "override", value: "999", priority: 0 },
    ]),
    { lightMax: 120, mediumMax: 160, heavyMax: 240 },
  );
  assertThresholds(
    calculate([{ key: "system.attributes.encumbrance.max", type: "override", value: "300", priority: 0 }]),
    { lightMax: 100, mediumMax: 200, heavyMax: 300 },
  );
  assertThresholds(
    calculate([{ key: "system.attributes.encumbrance.max", type: "downgrade", value: "40", priority: 0 }]),
    { lightMax: 200 / 3, mediumMax: 400 / 3, heavyMax: 200 },
  );
  assertThresholds(
    calculate([{ key: "system.attributes.encumbrance.max", type: "multiply", value: "2", priority: 0 }]),
    { lightMax: 160, mediumMax: 320, heavyMax: 480 },
  );
  assertThresholds(
    calculate([
      { key: "system.attributes.encumbrance.thresholds.encumbered", type: "override", value: "120", priority: 0 },
    ]),
    { lightMax: 120, mediumMax: 160, heavyMax: 240 },
  );
  assertThresholds(
    calculate([{ key: "system.attributes.encumbrance.max", type: "add", value: "100", priority: 0 }], false),
    { lightMax: 80, mediumMax: 160, heavyMax: 240 },
  );
});
