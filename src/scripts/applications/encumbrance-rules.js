/**
 * Edit the threshold rules of one encumbrance system.
 * @module
 */

import { MODULE_ID, MODULE_PATH, translationKey } from "../constants.js";
import {
  CUSTOM_BASES,
  ENCUMBRANCE_SYSTEMS,
  FORMULA_VARIABLES,
  RULES_SETTING_KEYS,
  THRESHOLD_EFFECTS,
  VALIDATION_CONTEXT,
  createDefaultRules,
  getCustomBase,
  normalizeRules,
  readRules,
  validateRules,
} from "../lib/encumbrance-rules.js";

// The settings registration imports this module during init, and the unit tests import the
// settings without Foundry, so the base classes are read with an inert fallback.
/** @type {any} */
const applicationApi = globalThis.foundry?.applications?.api;
const ApplicationV2 = applicationApi?.ApplicationV2 ?? class {};
const HandlebarsApplicationMixin = applicationApi?.HandlebarsApplicationMixin ?? ((Base) => class extends Base {});

/**
 * Read the threshold rows currently displayed in the dialog form.
 * The rows are read from the form controls so unsaved edits survive a re-render and are
 * validated before the settings are written.
 * @param {HTMLElement} element - the dialog root element
 * @returns {object[]} The rows in display order
 */
function readRowsFromElement(element) {
  const rows = new Map();
  for (const input of element.querySelectorAll("[name^='rows.']")) {
    const match = /^rows\.(\d+)\.(\w+)$/.exec(input.name);
    if (!match) {
      continue;
    }
    const index = Number(match[1]);
    const field = match[2];
    const row = rows.get(index) ?? {
      id: "",
      formula: "",
      speedDecrease: 0,
      effect: THRESHOLD_EFFECTS.ENCUMBERED,
      useCustomFormula: false,
    };
    row[field] = input.type === "checkbox" ? input.checked : input.value;
    rows.set(index, row);
  }
  return [...rows.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, row]) => ({
      id: String(row.id ?? "").trim(),
      formula: String(row.formula ?? "").trim(),
      speedDecrease: Number(row.speedDecrease ?? 0),
      effect: String(row.effect ?? THRESHOLD_EFFECTS.ENCUMBERED),
      useCustomFormula: row.useCustomFormula === true,
    }));
}

/**
 * Read the base system selected in the custom rules dialog.
 * @param {HTMLElement} element - the dialog root element
 * @returns {string} The selected base system
 */
function readBaseFromElement(element) {
  const value = element.querySelector("[name='base']")?.value;
  return value === CUSTOM_BASES.BULK ? CUSTOM_BASES.BULK : CUSTOM_BASES.STANDARD;
}

/**
 * Build the effect options of one threshold row.
 * The selected attribute is precomputed because the Handlebars block helpers cannot be used
 * inside an HTML tag.
 * @param {string} selected - the effect selected by the row
 * @returns {object[]} The option entries
 */
function buildEffectOptions(selected) {
  return Object.values(THRESHOLD_EFFECTS).map((effect) => ({
    value: effect,
    label: translationKey(`rules.effect.${effect}`),
    selectedAttr: effect === selected ? "selected" : "",
  }));
}

/**
 * Build the base system options of the custom rules dialog.
 * @param {string} selected - the selected base system
 * @returns {object[]} The option entries
 */
function buildBaseOptions(selected) {
  return Object.values(CUSTOM_BASES).map((base) => ({
    value: base,
    label: translationKey(`rules.system.${base}`),
    selectedAttr: base === selected ? "selected" : "",
  }));
}

/**
 * Format the validation errors of the rules editor as one operator message.
 * @param {object[]} errors - the validation errors
 * @returns {string} The localized message
 */
function formatRuleErrors(errors) {
  return errors
    .map((error) =>
      game.i18n.format(translationKey(`rules.error.${error.code}`), {
        row: error.index + 1,
        variables: (error.variables ?? []).map((name) => `@${name}`).join(", "),
      }),
    )
    .join(" ");
}

/**
 * Build the settings menu hint of one rules system, including the legend of the formula
 * variables. The text is resolved when the settings window renders, because the settings
 * are registered during init before the translations are loaded.
 * @param {string} system - the encumbrance system edited by the menu
 * @returns {string} The localized hint text
 */
