import { VariantEncumbranceImpl } from "./variant-encumbrance-impl.js";
import { EncumbranceMode, EncumbranceFlags, ENCUMBRANCE_TIERS } from "./variant-encumbrance-models.js";
import {
  getBulkLabel,
  getItemBulk,
  getItemQuantity,
  getItemWeight,
  getWeightLabel,
  labelEncumbranceMeter,
} from "./lib/lib.js";
import CONSTANTS from "./constants.js";
import { VariantEncumbranceBulkImpl } from "./variant-encumbrance-bulk-impl.js";
import { VariantEncumbranceCustomImpl } from "./variant-encumbrance-custom-impl.js";
import { VariantEncumbranceDnd5eHelpers } from "./lib/variant-encumbrance-dnd5e-helpers.js";
import Logger from "./lib/logger-utility.js";
import { registerWrapper } from "./wrappers.js";
import { readActiveSystems } from "./lib/encumbrance-rules.js";

/**
 * Check whether at least one encumbrance system is enabled.
 * When every system is disabled the module leaves the native dnd5e encumbrance untouched.
 * @returns {boolean} True when the module must apply its encumbrance rules
 */
function hasActiveEncumbranceSystem() {
  return readActiveSystems().length > 0;
}

export let ENCUMBRANCE_STATE = {
  UNENCUMBERED: "", // "Unencumbered",
  ENCUMBERED: "", // "Encumbered",
  HEAVILY_ENCUMBERED: "", // "Heavily Encumbered",
  OVERBURDENED: "", // "Overburdened"
};

export let invPlusActive = false;
export let itemContainerActive = false;
export let dfredsConvenientEffectsActive = false;
export let invMidiQol = false;
export let dfQualityLifeActive = false;
export let daeActive = false;
export let backPackManagerActive = false;

/** In-flight per-actor flag synchronization, shared by the concurrent sheet render hooks. */
const pendingFlagSync = new Map();

/** Per-actor variant encumbrance switch states for the weight system. */
const ACTOR_HEADER_STATES = [
  { effects: true, weight: true, label: "label.enableVEAndWEOnSpecificActor", icon: "fas fa-weight-hanging" },
  { effects: false, weight: true, label: "label.enableWEOnSpecificActor", icon: "fas fa-balance-scale-right" },
  { effects: false, weight: false, label: "label.disableVEAndWEOnSpecificActor", icon: "fas fa-feather" },
];

/** Per-actor variant encumbrance switch states for the bulk system. */
const ACTOR_HEADER_STATES_BULK = [
  { effects: true, weight: true, label: "label.enableVEAndWEBulkOnSpecificActor", icon: "fas fa-bold" },
  { effects: false, weight: true, label: "label.enableWEBulkOnSpecificActor", icon: "fas fa-balance-scale-left" },
  { effects: false, weight: false, label: "label.disableVEAndWEBulkOnSpecificActor", icon: "fas fa-feather-alt" },
];

/** Per-actor variant encumbrance switch states for the custom system. */
const ACTOR_HEADER_STATES_CUSTOM = [
  { effects: true, weight: true, label: "label.enableVEAndWECustomOnSpecificActor", icon: "fas fa-sliders-h" },
  { effects: false, weight: true, label: "label.enableWECustomOnSpecificActor", icon: "fas fa-sliders" },
  { effects: false, weight: false, label: "label.disableVEAndWECustomOnSpecificActor", icon: "fas fa-feather" },
];

/**
 * Read the switch state of one actor, treating a missing flag as enabled.
 * @param {object} actorEntity - the actor to inspect
 * @param {string} effectsFlag - the flag storing the active effects switch
 * @param {string} weightFlag - the flag storing the weight switch
 * @returns {number} The index of the current state
 */
function readActorHeaderStateIndex(actorEntity, effectsFlag, weightFlag) {
  const effects = actorEntity.getFlag(CONSTANTS.MODULE_ID, effectsFlag) !== false;
  const weight = actorEntity.getFlag(CONSTANTS.MODULE_ID, weightFlag) !== false;
  if (effects) {
    return 0;
  }
  return weight ? 1 : 2;
}

/**
 * Build one ApplicationV2 header control cycling the variant encumbrance switches of an actor.
 * @param {object} actorEntity - the actor shown by the sheet
 * @param {object} options - the switch flags, the states and the apply callback
 * @param {string[]} options.flags - the effects and weight flag names
 * @param {object[]} options.states - the ordered switch states
 * @param {(effects: boolean, weight: boolean) => Promise<void>} options.apply - the switch handler
 * @param {boolean} options.removeLabel - whether the control label is hidden
 * @returns {object} The header control entry
 */
function buildActorHeaderControl(actorEntity, { flags, states, apply, removeLabel }) {
  const [effectsFlag, weightFlag] = flags;
  let index = readActorHeaderStateIndex(actorEntity, effectsFlag, weightFlag);
  const describe = (state) => ({
    icon: state.icon,
    label: removeLabel ? "" : Logger.i18n(`${CONSTANTS.MODULE_ID}.${state.label}`),
  });
  const control = {
    ...describe(states[index]),
    onClick: async () => {
      index = (index + 1) % states.length;
      const state = states[index];
      await actorEntity.setFlag(CONSTANTS.MODULE_ID, effectsFlag, state.effects);
      await actorEntity.setFlag(CONSTANTS.MODULE_ID, weightFlag, state.weight);
      await apply(state.effects, state.weight);
      Object.assign(control, describe(state));
    },
  };
  return control;
}

