/**
 * Edit the Active Effect changes of the encumbrance effects of one encumbrance system.
 * @module
 */

import { MODULE_ID, MODULE_PATH, translationKey } from "../constants.js";
import {
  EFFECT_CHANGE_TYPES,
  EFFECT_IDS,
  EFFECT_SETTING_KEYS,
  createDefaultEffectDefinitions,
  normalizeEffectDefinitions,
  readEffectDefinitions,
  validateEffectDefinitions,
} from "../lib/encumbrance-effect-definitions.js";
import { ENCUMBRANCE_SYSTEMS } from "../lib/encumbrance-rules.js";

// The settings registration imports this module during init, and the unit tests import the
// settings without Foundry, so the base classes are read with an inert fallback.
/** @type {any} */
const applicationApi = globalThis.foundry?.applications?.api;
const ApplicationV2 = applicationApi?.ApplicationV2 ?? class {};
const HandlebarsApplicationMixin = applicationApi?.HandlebarsApplicationMixin ?? ((Base) => class extends Base {});

/**
 * Read the change rows currently displayed in the dialog form.
 * The rows are read from the form controls so unsaved edits survive a re-render and are
 * validated before the settings are written.
 * @param {HTMLElement} element - the dialog root element
 * @returns {object} The changes of every effect, keyed by effect identifier
 */
function readChangesFromElement(element) {
  const collected = new Map(EFFECT_IDS.map((effectId) => [effectId, new Map()]));
  for (const input of element.querySelectorAll("[name^='effects.']")) {
    const match = /^effects\.([a-z_]+)\.changes\.(\d+)\.(\w+)$/.exec(input.name);
    if (!match) {
      continue;
    }
    const rows = collected.get(match[1]);
    if (!rows) {
      continue;
    }
    const index = Number(match[2]);
    const row = rows.get(index) ?? { key: "", type: EFFECT_CHANGE_TYPES[0], value: "" };
    row[match[3]] = input.value;
    rows.set(index, row);
  }
  const effects = {};
  for (const effectId of EFFECT_IDS) {
    effects[effectId] = {
      changes: [...collected.get(effectId).entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([, row]) => ({
          key: String(row.key ?? "").trim(),
          type: row.type,
          value: String(row.value ?? "").trim(),
        })),
    };
  }
  return effects;
}

/**
 * Build the change type options of one change row.
 * The selected attribute is precomputed because the Handlebars block helpers cannot be used
 * inside an HTML tag.
 * @param {string} selected - the change type selected by the row
 * @returns {object[]} The option entries
 */
function buildTypeOptions(selected) {
  return EFFECT_CHANGE_TYPES.map((type) => ({
    value: type,
    label: translationKey(`effects.type.${type}`),
    selectedAttr: type === selected ? "selected" : "",
  }));
}

/**
 * Format the validation errors of the effects editor as one operator message.
 * @param {object[]} errors - the validation errors
 * @returns {string} The localized message
 */
function formatEffectErrors(errors) {
  return errors
    .map((error) =>
      game.i18n.format(translationKey(`effects.error.${error.code}`), {
        effect: game.i18n.localize(translationKey(`rules.effect.${error.effect}`)),
        row: error.index + 1,
      }),
    )
    .join(" ");
}

/**
 * Build the settings menu hint of one effects system.
 * The text is resolved when the settings window renders, because the settings are registered
 * during init before the translations are loaded.
 * @param {string} system - the encumbrance system edited by the menu
 * @returns {string} The localized hint text
 */
export function buildEffectsMenuHint(system) {
  return game.i18n.localize(translationKey(`effects.menu.${system}.hint`));
}

/**
 * Edit the Active Effect changes of the encumbrance effects of one encumbrance system.
 * The dialog is shared by the three systems; the concrete class selects the system it edits.
 */