export function buildRulesMenuHint(system) {
  const intro = game.i18n.localize(translationKey(`rules.menu.${system}.hint`));
  const label = game.i18n.localize(translationKey("rules.variables"));
  const legend = FORMULA_VARIABLES.map(
    (name) => `@${name} = ${game.i18n.localize(translationKey(`rules.variable.${name}`))}`,
  ).join("; ");
  return `${intro} ${label} ${legend}`;
}

/**
 * Edit the threshold rows of one encumbrance system.
 * The dialog is shared by the three systems; the concrete class selects the system it edits.
 */
export class EncumbranceRulesApplication extends HandlebarsApplicationMixin(ApplicationV2) {
  /** @type {string} */
  static SYSTEM = ENCUMBRANCE_SYSTEMS.STANDARD;

  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-encumbrance-rules`,
    classes: [MODULE_ID, "encumbrance-rules"],
    tag: "form",
    position: { width: 940, height: "auto" },
    window: { icon: "fa-solid fa-scale-balanced", resizable: true },
    form: {
      /** Validate and store the edited rules. */
      handler: EncumbranceRulesApplication.saveRules,
      closeOnSubmit: false,
    },
    actions: {
      /** Append a threshold row. */
      addRow: EncumbranceRulesApplication.addRow,
      /** Remove the threshold row of the clicked button. */
      removeRow: EncumbranceRulesApplication.removeRow,
      /** Restore the shipped defaults of the system. */
      resetRules: EncumbranceRulesApplication.resetRules,
    },
  };

  static PARTS = {
    content: { template: `${MODULE_PATH}/templates/encumbrance-rules.hbs` },
  };

  /**
   * Prepare the threshold rows and the localized labels for the dialog template.
   * @param {Record<string, unknown>} options
   * @returns {Promise<object>}
   */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const system = this.constructor.SYSTEM;
    const stored = readRules(system);
    const sourceRows = this.rows ?? stored.thresholds;
    const base = this.base ?? getCustomBase(stored);
    const rows = sourceRows.map((row, index) => ({
      index,
      id: row.id,
      formula: row.formula,
      speedDecrease: row.speedDecrease,
      effect: row.effect,
      useCustomFormula: row.useCustomFormula === true,
      checkedAttr: row.useCustomFormula === true ? "checked" : "",
      isLast: index === sourceRows.length - 1,
      effectDisabledAttr: index === sourceRows.length - 1 ? "disabled" : "",
      removeDisabledAttr: sourceRows.length > 1 ? "" : "disabled",
      effectOptions: buildEffectOptions(row.effect),
    }));
    return {
      ...context,
      system,
      isCustom: system === ENCUMBRANCE_SYSTEMS.CUSTOM,
      base,
      bases: buildBaseOptions(base),
      rows,
      hint: translationKey(`rules.hint.${system}`),
      variablesLabel: translationKey("rules.variables"),
      variables: FORMULA_VARIABLES.map((name) => ({
        name: `@${name}`,
        description: translationKey(`rules.variable.${name}`),
      })),
      labels: {
        threshold: translationKey("rules.column.threshold"),
        formula: translationKey("rules.column.formula"),
        speed: translationKey("rules.column.speed"),
        effect: translationKey("rules.column.effect"),
        base: translationKey("rules.base"),
        useCustomFormula: translationKey("rules.useCustomFormula"),
        addRow: translationKey("rules.addRow"),
        removeRow: translationKey("rules.removeRow"),
        save: translationKey("rules.save"),
        cancel: translationKey("rules.cancel"),
        reset: translationKey("rules.reset"),
      },
    };
  }

  /**
   * Validate and store the edited rules of the system.
   * @param {SubmitEvent} event - the form submit event
   * @param {HTMLFormElement} form - the dialog form
   * @param {object} _formData - the submitted form data
   * @returns {Promise<void>}
   */
  static async saveRules(event, form, _formData) {
    event.preventDefault();
    const system = this.constructor.SYSTEM;
    try {
      const rules = { version: 1, thresholds: readRowsFromElement(form) };
      if (system === ENCUMBRANCE_SYSTEMS.CUSTOM) {
        rules.base = readBaseFromElement(form);
      }
      const normalized = normalizeRules(rules, createDefaultRules(system), system);
      const validation = validateRules(normalized, VALIDATION_CONTEXT);
      if (!validation.valid) {
        ui.notifications?.warn(formatRuleErrors(validation.errors));
        return;
      }
      await game.settings.set(MODULE_ID, RULES_SETTING_KEYS[system], normalized);
      ui.notifications?.info(game.i18n.localize(translationKey("rules.saved")));
      await this.close();
    } catch (error) {
      reportError("Saving the encumbrance rules", error);
    }
  }

  /**
   * Append a threshold row to the edited rules.
   * The new row becomes the overburdened tier, so the previous last row stops being one.
   * @param {Event} event - the button click event
   * @param {HTMLElement} target - the clicked button
   * @returns {Promise<void>}
   */
  static async addRow(event, target) {
    event.preventDefault();
    const rows = readRowsFromElement(target.closest("form") ?? this.element);
    if (rows.length) {
      rows[rows.length - 1].effect = THRESHOLD_EFFECTS.ENCUMBERED;
    }
    const last = rows[rows.length - 1];
    rows.push({
      id: `tier-${rows.length + 1}`,
      formula: last?.formula ?? "",
      speedDecrease: last?.speedDecrease ?? 0,
      effect: THRESHOLD_EFFECTS.OVERBURDENED,
      useCustomFormula: false,
    });
    this.rows = rows;
    await this.render({ force: false });
  }

  /**
   * Remove one threshold row from the edited rules.
   * The last remaining row keeps the overburdened effect required by the rules.
   * @param {Event} event - the button click event
   * @param {HTMLElement} target - the clicked button
   * @returns {Promise<void>}
   */
  static async removeRow(event, target) {
    event.preventDefault();
    const index = Number(target.dataset.index);
    const rows = readRowsFromElement(target.closest("form") ?? this.element);
    if (!Number.isFinite(index) || rows.length <= 1) {
      return;
    }
    rows.splice(index, 1);
    rows[rows.length - 1].effect = THRESHOLD_EFFECTS.OVERBURDENED;
    this.rows = rows;
    await this.render({ force: false });
  }

  /**
   * Restore the shipped defaults of the system in the dialog.
   * @param {Event} event - the button click event
   * @param {HTMLElement} _target - the clicked button
   * @returns {Promise<void>}
   */
  static async resetRules(event, _target) {
    event.preventDefault();
    const system = this.constructor.SYSTEM;
    const defaults = createDefaultRules(system);
    this.rows = defaults.thresholds;
    this.base = getCustomBase(defaults);
    await this.render({ force: false });
  }
}

/** Edit the thresholds of the standard system. */
export class StandardRulesApplication extends EncumbranceRulesApplication {
  static SYSTEM = ENCUMBRANCE_SYSTEMS.STANDARD;
  static DEFAULT_OPTIONS = {
    ...EncumbranceRulesApplication.DEFAULT_OPTIONS,
    id: `${MODULE_ID}-encumbrance-rules-standard`,
    window: {
      ...EncumbranceRulesApplication.DEFAULT_OPTIONS.window,
      title: translationKey("rules.title.standard"),
    },
  };
}

/** Edit the thresholds of the bulk system. */
export class BulkRulesApplication extends EncumbranceRulesApplication {
  static SYSTEM = ENCUMBRANCE_SYSTEMS.BULK;
  static DEFAULT_OPTIONS = {
    ...EncumbranceRulesApplication.DEFAULT_OPTIONS,
    id: `${MODULE_ID}-encumbrance-rules-bulk`,
    window: {
      ...EncumbranceRulesApplication.DEFAULT_OPTIONS.window,
      title: translationKey("rules.title.bulk"),
    },
  };
}

/** Edit the thresholds of the custom system. */
export class CustomRulesApplication extends EncumbranceRulesApplication {
  static SYSTEM = ENCUMBRANCE_SYSTEMS.CUSTOM;
  static DEFAULT_OPTIONS = {
    ...EncumbranceRulesApplication.DEFAULT_OPTIONS,
    id: `${MODULE_ID}-encumbrance-rules-custom`,
    window: {
      ...EncumbranceRulesApplication.DEFAULT_OPTIONS.window,
      title: translationKey("rules.title.custom"),
    },
  };
}
