import { VariantEncumbranceImpl } from "./VariantEncumbranceImpl.js";
import { EncumbranceMode, EncumbranceFlags, ENCUMBRANCE_TIERS, SUPPORTED_SHEET } from "./VariantEncumbranceModels.js";
import { getBulkLabel, getItemBulk, getItemQuantity, getItemWeight, getWeightLabel } from "./lib/lib.js";
import CONSTANTS from "./constants.js";
import { VariantEncumbranceBulkImpl } from "./VariantEncumbranceBulkImpl.js";
import { VariantEncumbranceDnd5eHelpers } from "./lib/variant-encumbrance-dnd5e-helpers.js";
import Logger from "./lib/Logger.js";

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

/**
 * Describe an ApplicationV2 sheet with the shape expected by the module sheet renderers.
 * The legacy Foundry sheets exposed `object` and `template`, while ApplicationV2 exposes
 * `document` and renders an HTMLElement instead of a jQuery collection.
 * @param {object} app - the rendered ApplicationV2 sheet
 * @returns {object} A sheet facade exposing the properties read by the renderers
 */
function createSheetFacade(app) {
  const document = app.document ?? app.object ?? null;
  return {
    app,
    object: document,
    document,
    actor: app.actor ?? (document?.documentName === "Actor" ? document : undefined),
    template: "",
    sheetClass: app.constructor?.name ?? "",
    constructor: app.constructor,
  };
}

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
 * Foundry 14 no longer calls the legacy header hook that used to prepare these flags.
 * @param {object} actorEntity - the actor shown by the sheet
 * @returns {Promise<void>} A promise resolved once the flags are synchronized
 */
