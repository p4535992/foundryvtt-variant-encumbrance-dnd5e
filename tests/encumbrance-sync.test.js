/**
 * Exercise the per-actor effect synchronization and the prepare-time variant values.
 * @module
 */

import assert from "node:assert/strict";
import test from "node:test";
import { MODULE_ID } from "../src/scripts/constants.js";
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