/**
 * Build the item change payload inspected by the encumbrance update detection.
 * The module flags stored on the item are excluded so an item carrying them is still
 * recognized as a weight change when the document is created or deleted.
 * @param {object} itemData - the item data read from the document
 * @returns {object} The minimal item payload describing the change
 */
function readItemUpdateData(itemData) {
  return { type: itemData.type, system: itemData.system };
}

/**
 * Create or remove the per-actor variant encumbrance flags according to the module settings.
 * Foundry 14 no longer calls the legacy header hook that used to prepare these flags, so the
 * actor creation hook, the ApplicationV2 actor sheet render hooks and the ready sweep do it.
 * The in-flight synchronization is shared per actor because a sheet render fires both the
 * dnd5e and the generic ApplicationV2 hook.
 * @param {object} actorEntity - the actor shown by the sheet
 * @returns {Promise<void>} A promise resolved once the flags are synchronized
 */
async function syncActorEncumbranceFlags(actorEntity) {
  if (!game.user?.isGM || !VariantEncumbranceDnd5eHelpers.isEnabledActorType(actorEntity)) {
    return;
  }
  const actorKey = actorEntity.uuid ?? actorEntity.id;
  const pending = pendingFlagSync.get(actorKey);
  if (pending) {
    return pending;
  }
  const synchronization = (async () => {
    const enableOnSpecificActor = game.settings.get(CONSTANTS.MODULE_ID, "enableVarianEncumbranceOnSpecificActor");
    const flagGroups = [];
    if (game.settings.get(CONSTANTS.MODULE_ID, "enabled")) {
      flagGroups.push([EncumbranceFlags.ENABLED_AE, EncumbranceFlags.ENABLED_WE]);
    }
    if (game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem")) {
      flagGroups.push([EncumbranceFlags.ENABLED_AE_BULK, EncumbranceFlags.ENABLED_WE_BULK]);
    }
    if (game.settings.get(CONSTANTS.MODULE_ID, "enableCustomSystem")) {
      flagGroups.push([EncumbranceFlags.ENABLED_AE_CUSTOM, EncumbranceFlags.ENABLED_WE_CUSTOM]);
    }
    for (const group of flagGroups) {
      for (const flag of group) {
        const hasFlag = foundry.utils.hasProperty(actorEntity, `flags.${CONSTANTS.MODULE_ID}.${flag}`);
        if (enableOnSpecificActor && !hasFlag) {
          await actorEntity.setFlag(CONSTANTS.MODULE_ID, flag, true);
        } else if (!enableOnSpecificActor && hasFlag) {
          await actorEntity.unsetFlag(CONSTANTS.MODULE_ID, flag);
        }
      }
    }
  })();
  pendingFlagSync.set(actorKey, synchronization);
  try {
    await synchronization;
  } finally {
    pendingFlagSync.delete(actorKey);
  }
}

/**
 * Prepare the per-actor variant encumbrance flags of the actors already in the world.
 * The sheet render hooks only prepare the flags of the actor they show, so this sweep
 * covers the actors whose sheet was never rendered. A failure on one actor is logged
 * and does not stop the remaining actors.
 * @returns {Promise<void>} A promise resolved once every actor is synchronized
 */
async function prepareWorldActorFlags() {
  for (const actorEntity of game.actors?.contents ?? []) {
    try {
      await syncActorEncumbranceFlags(actorEntity);
    } catch (error) {
      Logger.warn(`prepareWorldActorFlags | ${error?.message ?? error}`);
    }
  }
}

/**
 * Detect the actor update that turns on the per-actor bulk weight switch.
 * @param {object} update - the actor update payload
 * @returns {boolean} True when the update enables the bulk weight calculation
 */
function isBulkWeightEnabled(update) {
  if (!game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem")) {
    return false;
  }
  return foundry.utils.getProperty(update, `flags.${CONSTANTS.MODULE_ID}.${EncumbranceFlags.ENABLED_WE_BULK}`) === true;
}

/**
 * Detect the actor update that turns on the per-actor custom weight switch.
 * @param {object} update - the actor update payload
 * @returns {boolean} True when the update enables the custom weight calculation
 */
function isCustomWeightEnabled(update) {
  if (!game.settings.get(CONSTANTS.MODULE_ID, "enableCustomSystem")) {
    return false;
  }
  return (
    foundry.utils.getProperty(update, `flags.${CONSTANTS.MODULE_ID}.${EncumbranceFlags.ENABLED_WE_CUSTOM}`) === true
  );
}

/**
 * Build the ApplicationV2 header controls toggling the variant encumbrance of one actor.
 * @param {object} actorEntity - the actor shown by the sheet
 * @returns {object[]} The header control entries to add
 */