async function syncActorEncumbranceFlags(actorEntity) {
  if (!game.user?.isGM || !VariantEncumbranceDnd5eHelpers.isEnabledActorType(actorEntity)) {
    return;
  }
  const enableOnSpecificActor = game.settings.get(CONSTANTS.MODULE_ID, "enableVarianEncumbranceOnSpecificActor");
  const flagGroups = [[EncumbranceFlags.ENABLED_AE, EncumbranceFlags.ENABLED_WE]];
  if (game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem")) {
    flagGroups.push([EncumbranceFlags.ENABLED_AE_BULK, EncumbranceFlags.ENABLED_WE_BULK]);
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
  return controls;
}

/**
 * Register the module hooks executed during the Foundry initialization phase.
 * @returns {void} Nothing
 */
export const initHooks = () => {
  // Logger.warn("Init Hooks processing");

  if (parseInt(game.system.version) >= 3) {
    CONFIG.DND5E.encumbrance.threshold.maximum.imperial =
      game.settings.get(CONSTANTS.MODULE_ID, "strengthMultiplier") ?? 15;

    if (game.settings.get(CONSTANTS.MODULE_ID, "fakeMetricSystem")) {
      CONFIG.DND5E.encumbrance.threshold.maximum.metric =
        game.settings.get(CONSTANTS.MODULE_ID, "strengthMultiplier") ?? 15;
    } else {
      CONFIG.DND5E.encumbrance.threshold.maximum.metric =
        game.settings.get(CONSTANTS.MODULE_ID, "strengthMultiplierMetric") ?? 7.5;
    }
  } else {
    CONFIG.DND5E.encumbrance.strMultiplier.imperial =
      game.settings.get(CONSTANTS.MODULE_ID, "strengthMultiplier") ?? 15;

    if (game.settings.get(CONSTANTS.MODULE_ID, "fakeMetricSystem")) {
      CONFIG.DND5E.encumbrance.strMultiplier.metric =
        game.settings.get(CONSTANTS.MODULE_ID, "strengthMultiplier") ?? 15;
    } else {
      CONFIG.DND5E.encumbrance.strMultiplier.metric =
        game.settings.get(CONSTANTS.MODULE_ID, "strengthMultiplierMetric") ?? 7.5;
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
    const system = data?.system ?? item.system;
    VariantEncumbranceImpl.renderItemSheet(app, html, system, item);
    if (game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem")) {
      VariantEncumbranceBulkImpl.renderItemSheet(app, html, system, item);
    }
  }

  Hooks.on("renderItemSheet", (app, html, data) => {
    handleRenderItemSheet(app, html, data);
  });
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

  async function handleRenderActorSheet(actorSheet, htmlElement, actorObject) {
    // Can't necessarily go straight to the supplied object, as it may not have the proper type if the actor is an unlinked Token actor
    const actorEntityTmp = actorObject && actorObject.type ? actorObject : actorObject.actor;
    if (VariantEncumbranceDnd5eHelpers.isEnabledActorType(actorEntityTmp)) {
      const htmlElementEncumbranceVariant = htmlElement.find(".encumbrance").addClass("encumbrance-variant");

      let sheetClass = actorSheet.sheetClass ?? actorSheet.object?.flags?.core?.sheetClass ?? "";
      if (!sheetClass) {
        for (const obj of SUPPORTED_SHEET) {
          if (game.modules.get(obj.moduleId)?.active && actorSheet.template?.includes(obj.templateId)) {
            sheetClass = obj.name;
          }
          if (sheetClass) {
            break;
          }
        }
      }
      if (!sheetClass) {
        sheetClass = actorSheet.constructor?.name ?? "";
      }

      // ======================================================
      // CUSTOMIZE INVENTORY
      // ======================================================
      const hideStandardWeightUnits = game.settings.get(CONSTANTS.MODULE_ID, "hideStandardWeightUnits");
      const replaceStandardWeightValue = game.settings.get(CONSTANTS.MODULE_ID, "replaceStandardWeightValue");
      const isBulkEnable = game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem");

      const listHeaders = htmlElement.find("li.items-header .item-weight");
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
      const encumbranceData = VariantEncumbranceImpl.calculateEncumbrance(
        actorEntityTmp,
        inventoryItems,
        false,
        invPlusActive,
      );
      const encumbranceDataBulk = VariantEncumbranceBulkImpl.calculateEncumbrance(
        actorEntityTmp,
        inventoryItems,
        false,
        invPlusActive,
      );
      let listItem;
      switch (sheetClass) {
        case "dnd5e.Tidy5eCharacterSheet": {
          listItem = htmlElement.find(".item-table-row-container");
          break;
        }
        case "dnd5e.ActorSheet5eCharacter": {
          listItem = htmlElement.find("li.item .item-weight");
          break;
        }
        case "dnd5e.ActorSheet5eCharacter2": {
          listItem = htmlElement.find("li.item .item-weight");
          break;
        }
        // THE DEFAULT CASE IS THE LEGACY SHEET
        default: {
          listItem = htmlElement.find("li.item .item-weight");
          break;
        }
      }
      for (const liItemB of listItem) {
        const liItem = $(liItemB);
        let itemId = null;
        switch (sheetClass) {
          case "dnd5e.Tidy5eCharacterSheet": {
            itemId = liItem.attr("data-item-id");
            break;
          }
          case "dnd5e.ActorSheet5eCharacter": {
            itemId = liItem.parent().attr("data-item-id");
            break;
          }
          case "dnd5e.ActorSheet5eCharacter2": {
            itemId = liItem.parent().attr("data-item-id");
            break;
          }
          // THE DEFAULT CASE IS THE LEGACY SHEET
          default: {
            itemId = liItem.parent().attr("data-item-id");
            break;
          }
        }
        const item = inventoryItems.find((im) => {
          return im.id === itemId;
        });
        if (item) {
          const quantity = getItemQuantity(item);
          let currentText;
          switch (sheetClass) {
            case "dnd5e.Tidy5eCharacterSheet": {
              currentText = (liItem.find(".item-table-cell > span.truncate")[1]?.innerText ?? "")
                .replace(/(\r\n|\n|\r)/gm, "")
                .trim();
              break;
            }
            case "dnd5e.ActorSheet5eCharacter": {
              currentText = (liItem.parent().find(".item-detail.item-weight")[0]?.innerText ?? "")
                .replace(/(\r\n|\n|\r)/gm, "")
                .trim();
              break;
            }
            case "dnd5e.ActorSheet5eCharacter2": {
              currentText = (liItem.parent().find(".item-detail.item-weight")[0]?.innerText ?? "")
                .replace(/(\r\n|\n|\r)/gm, "")
                .trim();
              break;
            }
            // THE DEFAULT CASE IS THE LEGACY SHEET
            default: {
              currentText = (liItem.parent().find(".item-detail.item-weight")[0]?.innerText ?? "")
                .replace(/(\r\n|\n|\r)/gm, "")
                .trim();
              break;
            }
          }

          const currentTextB = currentText ? true : false;

          switch (sheetClass) {
            case "dnd5e.Tidy5eCharacterSheet": {
              if (replaceStandardWeightValue) {
                if (currentTextB && encumbranceData.mapItemEncumbrance) {
                  const weight =
                    encumbranceData.mapItemEncumbrance[item.id]?.toNearest(0.1) ??
                    (quantity * getItemWeight(item)).toNearest(0.1) ??
                    0;
                  const totalWeightS = `${weight} ${getWeightLabel()}`;
                  $(liItem.find(".item-table-cell > span.truncate")[1]).text(totalWeightS);
                }
              }
              if (isBulkEnable && encumbranceDataBulk.mapItemEncumbrance) {
                const bulk =
                  encumbranceDataBulk.mapItemEncumbrance[item.id]?.toNearest(0.1) ??
                  (quantity * getItemBulk(item)).toNearest(0.1) ??
                  0;
                const totalBulkS = `${bulk} ${getBulkLabel()}`;
                if (hideStandardWeightUnits) {
                  if (currentTextB) {
                    $(liItem.find(".item-table-cell > span.truncate")[1]).text(totalBulkS);
                  }
                } else {
                  if (currentTextB) {
                    $(liItem.find(".item-table-cell > span.truncate")[1]).append(`<br/>${totalBulkS}`);
                  }
                }
              }
              break;
            }
            case "dnd5e.ActorSheet5eCharacter": {
              if (replaceStandardWeightValue && encumbranceData.mapItemEncumbrance) {
                if (currentTextB) {
                  const weight =
                    encumbranceData.mapItemEncumbrance[item.id]?.toNearest(0.1) ??
                    (quantity * getItemWeight(item)).toNearest(0.1) ??
                    0;
                  const totalWeightS = `${weight} ${getWeightLabel()}`;
                  liItem.parent().find(".item-detail.item-weight div").text(totalWeightS);
                }
              }
              if (isBulkEnable && encumbranceDataBulk.mapItemEncumbrance) {
                const bulk =
                  encumbranceDataBulk.mapItemEncumbrance[item.id]?.toNearest(0.1) ??
                  (quantity * getItemBulk(item)).toNearest(0.1) ??
                  0;
                const totalBulkS = `${bulk} ${getBulkLabel()}`;
                if (hideStandardWeightUnits) {
                  if (currentTextB) {
                    liItem.parent().find(".item-detail.item-weight div").text(totalBulkS);
                  }
                } else {
                  if (currentTextB) {
                    liItem.parent().find(".item-detail.item-weight div").append(`<br/>${totalBulkS}`);
                  }
                }
              }
              break;
            }
            case "dnd5e.ActorSheet5eCharacter2": {
              if (replaceStandardWeightValue && encumbranceData.mapItemEncumbrance) {
                if (currentTextB) {
                  const weight =
                    encumbranceData.mapItemEncumbrance[item.id]?.toNearest(0.1) ??
                    (quantity * getItemWeight(item)).toNearest(0.1) ??
                    0;
                  const totalWeightS = `${weight} ${getWeightLabel()}`;
                  liItem.parent().find(".item-detail.item-weight").text(totalWeightS);
                }
              }
              if (isBulkEnable && encumbranceDataBulk.mapItemEncumbrance) {
                const bulk =
                  encumbranceDataBulk.mapItemEncumbrance[item.id]?.toNearest(0.1) ??
                  (quantity * getItemBulk(item)).toNearest(0.1) ??
                  0;
                const totalBulkS = `${bulk} ${getBulkLabel()}`;
                if (hideStandardWeightUnits) {
                  if (currentTextB) {
                    liItem.parent().find(".item-detail.item-weight").text(totalBulkS);
                  }
                } else {
                  if (currentTextB) {
                    liItem.parent().find(".item-detail.item-weight").append(`<br/>${totalBulkS}`);
                  }
                }
              }
              break;
            }
            // THE DEFAULT CASE IS THE LEGACY SHEET
            default: {
              if (replaceStandardWeightValue && encumbranceData.mapItemEncumbrance) {
                if (currentTextB) {
                  const weight =
                    encumbranceData.mapItemEncumbrance[item.id]?.toNearest(0.1) ??
                    (quantity * getItemWeight(item)).toNearest(0.1) ??
                    0;
                  const totalWeightS = `${weight} ${getWeightLabel()}`;
                  liItem.parent().find(".item-detail.item-weight div").text(totalWeightS);
                }
              }
              if (isBulkEnable && encumbranceDataBulk.mapItemEncumbrance) {
                const bulk =
                  encumbranceDataBulk.mapItemEncumbrance[item.id]?.toNearest(0.1) ??
                  (quantity * getItemBulk(item)).toNearest(0.1) ??
                  0;
                const totalBulkS = `${bulk} ${getBulkLabel()}`;
                if (hideStandardWeightUnits) {
                  if (currentTextB) {
                    liItem.parent().find(".item-detail.item-weight div").text(totalBulkS);
                  }
                } else {
                  if (currentTextB) {
                    liItem.parent().find(".item-detail.item-weight div").append(`<br/>${totalBulkS}`);
                  }
                }
              }
              break;
            }
          }
        }
      }

      if (game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem")) {
        await VariantEncumbranceBulkImpl.renderActorSheet(
          actorSheet,
          htmlElement,
          actorObject,
          actorEntityTmp,
          htmlElementEncumbranceVariant,
          sheetClass,
        );
      }

      await VariantEncumbranceImpl.renderActorSheet(
        actorSheet,
        htmlElement,
        actorObject,
        actorEntityTmp,
        htmlElementEncumbranceVariant,
        sheetClass,
      );

      if (game.settings.get(CONSTANTS.MODULE_ID, "hideStandardEncumbranceBar")) {
        const element = htmlElement.find(".encumbrance-variant");
        if (element && element.length > 0) {
          element[0].style.display = "none";
        }
      }
    }
  }

  Hooks.on("renderActorSheet", async function (actorSheet, htmlElement, actorObject) {
    await handleRenderActorSheet(actorSheet, htmlElement, actorObject);
  });
  // Foundry 14 renders the dnd5e actor sheets through ApplicationV2 classes.
  Hooks.on("renderBaseActorSheet", async function (app, element) {
    const actorEntity = app.actor ?? app.document;
    if (!actorEntity) {
      return;
    }
    await syncActorEncumbranceFlags(actorEntity);
    await handleRenderActorSheet(createSheetFacade(app), $(element), { actor: actorEntity });
  });
  // Foundry 14 exposes the sheet header controls through ApplicationV2.
  Hooks.on("getHeaderControlsBaseActorSheet", (app, controls) => {
    const actorEntity = app.actor ?? app.document;
    for (const control of buildActorHeaderControls(actorEntity)) {
      controls.push(control);
    }
  });

  Hooks.on("updateActor", async (actorEntity, update) => {
    if (!actorEntity) {
      return;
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
      }
    }
  });

  Hooks.on("getActorSheetHeaderButtons", async (app, buttons) => {
    const actorSheet = app.object.sheet;
    const actorEntity = actorSheet.actor;

    if (!actorEntity) {
      return;
    }

    const enableVarianEncumbranceOnSpecificActor = game.settings.get(
      CONSTANTS.MODULE_ID,
      "enableVarianEncumbranceOnSpecificActor",
    );
    const removeLabelButtonsSheetHeader = game.settings.get(CONSTANTS.MODULE_ID, "removeLabelButtonsSheetHeader");

    if (VariantEncumbranceDnd5eHelpers.isEnabledActorType(actorEntity)) {
      if (enableVarianEncumbranceOnSpecificActor) {
        // ================
        // Encumbrance system
        // ================
        if (game.settings.get(CONSTANTS.MODULE_ID, "enabled")) {
          let enableVarianEncumbranceEffectsOnSpecificActorFlag = true;
          if (!foundry.utils.hasProperty(actorEntity, `flags.${CONSTANTS.MODULE_ID}.${EncumbranceFlags.ENABLED_AE}`)) {
            await actorEntity.setFlag(
              CONSTANTS.MODULE_ID,
              EncumbranceFlags.ENABLED_AE,
              enableVarianEncumbranceEffectsOnSpecificActorFlag,
            );
          } else {
            enableVarianEncumbranceEffectsOnSpecificActorFlag = actorEntity.getFlag(
              CONSTANTS.MODULE_ID,
              EncumbranceFlags.ENABLED_AE,
            );
          }

          let enableVarianEncumbranceWeightOnSpecificActorFlag = true;
          if (!foundry.utils.hasProperty(actorEntity, `flags.${CONSTANTS.MODULE_ID}.${EncumbranceFlags.ENABLED_WE}`)) {
            await actorEntity.setFlag(
              CONSTANTS.MODULE_ID,
              EncumbranceFlags.ENABLED_WE,
              enableVarianEncumbranceWeightOnSpecificActorFlag,
            );
          } else {
            enableVarianEncumbranceWeightOnSpecificActorFlag = actorEntity.getFlag(
              CONSTANTS.MODULE_ID,
              EncumbranceFlags.ENABLED_WE,
            );
          }

          if (game.user?.isGM) {
            let mylabel = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.enableVEAndWEOnSpecificActor`);
            let myicon = "fas fa-weight-hanging";
            let index = 0;

            if (enableVarianEncumbranceEffectsOnSpecificActorFlag && enableVarianEncumbranceWeightOnSpecificActorFlag) {
              mylabel = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.enableVEAndWEOnSpecificActor`);
              myicon = "fas fa-weight-hanging";
              index = 0;
            } else if (
              !enableVarianEncumbranceEffectsOnSpecificActorFlag &&
              enableVarianEncumbranceWeightOnSpecificActorFlag
            ) {
              mylabel = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.enableWEOnSpecificActor`);
              myicon = "fas fa-balance-scale-right";
              index = 1;
            } else if (
              !enableVarianEncumbranceEffectsOnSpecificActorFlag &&
              !enableVarianEncumbranceWeightOnSpecificActorFlag
            ) {
              mylabel = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.disableVEAndWEOnSpecificActor`);
              myicon = "fas fa-feather";
              index = 2;
            } else if (
              enableVarianEncumbranceEffectsOnSpecificActorFlag &&
              !enableVarianEncumbranceWeightOnSpecificActorFlag
            ) {
              // THIS USE CASE CAN'T BE HAPPENED WE REST TO THE STANDARD
              mylabel = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.enableVEAndWEOnSpecificActor`);
              myicon = "fas fa-weight-hanging";
              index = 3;
            } else {
              throw new Logger.error("Something is wrong");
            }

            // varianEncumbranceButtons.push({
            buttons.unshift({
              icon: myicon,
              class: "enable-disable-variant-encumbrance",
              label: removeLabelButtonsSheetHeader ? "" : mylabel,
              onclick: async (ev) => {
                if (index === 0) {
                  enableVarianEncumbranceEffectsOnSpecificActorFlag = false;
                  enableVarianEncumbranceWeightOnSpecificActorFlag = true;
                  mylabel = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.enableWEOnSpecificActor`);
                  myicon = "fas fa-balance-scale-right";
                  index = 1;
                } else if (index === 1) {
                  enableVarianEncumbranceEffectsOnSpecificActorFlag = false;
                  enableVarianEncumbranceWeightOnSpecificActorFlag = false;
                  mylabel = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.disableVEAndWEOnSpecificActor`);
                  myicon = "fas fa-feather";
                  index = 2;
                } else if (index === 2) {
                  enableVarianEncumbranceEffectsOnSpecificActorFlag = true;
                  enableVarianEncumbranceWeightOnSpecificActorFlag = true;
                  mylabel = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.enableVEAndWEOnSpecificActor`);
                  myicon = "fas fa-weight-hanging";
                  index = 0;
                } else if (index === 3) {
                  enableVarianEncumbranceEffectsOnSpecificActorFlag = true;
                  enableVarianEncumbranceWeightOnSpecificActorFlag = true;
                  mylabel = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.enableVEAndWEOnSpecificActor`);
                  myicon = "fas fa-weight-hanging";
                  index = 0;
                }

                // THIS LOOP ON RENDER ACTOR ?
                await actorEntity.setFlag(
                  CONSTANTS.MODULE_ID,
                  EncumbranceFlags.ENABLED_AE,
                  enableVarianEncumbranceEffectsOnSpecificActorFlag,
                );
                await actorEntity.setFlag(
                  CONSTANTS.MODULE_ID,
                  EncumbranceFlags.ENABLED_WE,
                  enableVarianEncumbranceWeightOnSpecificActorFlag,
                );

                if (
                  enableVarianEncumbranceEffectsOnSpecificActorFlag &&
                  enableVarianEncumbranceWeightOnSpecificActorFlag
                ) {
                  await VariantEncumbranceImpl.updateEncumbrance(actorEntity, undefined, true, EncumbranceMode.UPDATE);
                } else if (!enableVarianEncumbranceEffectsOnSpecificActorFlag) {
                  await VariantEncumbranceImpl.manageActiveEffect(actorEntity, ENCUMBRANCE_TIERS.NONE);
                  if (enableVarianEncumbranceWeightOnSpecificActorFlag) {
                    await VariantEncumbranceImpl.updateEncumbrance(
                      actorEntity,
                      undefined,
                      false,
                      EncumbranceMode.UPDATE,
                    );
                  }
                } else if (enableVarianEncumbranceWeightOnSpecificActorFlag) {
                  await VariantEncumbranceImpl.updateEncumbrance(actorEntity, undefined, false, EncumbranceMode.UPDATE);
                }

                if (removeLabelButtonsSheetHeader) {
                  mylabel = "";
                }
                ev.currentTarget.innerHTML = `<i class="${myicon}"></i>${mylabel}`;
              },
            });
          }
        }
        // ================
        // Bulk system
        // ================
        if (game.settings.get(CONSTANTS.MODULE_ID, "enableBulkSystem")) {
          let enableVarianEncumbranceEffectsBulkOnSpecificActorFlag = true;
          if (
            !foundry.utils.hasProperty(actorEntity, `flags.${CONSTANTS.MODULE_ID}.${EncumbranceFlags.ENABLED_AE_BULK}`)
          ) {
            await actorEntity.setFlag(
              CONSTANTS.MODULE_ID,
              EncumbranceFlags.ENABLED_AE_BULK,
              enableVarianEncumbranceEffectsBulkOnSpecificActorFlag,
            );
          } else {
            enableVarianEncumbranceEffectsBulkOnSpecificActorFlag = actorEntity.getFlag(
              CONSTANTS.MODULE_ID,
              EncumbranceFlags.ENABLED_AE_BULK,
            );
          }

          let enableVarianEncumbranceWeightBulkOnSpecificActorFlag = true;
          if (
            !foundry.utils.hasProperty(actorEntity, `flags.${CONSTANTS.MODULE_ID}.${EncumbranceFlags.ENABLED_WE_BULK}`)
          ) {
            await actorEntity.setFlag(
              CONSTANTS.MODULE_ID,
              EncumbranceFlags.ENABLED_WE_BULK,
              enableVarianEncumbranceWeightBulkOnSpecificActorFlag,
            );
          } else {
            enableVarianEncumbranceWeightBulkOnSpecificActorFlag = actorEntity.getFlag(
              CONSTANTS.MODULE_ID,
              EncumbranceFlags.ENABLED_WE_BULK,
            );
          }

          let mylabelBulk = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.enableVEAndWEBulkOnSpecificActor`);
          let myiconBulk = "fas fa-bold";
          let indexBulk = 0;

          if (
            enableVarianEncumbranceEffectsBulkOnSpecificActorFlag &&
            enableVarianEncumbranceWeightBulkOnSpecificActorFlag
          ) {
            mylabelBulk = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.enableVEAndWEBulkOnSpecificActor`);
            myiconBulk = "fas fa-bold";
            indexBulk = 0;
          } else if (
            !enableVarianEncumbranceEffectsBulkOnSpecificActorFlag &&
            enableVarianEncumbranceWeightBulkOnSpecificActorFlag
          ) {
            mylabelBulk = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.enableWEBulkOnSpecificActor`);
            myiconBulk = "fas fa-balance-scale-left";
            indexBulk = 1;
          } else if (
            !enableVarianEncumbranceEffectsBulkOnSpecificActorFlag &&
            !enableVarianEncumbranceWeightBulkOnSpecificActorFlag
          ) {
            mylabelBulk = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.disableVEAndWEBulkOnSpecificActor`);
            myiconBulk = "fas fa-feather-alt";
            indexBulk = 2;
          } else if (
            enableVarianEncumbranceEffectsBulkOnSpecificActorFlag &&
            !enableVarianEncumbranceWeightBulkOnSpecificActorFlag
          ) {
            // THIS USE CASE CAN'T BE HAPPENED WE REST TO THE STANDARD
            mylabelBulk = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.enableVEAndWEBulkOnSpecificActor`);
            myiconBulk = "fas fa-bold";
            indexBulk = 3;
          } else {
            throw new Logger.error("Something is wrong");
          }

          // varianEncumbranceButtons.push({
          buttons.unshift({
            icon: myiconBulk,
            class: "enable-disable-variant-encumbrance-bulk",
            label: removeLabelButtonsSheetHeader ? "" : mylabelBulk,
            onclick: async (ev) => {
              if (indexBulk === 0) {
                enableVarianEncumbranceEffectsBulkOnSpecificActorFlag = false;
                enableVarianEncumbranceWeightBulkOnSpecificActorFlag = true;
                mylabelBulk = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.enableWEBulkOnSpecificActor`);
                myiconBulk = "fas fa-balance-scale-left";
                indexBulk = 1;
              } else if (indexBulk === 1) {
                enableVarianEncumbranceEffectsBulkOnSpecificActorFlag = false;
                enableVarianEncumbranceWeightBulkOnSpecificActorFlag = false;
                mylabelBulk = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.disableVEAndWEBulkOnSpecificActor`);
                myiconBulk = "fas fa-feather-alt";
                indexBulk = 2;
              } else if (indexBulk === 2) {
                enableVarianEncumbranceEffectsBulkOnSpecificActorFlag = true;
                enableVarianEncumbranceWeightBulkOnSpecificActorFlag = true;
                mylabelBulk = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.enableVEAndWEBulkOnSpecificActor`);
                myiconBulk = "fas fa-bold";
                indexBulk = 0;
              } else if (indexBulk === 3) {
                enableVarianEncumbranceEffectsBulkOnSpecificActorFlag = true;
                enableVarianEncumbranceWeightBulkOnSpecificActorFlag = true;
                mylabelBulk = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.enableVEAndWEBulkOnSpecificActor`);
                myiconBulk = "fas fa-bold";
                indexBulk = 0;
              }

              // THIS LOOP ON RENDER ACTOR ?
              await actorEntity.setFlag(
                CONSTANTS.MODULE_ID,
                EncumbranceFlags.ENABLED_AE_BULK,
                enableVarianEncumbranceEffectsBulkOnSpecificActorFlag,
              );
              await actorEntity.setFlag(
                CONSTANTS.MODULE_ID,
                EncumbranceFlags.ENABLED_WE_BULK,
                enableVarianEncumbranceWeightBulkOnSpecificActorFlag,
              );

              if (
                enableVarianEncumbranceEffectsBulkOnSpecificActorFlag &&
                enableVarianEncumbranceWeightBulkOnSpecificActorFlag
              ) {
                await VariantEncumbranceBulkImpl.updateEncumbrance(
                  actorEntity,
                  undefined,
                  true,
                  EncumbranceMode.UPDATE,
                );
              } else if (!enableVarianEncumbranceEffectsBulkOnSpecificActorFlag) {
                await VariantEncumbranceBulkImpl.manageActiveEffect(actorEntity, ENCUMBRANCE_TIERS.NONE);
                if (enableVarianEncumbranceWeightBulkOnSpecificActorFlag) {
                  await VariantEncumbranceBulkImpl.updateEncumbrance(
                    actorEntity,
                    undefined,
                    false,
                    EncumbranceMode.UPDATE,
                  );
                }
              } else if (enableVarianEncumbranceWeightBulkOnSpecificActorFlag) {
                await VariantEncumbranceBulkImpl.updateEncumbrance(
                  actorEntity,
                  undefined,
                  false,
                  EncumbranceMode.UPDATE,
                );
              }

              if (removeLabelButtonsSheetHeader) {
                mylabelBulk = "";
              }
              ev.currentTarget.innerHTML = `<i class="${myiconBulk}"></i>${mylabelBulk}`;
            },
          });
        }
        //buttons.unshift(...varianEncumbranceButtons);
      } else {
        if (foundry.utils.hasProperty(actorEntity, `flags.${CONSTANTS.MODULE_ID}.${EncumbranceFlags.ENABLED_AE}`)) {
          actorEntity.unsetFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.ENABLED_AE);
        }
        if (foundry.utils.hasProperty(actorEntity, `flags.${CONSTANTS.MODULE_ID}.${EncumbranceFlags.ENABLED_WE}`)) {
          actorEntity.unsetFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.ENABLED_WE);
        }
        await VariantEncumbranceImpl.updateEncumbrance(actorEntity, undefined, false, EncumbranceMode.UPDATE);

        // System Bulk

        if (
          foundry.utils.hasProperty(actorEntity, `flags.${CONSTANTS.MODULE_ID}.${EncumbranceFlags.ENABLED_AE_BULK}`)
        ) {
          actorEntity.unsetFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.ENABLED_AE_BULK);
        }
        if (
          foundry.utils.hasProperty(actorEntity, `flags.${CONSTANTS.MODULE_ID}.${EncumbranceFlags.ENABLED_WE_BULK}`)
        ) {
          actorEntity.unsetFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.ENABLED_WE_BULK);
        }
        await VariantEncumbranceBulkImpl.updateEncumbrance(actorEntity, undefined, false, EncumbranceMode.UPDATE);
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