export class EncumbranceEffectsApplication extends HandlebarsApplicationMixin(ApplicationV2) {
  /** @type {string} */
  static SYSTEM = ENCUMBRANCE_SYSTEMS.STANDARD;

  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-encumbrance-effects`,
    classes: [MODULE_ID, "encumbrance-effects"],
    tag: "form",
    position: { width: 940, height: "auto" },
    window: { icon: "fa-solid fa-wand-magic-sparkles", resizable: true },
    form: {
      /** Validate and store the edited effect definitions. */
      handler: EncumbranceEffectsApplication.saveEffects,
      closeOnSubmit: false,
    },
    actions: {
      /** Append a change row to the clicked effect. */
      addChange: EncumbranceEffectsApplication.addChange,
      /** Remove the change row of the clicked button. */
      removeChange: EncumbranceEffectsApplication.removeChange,
      /** Restore the shipped defaults of the system. */
      resetEffects: EncumbranceEffectsApplication.resetEffects,
    },
  };

  static PARTS = {
    content: { template: `${MODULE_PATH}/templates/encumbrance-effects.hbs` },
  };

  /**
   * Prepare the change rows and the localized labels for the dialog template.
   * @param {Record<string, unknown>} options
   * @returns {Promise<object>}
   */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const system = this.constructor.SYSTEM;
    const stored = readEffectDefinitions(system);
    const source = this.effects ?? stored.effects;
    const labels = {
      key: translationKey("effects.column.key"),
      type: translationKey("effects.column.type"),
      value: translationKey("effects.column.value"),
      addChange: translationKey("effects.addChange"),
      removeChange: translationKey("effects.removeChange"),
      empty: translationKey("effects.empty"),
      save: translationKey("effects.save"),
      cancel: translationKey("effects.cancel"),
      reset: translationKey("effects.reset"),
    };
    const effects = EFFECT_IDS.map((effectId) => {
      const changes = Array.isArray(source?.[effectId]?.changes) ? source[effectId].changes : [];
      return {
        id: effectId,
        label: translationKey(`rules.effect.${effectId}`),
        labels,
        hasChanges: changes.length > 0,
        changes: changes.map((change, index) => ({
          index,
          effectId,
          key: change.key,
          value: change.value,
          labels,
          typeOptions: buildTypeOptions(change.type),
        })),
      };
    });
    return {
      ...context,
      system,
      effects,
      hint: translationKey(`effects.hint.${system}`),
      labels,
    };
  }

  /**
   * Validate and store the edited effect definitions of the system.
   * @param {SubmitEvent} event - the form submit event
   * @param {HTMLFormElement} form - the dialog form
   * @param {object} _formData - the submitted form data
   * @returns {Promise<void>}
   */
  static async saveEffects(event, form, _formData) {
    event.preventDefault();
    const system = this.constructor.SYSTEM;
    try {
      const definitions = normalizeEffectDefinitions({ version: 1, effects: readChangesFromElement(form) });
      const validation = validateEffectDefinitions(definitions);
      if (!validation.valid) {
        ui.notifications?.warn(formatEffectErrors(validation.errors));
        return;
      }
      await game.settings.set(MODULE_ID, EFFECT_SETTING_KEYS[system], definitions);
      ui.notifications?.info(game.i18n.localize(translationKey("effects.saved")));
      await this.close();
    } catch (error) {
      reportError("Saving the encumbrance effects", error);
    }
  }

  /**
   * Append an empty change row to one effect.
   * @param {Event} event - the button click event
   * @param {HTMLElement} target - the clicked button
   * @returns {Promise<void>}
   */
  static async addChange(event, target) {
    event.preventDefault();
    const effectId = target.dataset.effect;
    if (!EFFECT_IDS.includes(effectId)) {
      return;
    }
    const effects = readChangesFromElement(target.closest("form") ?? this.element);
    effects[effectId].changes.push({ key: "", type: EFFECT_CHANGE_TYPES[0], value: "0" });
    this.effects = effects;
    await this.render({ force: false });
  }

  /**
   * Remove one change row from an effect.
   * @param {Event} event - the button click event
   * @param {HTMLElement} target - the clicked button
   * @returns {Promise<void>}
   */
  static async removeChange(event, target) {
    event.preventDefault();
    const effectId = target.dataset.effect;
    const index = Number(target.dataset.index);
    if (!EFFECT_IDS.includes(effectId) || !Number.isFinite(index)) {
      return;
    }
    const effects = readChangesFromElement(target.closest("form") ?? this.element);
    const changes = effects[effectId]?.changes ?? [];
    if (index < 0 || index >= changes.length) {
      return;
    }
    changes.splice(index, 1);
    this.effects = effects;
    await this.render({ force: false });
  }

  /**
   * Restore the shipped effect definitions of the system in the dialog.
   * @param {Event} event - the button click event
   * @param {HTMLElement} _target - the clicked button
   * @returns {Promise<void>}
   */
  static async resetEffects(event, _target) {
    event.preventDefault();
    this.effects = createDefaultEffectDefinitions().effects;
    await this.render({ force: false });
  }
}

/** Edit the effects of the standard system. */
export class StandardEffectsApplication extends EncumbranceEffectsApplication {
  static SYSTEM = ENCUMBRANCE_SYSTEMS.STANDARD;
  static DEFAULT_OPTIONS = {
    ...EncumbranceEffectsApplication.DEFAULT_OPTIONS,
    id: `${MODULE_ID}-encumbrance-effects-standard`,
    window: {
      ...EncumbranceEffectsApplication.DEFAULT_OPTIONS.window,
      title: translationKey("effects.title.standard"),
    },
  };
}

/** Edit the effects of the bulk system. */
export class BulkEffectsApplication extends EncumbranceEffectsApplication {
  static SYSTEM = ENCUMBRANCE_SYSTEMS.BULK;
  static DEFAULT_OPTIONS = {
    ...EncumbranceEffectsApplication.DEFAULT_OPTIONS,
    id: `${MODULE_ID}-encumbrance-effects-bulk`,
    window: {
      ...EncumbranceEffectsApplication.DEFAULT_OPTIONS.window,
      title: translationKey("effects.title.bulk"),
    },
  };
}

/** Edit the effects of the custom system. */
export class CustomEffectsApplication extends EncumbranceEffectsApplication {
  static SYSTEM = ENCUMBRANCE_SYSTEMS.CUSTOM;
  static DEFAULT_OPTIONS = {
    ...EncumbranceEffectsApplication.DEFAULT_OPTIONS,
    id: `${MODULE_ID}-encumbrance-effects-custom`,
    window: {
      ...EncumbranceEffectsApplication.DEFAULT_OPTIONS.window,
      title: translationKey("effects.title.custom"),
    },
  };
}