function buildActorHeaderControls(actorEntity) {
  const controls = [];
  if (!actorEntity || !VariantEncumbranceDnd5eHelpers.isEnabledActorType(actorEntity)) {
    return controls;
  }
  if (!game.settings.get(CONSTANTS.MODULE_ID, "enableVarianEncumbranceOnSpecificActor") || !game.user?.isGM) {
    return controls;
  }
  const removeLabel = game.settings.get(CONSTANTS.MODULE_ID, "removeLabelButtonsSheetHeader");

  if (game.settings.get(CONSTANTS.MODULE_ID, "enabled")) {
    controls.push(
      buildActorHeaderControl(actorEntity, {
        flags: [EncumbranceFlags.ENABLED_AE, EncumbranceFlags.ENABLED_WE],
        states: ACTOR_HEADER_STATES,
        removeLabel,
        apply: async (effects, weight) => {
          if (effects && weight) {
            await VariantEncumbranceImpl.updateEncumbrance(actorEntity, undefined, true, EncumbranceMode.UPDATE);
          } else if (!effects) {
            await VariantEncumbranceImpl.manageActiveEffect(actorEntity, ENCUMBRANCE_TIERS.NONE);
            if (weight) {
              await VariantEncumbranceImpl.updateEncumbrance(actorEntity, undefined, false, EncumbranceMode.UPDATE);
            }
          } else if (weight) {
            await VariantEncumbranceImpl.updateEncumbrance(actorEntity, undefined, false, EncumbranceMode.UPDATE);
          }
        },
      }),
    );
  }

  if (game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem")) {
    controls.push(
      buildActorHeaderControl(actorEntity, {
        flags: [EncumbranceFlags.ENABLED_AE_BULK, EncumbranceFlags.ENABLED_WE_BULK],
        states: ACTOR_HEADER_STATES_BULK,
        removeLabel,
        apply: async (effects, weight) => {
          if (effects && weight) {
            await VariantEncumbranceBulkImpl.updateEncumbrance(actorEntity, undefined, true, EncumbranceMode.UPDATE);
          } else if (!effects) {
            await VariantEncumbranceBulkImpl.manageActiveEffect(actorEntity, ENCUMBRANCE_TIERS.NONE);
            if (weight) {
              await VariantEncumbranceBulkImpl.updateEncumbrance(actorEntity, undefined, false, EncumbranceMode.UPDATE);
            }
          } else if (weight) {
            await VariantEncumbranceBulkImpl.updateEncumbrance(actorEntity, undefined, false, EncumbranceMode.UPDATE);
          }
        },
      }),
    );
  }

  if (game.settings.get(CONSTANTS.MODULE_ID, "enableCustomSystem")) {
    controls.push(
      buildActorHeaderControl(actorEntity, {
        flags: [EncumbranceFlags.ENABLED_AE_CUSTOM, EncumbranceFlags.ENABLED_WE_CUSTOM],
        states: ACTOR_HEADER_STATES_CUSTOM,
        removeLabel,
        apply: async (effects, weight) => {
          if (effects && weight) {
            await VariantEncumbranceCustomImpl.updateEncumbrance(actorEntity, undefined, true, EncumbranceMode.UPDATE);
          } else if (!effects) {
            await VariantEncumbranceCustomImpl.manageActiveEffect(actorEntity, ENCUMBRANCE_TIERS.NONE);
            if (weight) {
              await VariantEncumbranceCustomImpl.updateEncumbrance(
                actorEntity,
                undefined,
                false,
                EncumbranceMode.UPDATE,
              );
            }
          } else if (weight) {
            await VariantEncumbranceCustomImpl.updateEncumbrance(actorEntity, undefined, false, EncumbranceMode.UPDATE);
          }
        },
      }),
    );
  }
  return controls;
}

/**
 * Register the module hooks executed during the Foundry initialization phase.
 * @returns {void} Nothing
 */
