/**
 * Exercise the configurable Active Effect changes of the encumbrance effects.
 * @module
 */

import assert from "node:assert/strict";
import test from "node:test";
import { MODULE_ID } from "../src/scripts/constants.js";
import {
  EFFECT_CHANGE_TYPES,
  EFFECT_IDS,
  EFFECT_SETTING_KEYS,
  createDefaultEffectDefinitions,
  defaultEffectChanges,
  normalizeEffectDefinitions,
  readEffectChanges,
  readEffectDefinitions,
  validateEffectDefinitions,
} from "../src/scripts/lib/encumbrance-effect-definitions.js";
import { ENCUMBRANCE_SYSTEMS, THRESHOLD_EFFECTS } from "../src/scripts/lib/encumbrance-rules.js";

/**
 * Install the world settings read by the effect definitions.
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

test("the shipped effects carry the MidiQOL disadvantage changes of the two heavier tiers", () => {
  const definitions = createDefaultEffectDefinitions();
  assert.deepEqual(Object.keys(definitions.effects), EFFECT_IDS);
  assert.deepEqual(definitions.effects[THRESHOLD_EFFECTS.ENCUMBERED].changes, []);
  for (const effectId of [THRESHOLD_EFFECTS.HEAVILY_ENCUMBERED, THRESHOLD_EFFECTS.OVERBURDENED]) {
    const changes = definitions.effects[effectId].changes;
    assert.equal(changes.length, 9);
    assert.equal(changes[0].key, "flags.midi-qol.disadvantage.attack.str");
    assert.ok(changes.every((change) => change.type === "custom" && change.value === "1"));
  }
  assert.deepEqual(defaultEffectChanges(THRESHOLD_EFFECTS.ENCUMBERED), []);
});

test("the normalization fills the missing effects and keeps an emptied change list", () => {
  const fallback = createDefaultEffectDefinitions();
  const normalized = normalizeEffectDefinitions(
    {
      version: 1,
      effects: {
        encumbered: {
          changes: [
            { key: " system.attributes.ac.bonus ", type: "add", value: -2 },
            "not a change",
            { type: "add", value: "1" },
          ],
        },
        overburdened: { changes: [] },
        unknown: { changes: [{ key: "system.attributes.hp.max", type: "add", value: "1" }] },
      },
    },
    fallback,
  );
  assert.deepEqual(normalized.effects.encumbered.changes, [
    { key: " system.attributes.ac.bonus ", type: "add", value: "-2" },
    { key: "", type: "add", value: "1" },
  ]);
  assert.deepEqual(normalized.effects.overburdened.changes, []);
  assert.deepEqual(normalized.effects.heavily_encumbered.changes, fallback.effects.heavily_encumbered.changes);
  assert.deepEqual(Object.keys(normalized.effects), EFFECT_IDS);
  assert.deepEqual(normalizeEffectDefinitions(undefined, fallback), fallback);
});

test("the validation reports an empty key and an unknown change type", () => {
  assert.equal(validateEffectDefinitions(createDefaultEffectDefinitions()).valid, true);
  const validation = validateEffectDefinitions({
    version: 1,
    effects: {
      encumbered: { changes: [{ key: "  ", type: "add", value: "1" }] },
      heavily_encumbered: { changes: [{ key: "system.attributes.ac.bonus", type: "sum", value: "1" }] },
      overburdened: { changes: [{ key: "system.attributes.hp.max", type: EFFECT_CHANGE_TYPES[0], value: "1" }] },
    },
  });
  assert.equal(validation.valid, false);
  assert.deepEqual(validation.errors, [
    { code: "emptyKey", effect: THRESHOLD_EFFECTS.ENCUMBERED, index: 0 },
    { code: "invalidType", effect: THRESHOLD_EFFECTS.HEAVILY_ENCUMBERED, index: 0 },
  ]);
});

test("the stored definition is read per system and handed out as a copy", (t) => {
  const stored = {
    version: 1,
    effects: {
      encumbered: { changes: [{ key: "system.attributes.ac.bonus", type: "add", value: "-2" }] },
      heavily_encumbered: { changes: [] },
      overburdened: { changes: [{ key: "system.attributes.hp.max", type: "override", value: "0" }] },
    },
  };
  installSettings(t, {
    [EFFECT_SETTING_KEYS.standard]: stored,
    [EFFECT_SETTING_KEYS.bulk]: undefined,
    [EFFECT_SETTING_KEYS.custom]: stored,
  });
  const changes = readEffectChanges(ENCUMBRANCE_SYSTEMS.STANDARD, THRESHOLD_EFFECTS.ENCUMBERED);
  assert.deepEqual(changes, [{ key: "system.attributes.ac.bonus", type: "add", value: "-2" }]);
  changes.push({ key: "system.attributes.movement.walk", type: "add", value: "-10" });
  assert.equal(stored.effects.encumbered.changes.length, 1);
  assert.deepEqual(readEffectChanges(ENCUMBRANCE_SYSTEMS.STANDARD, THRESHOLD_EFFECTS.HEAVILY_ENCUMBERED), []);
  assert.deepEqual(readEffectChanges(ENCUMBRANCE_SYSTEMS.STANDARD, "unknown"), []);
  assert.deepEqual(
    readEffectChanges(ENCUMBRANCE_SYSTEMS.BULK, THRESHOLD_EFFECTS.OVERBURDENED),
    defaultEffectChanges(THRESHOLD_EFFECTS.OVERBURDENED),
  );
  assert.deepEqual(
    readEffectDefinitions(ENCUMBRANCE_SYSTEMS.CUSTOM).effects.overburdened.changes,
    stored.effects.overburdened.changes,
  );
  assert.deepEqual(readEffectDefinitions("unknown"), createDefaultEffectDefinitions());
});