export const initHooks = () => {
  // Logger.warn("Init Hooks processing");

  // The native dnd5e thresholds are only aligned when the Standard system is enabled, so
  // disabling every system leaves the native encumbrance rule untouched.
  if (game.settings.get(CONSTANTS.MODULE_ID, "enabled")) {
    CONFIG.DND5E.encumbrance.threshold.maximum.imperial =
      game.settings.get(CONSTANTS.MODULE_ID, "strengthMultiplier") ?? 15;

    if (game.settings.get(CONSTANTS.MODULE_ID, "fakeMetricSystem")) {
      CONFIG.DND5E.encumbrance.threshold.maximum.metric =
        game.settings.get(CONSTANTS.MODULE_ID, "strengthMultiplier") ?? 15;
    } else {
      CONFIG.DND5E.encumbrance.threshold.maximum.metric =
        game.settings.get(CONSTANTS.MODULE_ID, "strengthMultiplierMetric") ?? 7.5;
    }

    // Keep the native dnd5e thresholds aligned with the module multipliers so the system
    // encumbrance meter and the native encumbrance statuses follow the same tiers.
    CONFIG.DND5E.encumbrance.threshold.encumbered.imperial =
      game.settings.get(CONSTANTS.MODULE_ID, "lightMultiplier") ?? 5;
    CONFIG.DND5E.encumbrance.threshold.heavilyEncumbered.imperial =
      game.settings.get(CONSTANTS.MODULE_ID, "mediumMultiplier") ?? 10;

    if (game.settings.get(CONSTANTS.MODULE_ID, "fakeMetricSystem")) {
      CONFIG.DND5E.encumbrance.threshold.encumbered.metric =
        game.settings.get(CONSTANTS.MODULE_ID, "lightMultiplier") ?? 5;
      CONFIG.DND5E.encumbrance.threshold.heavilyEncumbered.metric =
        game.settings.get(CONSTANTS.MODULE_ID, "mediumMultiplier") ?? 10;
    } else {
      CONFIG.DND5E.encumbrance.threshold.encumbered.metric =
        game.settings.get(CONSTANTS.MODULE_ID, "lightMultiplierMetric") ?? 2.5;
      CONFIG.DND5E.encumbrance.threshold.heavilyEncumbered.metric =
        game.settings.get(CONSTANTS.MODULE_ID, "mediumMultiplierMetric") ?? 5;
    }
  }

  CONFIG.DND5E.encumbrance.currencyPerWeight.imperial = game.settings.get(CONSTANTS.MODULE_ID, "currencyWeight") ?? 50;

  if (game.settings.get(CONSTANTS.MODULE_ID, "fakeMetricSystem")) {
    CONFIG.DND5E.encumbrance.currencyPerWeight.metric = game.settings.get(CONSTANTS.MODULE_ID, "currencyWeight") ?? 50;
  } else {
    CONFIG.DND5E.encumbrance.currencyPerWeight.metric =
      game.settings.get(CONSTANTS.MODULE_ID, "currencyWeightMetric") ?? 110;
  }
  // RIMOSSO 3.2.0
  /*
    CONFIG.DND5E.encumbrance.vehicleWeightMultiplier.imperial =
        game.settings.get(CONSTANTS.MODULE_ID, "vehicleWeightMultiplier") ?? 2000; // 2000 lbs in an imperial ton

    if (game.settings.get(CONSTANTS.MODULE_ID, "fakeMetricSystem")) {
        CONFIG.DND5E.encumbrance.vehicleWeightMultiplier.metric =
            game.settings.get(CONSTANTS.MODULE_ID, "vehicleWeightMultiplier") ?? 2000; // 2000 lbs in an imperial ton
    } else {
        CONFIG.DND5E.encumbrance.vehicleWeightMultiplier.metric =
            game.settings.get(CONSTANTS.MODULE_ID, "vehicleWeightMultiplierMetric") ?? 1000; // 1000 kg in a metric ton
    }
    */
  // CONFIG.debug.hooks = true; // For debugging only

  invPlusActive = game.modules.get(CONSTANTS.INVENTORY_PLUS_MODULE_ID)?.active;
  invMidiQol = game.modules.get(CONSTANTS.MIDI_QOL_MODULE_ID)?.active;
  itemContainerActive = game.modules.get(CONSTANTS.ITEM_COLLECTION_MODULE_ID)?.active;
  dfredsConvenientEffectsActive = game.modules.get(CONSTANTS.DFREDS_CONVENIENT_EFFECTS_MODULE_ID)?.active;
  dfQualityLifeActive = game.modules.get(CONSTANTS.DF_QUALITY_OF_LIFE_MODULE_ID)?.active;
  daeActive = game.modules.get(CONSTANTS.DAE_MODULE_ID)?.active;
  backPackManagerActive = game.modules.get(CONSTANTS.BACKPACK_MANAGER_MODULE_ID)?.active;
};

/**
 * Register the module hooks executed during the Foundry setup phase.
 * @returns {Promise<void>} A promise resolved once the setup hooks are registered
 */
export const setupHooks = async () => {
  // The variant encumbrance values are written into the native dnd5e encumbrance object
  // right after the system preparation, so every sheet reading that object shows them.
  registerWrapper(
    "CONFIG.Actor.documentClass.prototype.prepareData",
    function (wrapped, ...args) {
      const result = wrapped.apply(this, args);
      try {
        VariantEncumbranceImpl.applyVariantEncumbranceOnPrepare(this);
      } catch (error) {
        Logger.error(`applyVariantEncumbranceOnPrepare | ${error?.message ?? error}`, false);
      }
      return result;
    },
    "WRAPPER",
  );
  // module specific
  //
  // libWrapper.register(
  //   CONSTANTS.MODULE_ID,
  //   'CONFIG.Item.documentClass.prototype.getEmbeddedDocument',
  //   getEmbeddedDocument,
  //   'MIXED',
  // );
  // START RMOEVED 2022-02-01
  //
  // libWrapper.register(
  //   CONSTANTS.MODULE_ID,
  //   'CONFIG.Item.documentClass.prototype.createEmbeddedDocuments',
  //   createEmbeddedDocuments,
  //   'MIXED',
  // );
  //
  // libWrapper.register(
  //   CONSTANTS.MODULE_ID,
  //   'CONFIG.Item.documentClass.prototype.deleteEmbeddedDocuments',
  //   deleteEmbeddedDocuments,
  //   'MIXED',
  // );
  //
  // libWrapper.register(
  //   CONSTANTS.MODULE_ID,
  //   'CONFIG.Item.documentClass.prototype.updateEmbeddedDocuments',
  //   updateEmbeddedDocuments,
  //   'MIXED',
  // );
  // END RMOEVED 2022-02-01
  // START RMOEVED 2023-02-01
  // libWrapper.register(CONSTANTS.MODULE_ID, "CONFIG.Item.documentClass.prototype.prepareEmbeddedEntities", prepareEmbeddedEntities, "WRAPPER");
  // libWrapper.register(CONSTANTS.MODULE_ID, "CONFIG.Item.documentClass.prototype.getEmbeddedCollection", getEmbeddedCollection, "MIXED")
  // libWrapper.register(CONSTANTS.MODULE_ID, "CONFIG.Item.documentClass.prototype.prepareDerivedData", prepareDerivedData, "WRAPPER");
  // libWrapper.register(CONSTANTS.MODULE_ID, "CONFIG.Item.documentClass.prototype.actor", getActor, "OVERRIDE")
  // libWrapper.register(CONSTANTS.MODULE_ID, "CONFIG.Item.documentClass.prototype.update", _update, "MIXED")
  // libWrapper.register(CONSTANTS.MODULE_ID, "CONFIG.Item.documentClass.prototype.delete", _delete, "MIXED")
  // libWrapper.register(MODULE_ID, "CONFIG.Item.documentClass.prototype.isEmbedded", isEmbedded, "OVERRIDE")
  // libWrapper.register(CONSTANTS.MODULE_ID, "CONFIG.Item.documentClass._onCreateDocuments", _onCreateDocuments, "MIXED")
  // END RMOEVED 2023-02-01
  // START REMOVED 2024-02-04
  // libWrapper.register(CONSTANTS.MODULE_ID, "CONFIG.Item.documentClass.createDocuments", createDocuments, "MIXED");
  // libWrapper.register(CONSTANTS.MODULE_ID, "CONFIG.Item.documentClass.deleteDocuments", deleteDocuments, "MIXED");
  // libWrapper.register(CONSTANTS.MODULE_ID, "CONFIG.Item.documentClass.updateDocuments", updateDocuments, "MIXED");
  // END REMOVED 2024-02-01
};

/**
 * Register the module hooks executed once Foundry is ready.
 * @returns {Promise<void>} A promise resolved once the ready hooks are registered
 */
export const readyHooks = async () => {
  // effectInterface.initialize();

  function handleRenderItemSheet(app, html, data) {
    const item = app.object ?? app.document;
    if (!item) {
      return;
    }
    if (!hasActiveEncumbranceSystem()) {
      return;
    }
    const system = data?.system ?? item.system;
    if (game.settings.get(CONSTANTS.MODULE_ID, "enabled")) {
      VariantEncumbranceImpl.renderItemSheet(app, html, system, item);
    }
    if (game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem")) {
      VariantEncumbranceBulkImpl.renderItemSheet(app, html, system, item);
    }
    if (game.settings.get(CONSTANTS.MODULE_ID, "enableCustomSystem")) {
      VariantEncumbranceCustomImpl.renderItemSheet(app, html, system, item);
    }
  }

  // Foundry 14 renders the dnd5e item sheets through ApplicationV2 classes.
  Hooks.on("renderItemSheet5e", (app, element, context) => {
    handleRenderItemSheet(app, $(element), context);
  });

  ENCUMBRANCE_STATE = {
    UNENCUMBERED: Logger.i18n(CONSTANTS.MODULE_ID + ".effect.name.unencumbered"), // "Unencumbered",
    ENCUMBERED: Logger.i18n(CONSTANTS.MODULE_ID + ".effect.name.encumbered"), // "Encumbered",
    HEAVILY_ENCUMBERED: Logger.i18n(CONSTANTS.MODULE_ID + ".effect.name.heavily_encumbered"), // "Heavily Encumbered",
    OVERBURDENED: Logger.i18n(CONSTANTS.MODULE_ID + ".effect.name.overburdened"), // "Overburdened"
  };

  async function handleRenderActorSheet(htmlElement, actorObject) {
    // Can't necessarily go straight to the supplied object, as it may not have the proper type if the actor is an unlinked Token actor
    const actorEntityTmp = actorObject && actorObject.type ? actorObject : actorObject.actor;
    if (!hasActiveEncumbranceSystem()) {
      return;
    }
    if (VariantEncumbranceDnd5eHelpers.isEnabledActorType(actorEntityTmp)) {
      const htmlElementEncumbranceVariant = htmlElement.find(".encumbrance").addClass("encumbrance-variant");

      // ======================================================
      // CUSTOMIZE INVENTORY
      // ======================================================
      const hideStandardWeightUnits = game.settings.get(CONSTANTS.MODULE_ID, "hideStandardWeightUnits");
      const replaceStandardWeightValue = game.settings.get(CONSTANTS.MODULE_ID, "replaceStandardWeightValue");
      const isStandardEnable = game.settings.get(CONSTANTS.MODULE_ID, "enabled");
      const isBulkEnable = game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem");
      const isCustomEnable = game.settings.get(CONSTANTS.MODULE_ID, "enableCustomSystem");

      const listHeaders = htmlElement.find(".items-header .item-weight");
      for (const liHeaderB of listHeaders) {
        const liHeader = $(liHeaderB);
        if (isBulkEnable) {
          if (hideStandardWeightUnits) {
            liHeader.text(`${getBulkLabel()}`);
          } else {
            liHeader.append(`<br/>${getBulkLabel()}`);
          }
        }
      }

      const inventoryItems = [];
      const physicalItems = ["weapon", "equipment", "consumable", "tool", "backpack", "loot", "container"];
      actorEntityTmp.items.contents.forEach((im) => {
        if (im && physicalItems.includes(im.type)) {
          inventoryItems.push(im);
        }
      });
      const encumbranceData = isStandardEnable
        ? VariantEncumbranceImpl.calculateEncumbrance(actorEntityTmp, inventoryItems, false, invPlusActive)
        : undefined;
      const encumbranceDataBulk = isBulkEnable
        ? VariantEncumbranceBulkImpl.calculateEncumbrance(actorEntityTmp, inventoryItems, false, invPlusActive)
        : undefined;
      const encumbranceDataCustom = isCustomEnable
        ? VariantEncumbranceCustomImpl.calculateEncumbrance(actorEntityTmp, inventoryItems, false, invPlusActive)
        : undefined;
      // The D&D 5th Edition 6 inventory rows carry the item id on the `li.item` element and
      // render the weight into the `.item-detail.item-weight` cell.
      for (const liItemB of htmlElement.find("li.item .item-weight")) {
        const liItem = $(liItemB);
        const itemId = liItem.closest("li.item").attr("data-item-id");
        const item = inventoryItems.find((im) => {
          return im.id === itemId;
        });
        if (!item) {
          continue;
        }
        const currentText = (liItem[0]?.innerText ?? "").replace(/(\r\n|\n|\r)/gm, "").trim();
        if (!currentText) {
          continue;
        }
        const quantity = getItemQuantity(item);
        const lines = [];
        if (replaceStandardWeightValue && isStandardEnable) {
          const weight =
            encumbranceData?.mapItemEncumbrance?.[item.id]?.toNearest(0.1) ??
            (quantity * getItemWeight(item)).toNearest(0.1) ??
            0;
          lines.push(`${weight} ${getWeightLabel()}`);
        } else {
          lines.push(currentText);
        }
        if (hideStandardWeightUnits && (isBulkEnable || isCustomEnable)) {
          lines.length = 0;
        }
        if (isBulkEnable) {
          const bulk =
            encumbranceDataBulk.mapItemEncumbrance?.[item.id]?.toNearest(0.1) ??
            (quantity * getItemBulk(item)).toNearest(0.1) ??
            0;
          const totalBulkS = `${bulk} ${getBulkLabel()}`;
          lines.push(totalBulkS);
        }
        if (isCustomEnable) {
          const custom =
            encumbranceDataCustom?.mapItemEncumbrance?.[item.id]?.toNearest(0.1) ??
            (quantity * getItemWeight(item)).toNearest(0.1) ??
            0;
          const customLabel = encumbranceDataCustom?.base === "bulk" ? getBulkLabel() : getWeightLabel();
          lines.push(`${custom} ${customLabel}`);
        }
        const weightIcon = liItem.children("i").first().detach();
        liItem.empty().append(weightIcon);
        lines.forEach((line, index) => {
          if (index > 0) {
            liItem.append(document.createElement("br"));
          }
          liItem.append(document.createTextNode(line));
        });
      }

      if (isBulkEnable) {
        await VariantEncumbranceBulkImpl.renderActorSheet(
          htmlElement,
          actorObject,
          actorEntityTmp,
          htmlElementEncumbranceVariant,
        );
      }

      if (isCustomEnable) {
        await VariantEncumbranceCustomImpl.renderActorSheet(
          htmlElement,
          actorObject,
          actorEntityTmp,
          htmlElementEncumbranceVariant,
        );
      }

      if (isStandardEnable) {
        await VariantEncumbranceImpl.renderActorSheet(actorObject, actorEntityTmp, htmlElementEncumbranceVariant);
      }

      // The active systems share the single encumbrance card of the sheet: when more than one
      // meter is stacked, each bar carries the letter of its system.
      const stackedMeters = htmlElementEncumbranceVariant.find(".meter");
      if (stackedMeters.length > 1) {
        if (isStandardEnable) {
          labelEncumbranceMeter(stackedMeters.first(), "S");
        }
        labelEncumbranceMeter(htmlElement.find(".encumbrance-bulk.meter"), "B");
        labelEncumbranceMeter(htmlElement.find(".encumbrance-custom.meter"), "C");
      }

      if (game.settings.get(CONSTANTS.MODULE_ID, "hideStandardEncumbranceBar")) {
        const element = htmlElement.find(".encumbrance-variant");
        if (element && element.length > 0) {
          // The stacked meters share one card, so the setting hides the native meter only.
          const nativeMeter = element.find(".meter").first();
          const hidden = element.find(".meter").length > 1 && nativeMeter.length > 0 ? nativeMeter : element;
          hidden[0].style.display = "none";
        }
      }
    }
  }

  // Foundry 14 renders the dnd5e actor sheets through ApplicationV2 classes.
  // The DOM integration is limited to the dnd5e markup, the other actor sheets only
  // receive the per-actor flags.
  Hooks.on("renderBaseActorSheet", async function (app, element) {
    const actorEntity = app.actor ?? app.document;
    if (!actorEntity) {
      return;
    }
    await syncActorEncumbranceFlags(actorEntity);
    await handleRenderActorSheet($(element), { actor: actorEntity });
  });
  // Every ApplicationV2 actor sheet, the dnd5e and the Tidy 5e ones included, prepares
  // the per-actor flags here.
  Hooks.on("renderActorSheetV2", async function (app) {
    const actorEntity = app.actor ?? app.document;
    if (!actorEntity) {
      return;
    }
    await syncActorEncumbranceFlags(actorEntity);
  });
  // A new actor receives the per-actor flags without waiting for its sheet.
  Hooks.on("createActor", async (actorEntity) => {
    await syncActorEncumbranceFlags(actorEntity);
  });
  // Foundry 14 exposes the sheet header controls through ApplicationV2.
  Hooks.on("getHeaderControlsActorSheetV2", (app, controls) => {
    const actorEntity = app.actor ?? app.document;
    for (const control of buildActorHeaderControls(actorEntity)) {
      controls.push(control);
    }
  });

  Hooks.on("updateActor", async (actorEntity, update) => {
    if (!actorEntity) {
      return;
    }

    // Enabling the per-actor bulk weight switch computes the bulk values right away, so the
    // bulk data flag does not wait for the next item update.
    if (isBulkWeightEnabled(update)) {
      await VariantEncumbranceBulkImpl.updateEncumbrance(actorEntity, undefined, true, EncumbranceMode.UPDATE);
    }
    if (isCustomWeightEnabled(update)) {
      await VariantEncumbranceCustomImpl.updateEncumbrance(actorEntity, undefined, true, EncumbranceMode.UPDATE);
    }

    const { doTheUpdate, noActiveEffect } = VariantEncumbranceDnd5eHelpers.isAEncumbranceUpdated(actorEntity, update);

    // Do the update
    if (doTheUpdate) {
      if (noActiveEffect) {
        if (game.settings.get(CONSTANTS.MODULE_ID, "enabled")) {
          VariantEncumbranceImpl.calculateEncumbrance(actorEntity, actorEntity.items.contents, false, invPlusActive);
        }
        if (game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem")) {
          VariantEncumbranceBulkImpl.calculateEncumbrance(
            actorEntity,
            actorEntity.items.contents,
            false,
            invPlusActive,
          );
        }
        if (game.settings.get(CONSTANTS.MODULE_ID, "enableCustomSystem")) {
          VariantEncumbranceCustomImpl.calculateEncumbrance(
            actorEntity,
            actorEntity.items.contents,
            false,
            invPlusActive,
          );
        }
      } else {
        if (game.settings.get(CONSTANTS.MODULE_ID, "enabled")) {
          await VariantEncumbranceImpl.updateEncumbrance(
            actorEntity,
            undefined,
            actorEntity.getFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.ENABLED_AE),
            EncumbranceMode.ADD,
          );
        }
        if (game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem")) {
          await VariantEncumbranceBulkImpl.updateEncumbrance(
            actorEntity,
            undefined,
            actorEntity.getFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.ENABLED_AE_BULK),
            EncumbranceMode.ADD,
          );
        }
        if (game.settings.get(CONSTANTS.MODULE_ID, "enableCustomSystem")) {
          await VariantEncumbranceCustomImpl.updateEncumbrance(
            actorEntity,
            undefined,
            actorEntity.getFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.ENABLED_AE_CUSTOM),
            EncumbranceMode.ADD,
          );
        }
      }
    }
  });

  // Foundry 14 resets the prepared actor data after the pre-create hooks, so the item
  // changes are handled once the documents exist and the actor data is ready again.
  Hooks.on("createItem", async (item, _options, _userId) => {
    const actorEntity = item.parent;
    if (!actorEntity) {
      return;
    }
    const itemData = item.toObject();
    VariantEncumbranceDnd5eHelpers.manageCreateDocumentItem(actorEntity, readItemUpdateData(itemData), itemData);
  });

  Hooks.on("updateItem", async (item, changes, _options, _userId) => {
    const actorEntity = item.parent;
    if (!actorEntity) {
      return;
    }
    VariantEncumbranceDnd5eHelpers.manageUpdateDocumentItem(actorEntity, changes, item.toObject());
  });

  Hooks.on("deleteItem", async (item, _options, _userId) => {
    const actorEntity = item.parent;
    if (!actorEntity) {
      return;
    }
    const itemData = item.toObject();
    VariantEncumbranceDnd5eHelpers.manageDeleteDocumentItem(actorEntity, readItemUpdateData(itemData), itemData);
  });

  // The world actors whose sheet was never rendered still need the per-actor flags, so the
  // sweep runs once the module is ready without delaying its readiness.
  void prepareWorldActorFlags();
};
/*
export async function createEmbeddedDocuments(wrapped, embeddedName, data, context) {
  const actorEntity = this.actor;
  if (VariantEncumbranceDnd5eHelpers.isEnabledActorType(actorEntity) && actorEntity.sheet?.rendered) {
    if (game.settings.get(CONSTANTS.MODULE_ID, "enabled")) {
      await VariantEncumbranceImpl.updateEncumbrance(
        actorEntity,
        data,
        actorEntity.getFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.ENABLED_AE),
        EncumbranceMode.ADD
      );
    }
    if (game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem")) {
      await VariantEncumbranceBulkImpl.updateEncumbrance(
        actorEntity,
        data,
        actorEntity.getFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.ENABLED_AE_BULK),
        EncumbranceMode.ADD
      );
    }
  }
  return wrapped(embeddedName, data, context);
}

export async function deleteEmbeddedDocuments(wrapped, embeddedName, ids = [], options = {}) {
  const actorEntity = this.actor;
  if (VariantEncumbranceDnd5eHelpers.isEnabledActorType(actorEntity) && actorEntity.sheet?.rendered) {
    if (game.settings.get(CONSTANTS.MODULE_ID, "enabled")) {
      await VariantEncumbranceImpl.updateEncumbrance(
        actorEntity,
        ids,
        actorEntity.getFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.ENABLED_AE),
        EncumbranceMode.DELETE
      );
    }
    if (game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem")) {
      await VariantEncumbranceBulkImpl.updateEncumbrance(
        actorEntity,
        ids,
        actorEntity.getFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.ENABLED_AE_BULK),
        EncumbranceMode.DELETE
      );
    }
  }
  return wrapped(embeddedName, ids, options);
}

export async function updateEmbeddedDocuments(wrapped, embeddedName, data, options) {
  const actorEntity = this.actor;
  if (VariantEncumbranceDnd5eHelpers.isEnabledActorType(actorEntity) && actorEntity.sheet?.rendered) {
    if (game.settings.get(CONSTANTS.MODULE_ID, "enabled")) {
      await VariantEncumbranceImpl.updateEncumbrance(
        actorEntity,
        data,
        actorEntity.getFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.ENABLED_AE),
        EncumbranceMode.UPDATE
      );
    }
    if (game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem")) {
      await VariantEncumbranceImpl.updateEncumbrance(
        actorEntity,
        data,
        actorEntity.getFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.ENABLED_AE_BULK),
        EncumbranceMode.UPDATE
      );
    }
  }
  return wrapped(embeddedName, data, options);
}
*/
// START REMOVED 2024-02-02
/*
export async function createDocuments(wrapped, ...args) {
  const [data, context = { parent: {}, pack: {}, options: {} }] = args;
  Logger.debug("createDocuments", data, context);
  const { parent, pack, options } = context;
  const actorEntity = parent;
  if (!actorEntity) {
    return;
  }
  const updateData = data;
  const prepareData = this;
  VariantEncumbranceDnd5eHelpers.manageCreateDocumentItem(actorEntity, updateData, prepareData);

  return wrapped(...args);
  // return wrapped.apply(this, args);
}

export async function updateDocuments(wrapped, ...args) {
  const [updates = [], context = { parent: {}, pack: {}, options: {} }] = args;
  Logger.debug("updateDocuments", updates, context);
  const { parent, pack, options } = context;
  const actorEntity = parent;
  if (!actorEntity) {
    return;
  }
  const updateData = updates ? updates[0] : undefined;
  const prepareData = this;
  VariantEncumbranceDnd5eHelpers.manageUpdateDocumentItem(actorEntity, updateData, prepareData);

  return wrapped(...args);
  // return wrapped.apply(this, args);
}

export async function deleteDocuments(wrapped, ...args) {
  const [ids = [], context = { parent: {}, pack: {}, options: {} }] = args;
  Logger.debug("deleteDocuments", ids, context);
  const { parent, pack, options } = context;
  const actorEntity = parent;
  if (!actorEntity) {
    return;
  }
  const updateData = undefined;
  const prepareData = this;
  VariantEncumbranceDnd5eHelpers.manageDeleteDocumentItem(actorEntity, updateData, prepareData);

  return wrapped(...args);
  // return wrapped.apply(this, args);
}
*/
// END REMOVED 2024-02-02

// Hooks.on("createItem", async (item, options, userId) => {
//   const actorEntity = item.parent;
//   if (!actorEntity) {
//     return;
//   }
//   const updateData = options;
//   const prepareData = item;
//   VariantEncumbranceDnd5eHelpers.manageCreateDocumentItem(actorEntity, updateData, prepareData);
// });

// Hooks.on("updateItem", async (item, change, options, userId) => {
//   const actorEntity = item.parent;
//   if (!actorEntity) {
//     return;
//   }
//   const updateData = change;
//   const prepareData = item;
//   VariantEncumbranceDnd5eHelpers.manageUpdateDocumentItem(actorEntity, updateData, prepareData);
// });

// Hooks.on("deleteItem", async (item, options, userId) => {
//   const actorEntity = item.parent;
//   if (!actorEntity) {
//     return;
//   }
//   const updateData = change;
//   const prepareData = item;
//   VariantEncumbranceDnd5eHelpers.manageDeleteDocumentItem(actorEntity, updateData, prepareData);
// });
