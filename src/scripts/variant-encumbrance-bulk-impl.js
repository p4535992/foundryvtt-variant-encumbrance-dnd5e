// Import JavaScript modules
import { EncumbranceActorType, EncumbranceFlags, ENCUMBRANCE_TIERS } from "./variant-encumbrance-models.js";
import Effect from "./effects/effect.js";
import { daeActive, ENCUMBRANCE_STATE, invMidiQol, invPlusActive, itemContainerActive } from "./main.js";
import CONSTANTS from "./constants.js";
import {
  retrieveAttributeEncumbranceMax,
  retrieveAttributeCapacityCargo,
  getItemQuantity,
  getItemSubtype,
  getItemBulk,
  getMovementSpeed,
  getMovementSpeedKey,
  getSizeCapacityMultiplier,
  getUnitSystem,
  isCurrencyWeightEnabled,
  isNativeEncumbranceEffect,
  retrieveVehicleCargoCapacity,
  retrieveBackPackManagerItem,
  calculateBackPackManagerBulk,
  checkBulkCategory,
  getItemWeight,
  isWeightlessContainer,
  renderEncumbranceMeter,
  appendItemSheetField,
} from "./lib/lib.js";
import { VariantEncumbranceDnd5eHelpers } from "./lib/variant-encumbrance-dnd5e-helpers.js";
import Logger from "./lib/logger-utility.js";
import {
  createDefaultRules,
  ENCUMBRANCE_SYSTEMS,
  evaluateThresholds,
  getEffectForTier,
  getTierForThresholds,
  readRules,
} from "./lib/encumbrance-rules.js";
import { isDominantEncumbranceSystem, isForeignSystemEffect } from "./encumbrance-effects.js";

/* ------------------------------------ */
/* Constants         					*/
/* ------------------------------------ */

/** Localized effect names keyed by the rules effect identifier. */
const EFFECT_STATE_KEYS = {
  none: "UNENCUMBERED",
  encumbered: "ENCUMBERED",
  heavily_encumbered: "HEAVILY_ENCUMBERED",
  overburdened: "OVERBURDENED",
};

/**
 * Check whether the bulk rules are still the shipped defaults.
 * @param {object} rules - the normalized bulk rules
 * @returns {boolean} True when the rules equal the shipped defaults
 */
function isDefaultBulkRules(rules) {
  return JSON.stringify(rules) === JSON.stringify(createDefaultRules(ENCUMBRANCE_SYSTEMS.BULK));
}

/**
 * Build the variables available to the bulk threshold formulas.
 * @param {object} actorEntity - the actor being weighed
 * @param {object} values - the computed multipliers and slots
 * @returns {object} The formula context
 */
function buildBulkRuleContext(actorEntity, values) {
  const str = Number(actorEntity.system?.abilities?.str?.value ?? 0) || 0;
  const strMod = Number(actorEntity.system?.abilities?.str?.mod);
  return {
    str,
    strMod: Number.isFinite(strMod) ? strMod : Math.floor((str - 10) / 2),
    sizeMult: values.modForSize,
    strMult: values.strengthMultiplier,
    level: Number(actorEntity.system?.details?.level ?? 0) || 0,
    prof: Number(actorEntity.system?.attributes?.prof ?? 0) || 0,
    lightMult: 0,
    mediumMult: 0,
    heavyMult: 0,
    slots: values.inventorySlot,
    bulkMin: values.minimumBulk,
    cargo: 0,
  };
}

/**
 * Compute the bulk thresholds from the configurable rules.
 * The default rules keep the inventory slot thresholds, the customized formulas are
 * evaluated as written and fall back to the slot thresholds when they cannot be evaluated.
 * @param {object} rules - the normalized bulk rules
 * @param {object} context - the formula context
 * @param {number} inventorySlot - the inventory slots of the actor
 * @returns {number[]} The thresholds in ascending order
 */
function computeBulkThresholds(rules, context, inventorySlot) {
  if (!isDefaultBulkRules(rules)) {
    const evaluated = evaluateThresholds(rules, context);
    if (!evaluated.errors.length && evaluated.thresholds.length) {
      return evaluated.thresholds;
    }
  }
  return [inventorySlot, inventorySlot + Math.floor(inventorySlot / 2)];
}

const MOVEMENT_SPEED_TYPES = ["burrow", "climb", "fly", "swim", "walk"];

export const VariantEncumbranceBulkImpl = {
  /**
   * Recompute the bulk encumbrance state of an actor after a document change.
   * @param {object} actorEntity - the actor to refresh
   * @param {object[]} updatedItems - the items affected by the change
   * @param {object} updatedEffect - the effect affected by the change
   * @param {string} [mode] - the document operation being performed
   * @returns {Promise<void>} A promise resolved once the actor is updated
   */
  updateEncumbrance: async function (actorEntity, updatedItems, updatedEffect, mode = undefined) {
    if (updatedItems && updatedItems.length > 0) {
      for (let i = 0; i < updatedItems.length; i++) {
        const updatedItem = updatedItems ? updatedItems[i] : undefined;
        await VariantEncumbranceBulkImpl._updateEncumbranceInternal(actorEntity, updatedItem, updatedEffect, mode);
      }
    } else {
      await VariantEncumbranceBulkImpl._updateEncumbranceInternal(actorEntity, undefined, updatedEffect, mode);
    }
  },

  /**
   * Apply the bulk encumbrance update to a single actor and its affected items.
   * @param {object} actorEntity - the actor to refresh
   * @param {object} updatedItem - the item affected by the change
   * @param {object} [updatedEffect] - the effect affected by the change
   * @param {string} [mode] - the document operation being performed
   * @returns {Promise<void>} A promise resolved once the actor is updated
   */
  _updateEncumbranceInternal: async function (actorEntity, updatedItem, updatedEffect = undefined, mode = undefined) {
    const inventoryItems = VariantEncumbranceDnd5eHelpers.prepareInventoryItemsFromUpdate(
      actorEntity,
      updatedItem,
      updatedEffect,
      mode,
    );
    if (!inventoryItems || inventoryItems.length <= 0) {
      return;
    }
    if (updatedEffect) {
      await VariantEncumbranceBulkImpl.calculateEncumbranceWithEffect(
        actorEntity,
        inventoryItems,
        false,
        invPlusActive,
      );
    } else {
      VariantEncumbranceBulkImpl.calculateEncumbrance(actorEntity, inventoryItems, false, invPlusActive);
    }

    // Finalize some flag (maybe to remove...)
  },

  /**
   * Calculate the bulk encumbrance of an actor including its active effects.
   * @param {object} actorEntity - the actor to evaluate
   * @param {object[]} inventoryItems - the inventory items to weigh
   * @param {boolean} ignoreCurrency - whether currency bulk is excluded
   * @param {boolean} invPlusActive - whether Inventory Plus is active
   * @returns {Promise<object>} The computed bulk encumbrance data
   */
  calculateEncumbranceWithEffect: async function (
    actorEntity,
    // veItemData: VariantEncumbranceItemData | null,
    inventoryItems,
    ignoreCurrency,
    invPlusActive,
  ) {
    const encumbranceDataBulk = VariantEncumbranceBulkImpl.calculateEncumbrance(
      actorEntity,
      inventoryItems,
      ignoreCurrency,
      invPlusActive,
    );

    // SEEM NOT NECESSARY Add pre check for encumbrance tier
    if (game.settings.get(CONSTANTS.MODULE_ID, "enablePreCheckEncumbranceTier")) {
      if (foundry.utils.hasProperty(actorEntity, `flags.${CONSTANTS.MODULE_ID}.${EncumbranceFlags.DATA_BULK}`)) {
        const encumbranceDataCurrent = actorEntity.getFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.DATA_BULK);
        if (encumbranceDataCurrent.encumbranceTier === encumbranceDataBulk.encumbranceTier) {
          //We ignore all the AE check
          await actorEntity.setFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.DATA_BULK, encumbranceDataBulk);
          return encumbranceDataBulk;
        }
      }
    }

    const enableVarianEncumbranceEffectsOnActorFlag = actorEntity.getFlag(
      CONSTANTS.MODULE_ID,
      EncumbranceFlags.ENABLED_AE_BULK,
    );
    await actorEntity.setFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.DATA_BULK, encumbranceDataBulk);
    // Only the dominant system manages the single encumbrance active effect.
    if (
      enableVarianEncumbranceEffectsOnActorFlag &&
      isDominantEncumbranceSystem(actorEntity, ENCUMBRANCE_SYSTEMS.BULK)
    ) {
      await VariantEncumbranceBulkImpl.manageActiveEffect(actorEntity, encumbranceDataBulk.encumbranceTier);
    }

    return encumbranceDataBulk;
  },

  /**
   * Synchronize the bulk encumbrance active effects of an actor with its tier.
   * @param {object} actorEntity - the actor to update
   * @param {string} encumbranceTier - the encumbrance tier reached
   * @param {string} [effectKey] - the effect to apply, resolved from the bulk rules by default
   * @param {string} [system] - the system owning the effect
   * @param {number} [speedDecreaseOverride] - the speed multiplier to apply instead of the bulk rule
   * @returns {Promise<void>} A promise resolved once the effects are synchronized
   */
  manageActiveEffect: async function (
    actorEntity,
    encumbranceTier,
    effectKey = undefined,
    system = undefined,
    speedDecreaseOverride = undefined,
  ) {
    await VariantEncumbranceDnd5eHelpers.runEffectSync(actorEntity, () =>
      VariantEncumbranceBulkImpl._manageActiveEffectInternal(
        actorEntity,
        encumbranceTier,
        effectKey,
        system,
        speedDecreaseOverride,
      ),
    );
  },

  /**
   * Synchronize the bulk encumbrance active effects of an actor with its tier.
   * The caller must hold the actor effect synchronization lock.
   * @param {object} actorEntity - the actor to update
   * @param {string} encumbranceTier - the encumbrance tier reached
   * @param {string} [effectKey] - the effect to apply, resolved from the bulk rules by default
   * @param {string} [system] - the system owning the effect
   * @param {number} [speedDecreaseOverride] - the speed multiplier to apply instead of the bulk rule
   * @returns {Promise<void>} A promise resolved once the effects are synchronized
   */
  _manageActiveEffectInternal: async function (
    actorEntity,
    encumbranceTier,
    effectKey = undefined,
    system = ENCUMBRANCE_SYSTEMS.BULK,
    speedDecreaseOverride = undefined,
  ) {
    let effectEntityPresent;

    for (const effectEntity of actorEntity.effects) {
      const effectNameToSet = effectEntity.name || effectEntity.label;

      //const effectIsApplied = await VariantEncumbranceDnd5eHelpers.hasEffectAppliedFromId(effectEntity, actorEntity);

      // Remove AE with empty a label but with flag of variant encumbrance ???
      if (!effectNameToSet && foundry.utils.hasProperty(effectEntity, `flags.${CONSTANTS.MODULE_ID}`)) {
        await VariantEncumbranceDnd5eHelpers.removeEffectFromId(effectEntity, actorEntity);
        continue;
      }

      if (!effectNameToSet) {
        continue;
      }

      // Drop the encumbrance effect owned by another system: only the dominant system keeps
      // its effect applied, so a stale effect of a previously dominant system is removed.
      if (isForeignSystemEffect(effectEntity, system)) {
        await VariantEncumbranceDnd5eHelpers.removeEffectFromId(effectEntity, actorEntity);
        continue;
      }

      // Remove all encumbrance effect renamed from the player
      if (
        // encumbranceData.encumbranceTier &&

        effectEntity.flags &&
        foundry.utils.hasProperty(effectEntity, `flags.${CONSTANTS.MODULE_ID}`) &&
        effectNameToSet !== ENCUMBRANCE_STATE.UNENCUMBERED &&
        effectNameToSet !== ENCUMBRANCE_STATE.ENCUMBERED &&
        effectNameToSet !== ENCUMBRANCE_STATE.HEAVILY_ENCUMBERED &&
        effectNameToSet !== ENCUMBRANCE_STATE.OVERBURDENED
      ) {
        await VariantEncumbranceDnd5eHelpers.removeEffectFromId(effectEntity, actorEntity);
        continue;
      }

      // Remove Old settings

      if (effectEntity.flags && foundry.utils.hasProperty(effectEntity, `flags.VariantEncumbrance`)) {
        await VariantEncumbranceDnd5eHelpers.removeEffectFromId(effectEntity, actorEntity);
        continue;
      }

      // Ignore all non encumbrance effect renamed from the player (again)
      if (
        !foundry.utils.hasProperty(effectEntity, `flags.${CONSTANTS.MODULE_ID}`) &&
        effectNameToSet !== ENCUMBRANCE_STATE.UNENCUMBERED &&
        effectNameToSet !== ENCUMBRANCE_STATE.ENCUMBERED &&
        effectNameToSet !== ENCUMBRANCE_STATE.HEAVILY_ENCUMBERED &&
        effectNameToSet !== ENCUMBRANCE_STATE.OVERBURDENED
      ) {
        continue;
      }

      // Remove encumbrance effect with same name used in this module, leaving the native
      // dnd5e encumbrance status effect to the system
      if (
        !foundry.utils.hasProperty(effectEntity, `flags.${CONSTANTS.MODULE_ID}`) &&
        !isNativeEncumbranceEffect(effectEntity) &&
        (effectNameToSet === ENCUMBRANCE_STATE.UNENCUMBERED ||
          effectNameToSet === ENCUMBRANCE_STATE.ENCUMBERED ||
          effectNameToSet === ENCUMBRANCE_STATE.HEAVILY_ENCUMBERED ||
          effectNameToSet === ENCUMBRANCE_STATE.OVERBURDENED)
      ) {
        await VariantEncumbranceDnd5eHelpers.removeEffectFromId(effectEntity, actorEntity);
        continue;
      }

      if (
        foundry.utils.hasProperty(effectEntity, `flags.${CONSTANTS.MODULE_ID}`) &&
        (effectNameToSet === ENCUMBRANCE_STATE.UNENCUMBERED ||
          effectNameToSet === ENCUMBRANCE_STATE.ENCUMBERED ||
          effectNameToSet === ENCUMBRANCE_STATE.HEAVILY_ENCUMBERED ||
          effectNameToSet === ENCUMBRANCE_STATE.OVERBURDENED)
      ) {
        if (!effectEntityPresent) {
          effectEntityPresent = effectEntity;
        } else {
          await VariantEncumbranceDnd5eHelpers.removeEffectFromId(effectEntityPresent, actorEntity);
          effectEntityPresent = effectEntity;
        }
      }
    }

    const resolvedEffectKey = effectKey ?? getEffectForTier(readRules(ENCUMBRANCE_SYSTEMS.BULK), encumbranceTier);
    let effectName = ENCUMBRANCE_STATE[EFFECT_STATE_KEYS[resolvedEffectKey]] ?? null;

    if (!game.settings.get(CONSTANTS.MODULE_ID, "useVariantEncumbrance")) {
      effectName = ENCUMBRANCE_STATE.UNENCUMBERED;
    }

    if (effectName && effectName !== "") {
      if (effectName === effectEntityPresent?.name) {
        // Skip if name is the same and the active effect is already present.
      } else {
        if (effectName === ENCUMBRANCE_STATE.UNENCUMBERED) {
          if (effectEntityPresent?.id) {
            const effectIsApplied1 = await VariantEncumbranceDnd5eHelpers.hasEffectAppliedFromId(
              effectEntityPresent,
              actorEntity,
            );
            if (effectIsApplied1) {
              await VariantEncumbranceDnd5eHelpers.removeEffectFromId(effectEntityPresent, actorEntity);
            }
          }
        } else {
          if (effectEntityPresent?.id) {
            const effectIsApplied2 = await VariantEncumbranceDnd5eHelpers.hasEffectAppliedFromId(
              effectEntityPresent,
              actorEntity,
            );
            if (effectIsApplied2) {
              await VariantEncumbranceDnd5eHelpers.removeEffectFromId(effectEntityPresent, actorEntity);
            }
          }
          const effectIsApplied3 = await VariantEncumbranceDnd5eHelpers.hasEffectApplied(effectName, actorEntity);
          if (!effectIsApplied3) {
            const origin = `Actor.${actorEntity.id}`;
            await VariantEncumbranceBulkImpl.addEffect(
              effectName,
              actorEntity,
              origin,
              encumbranceTier,
              system,
              speedDecreaseOverride,
            );
          }
        }
      }
    }
  },

  /**
   * Compute the level and percentage of encumbrance for an Actor.
   * THIS FUNCTION IS INTEGRATED WITH THE CORE FUNCTIONALITY
   *
   * Optionally include the weight of carried currency across all denominations by applying the standard rule
   * from the PHB pg. 143
   * @param {Object} actorData      The data object for the Actor being rendered
   * @returns {{totalWeight, totalWeightToDisplay, lightMax, mediumMax, heavyMax, encumbranceTier, speedDecrease, unit, inventorySlot, minimumBulk, encumbrance, mapItemEncumbrance}}  An object describing the character's encumbrance level
   * @private
   */
  calculateEncumbrance: function (
    actorEntity,
    // veItemData: VariantEncumbranceItemData | null,
    inventoryItems,
    ignoreCurrency,
    invPlusActiveTmp,
    forceWeightCalculation = false,
  ) {
    const mapItemEncumbrance = {};
    const enableVarianEncumbranceWeightBulkOnActorFlag = actorEntity.getFlag(
      CONSTANTS.MODULE_ID,
      EncumbranceFlags.ENABLED_WE_BULK,
    );
    const doNotIncreaseWeightByQuantityForNoAmmunition = game.settings.get(
      CONSTANTS.MODULE_ID,
      "doNotIncreaseWeightByQuantityForNoAmmunition",
    );
    const useStrValueInsteadStrModOnBulk = game.settings.get(CONSTANTS.MODULE_ID, "useStrValueInsteadStrModOnBulk");
    const useEquippedUnequippedItemCollectionFeature = game.settings.get(
      CONSTANTS.MODULE_ID,
      "useEquippedUnequippedItemCollectionFeature",
    );
    if (!enableVarianEncumbranceWeightBulkOnActorFlag && !forceWeightCalculation) {
      return actorEntity.getFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.DATA_BULK) || {};
    } else if (enableVarianEncumbranceWeightBulkOnActorFlag || forceWeightCalculation) {
      const invPlusCategoriesWeightToAdd = new Map();

      // START TOTAL WEIGHT
      // Get the total weight from items
      const physicalItems = ["weapon", "equipment", "consumable", "tool", "backpack", "loot", "container"];
      // let totalWeight = actorEntity.items.reduce((weight, item) => {
      let totalWeight = inventoryItems.reduce((weight, item) => {
        if (!physicalItems.includes(item.type)) {
          return weight;
        }
        if (item.system.container) {
          return weight;
        }

        let itemQuantity = getItemQuantity(item);
        let itemWeight = getItemBulk(item);

        const isEquipped = item.system.equipped ? true : false;
        const isProficient = item.system.proficient ? item.system.proficient : false;

        let backpackManager = retrieveBackPackManagerItem(item);
        if (backpackManager) {
          // Does the weight of the items in the container carry over to the actor?
          const weightless = isWeightlessContainer(item);
          // const backpackManagerWeight =
          // 	API.calculateBulkOnActor(backpackManager)?.totalWeight ?? itemWeight;
          const backpackManagerWeight = calculateBackPackManagerBulk(item, backpackManager, ignoreCurrency);
          itemWeight = weightless ? itemWeight : itemWeight + backpackManagerWeight;

          itemWeight = VariantEncumbranceDnd5eHelpers.manageCustomCodeFeature(item, itemWeight, true);
          itemWeight = VariantEncumbranceDnd5eHelpers.manageEquippedAndUnEquippedFeature(item, itemWeight);

          Logger.debug(
            `Is BackpackManager! Actor '${actorEntity.name}', Item '${item.name}' : Quantity = ${itemQuantity}, Weight = ${itemWeight}`,
          );
          mapItemEncumbrance[item.id] = itemQuantity * itemWeight;
          if (
            foundry.utils.getProperty(item, `flags.${CONSTANTS.MODULE_ID}.${CONSTANTS.FLAGS.ITEM.bulk}`) !== itemWeight
          ) {
            // NOTE IS ASYNC
            item.setFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.ITEM.bulk, itemWeight);
          }
          return weight + itemQuantity * itemWeight;
        }

        Logger.debug(
          `Actor '${actorEntity.name}', Item '${item.name}' : Quantity = ${itemQuantity}, Weight = ${itemWeight}`,
        );

        // let ignoreEquipmentCheck = false;

        // External modules calculation
        let ignoreQuantityCheckForItemCollection = false;
        // Start Item container check
        if (foundry.utils.hasProperty(item, `flags.itemcollection`) && itemContainerActive) {
          itemWeight = calcBulkItemCollection(
            item,
            useEquippedUnequippedItemCollectionFeature,
            ignoreCurrency,
            doNotIncreaseWeightByQuantityForNoAmmunition,
          );
          ignoreQuantityCheckForItemCollection = true;
        }
        // End Item container check
        else {
          itemWeight = VariantEncumbranceDnd5eHelpers.manageCustomCodeFeature(item, itemWeight, true);
          itemWeight = VariantEncumbranceDnd5eHelpers.manageEquippedAndUnEquippedFeature(item, itemWeight);

          // Feature: Do Not increase weight by quantity for no ammunition item
          if (doNotIncreaseWeightByQuantityForNoAmmunition) {
            if (getItemSubtype(item) !== "ammo") {
              itemQuantity = 1;
            }
          }
        }
        // Start inventory+ module is active
        if (invPlusActiveTmp) {
          // Retrieve flag 'categorys' from inventory plus module
          const inventoryPlusCategories = actorEntity.getFlag(CONSTANTS.INVENTORY_PLUS_MODULE_ID, "categorys");
          if (inventoryPlusCategories) {
            // "weapon", "equipment", "consumable", "tool", "backpack", "loot"
            let actorHasCustomCategories = false;
            for (const categoryId in inventoryPlusCategories) {
              const section = inventoryPlusCategories[categoryId];
              if (
                // This is a error from the inventory plus developer flags stay on 'item' not on the 'item'

                item.flags &&
                item.flags[CONSTANTS.INVENTORY_PLUS_MODULE_ID]?.category === categoryId
              ) {
                // Ignore weight
                if (section?.ignoreBulk === true) {
                  itemWeight = 0;
                  // ignoreEquipmentCheck = true;
                }
                // EXIT FOR
                actorHasCustomCategories = true;
              }

              // Inherent weight
              if (section?.ownBulk > 0) {
                if (!invPlusCategoriesWeightToAdd.has(categoryId)) {
                  invPlusCategoriesWeightToAdd.set(categoryId, section.ownBulk);
                }
              }
              if (actorHasCustomCategories) {
                break;
              }
            }
            if (!actorHasCustomCategories) {
              for (const categoryId in inventoryPlusCategories) {
                if (item.type === categoryId) {
                  const section = inventoryPlusCategories[categoryId];
                  // Ignore weight
                  if (section?.ignoreBulk === true) {
                    itemWeight = 0;
                    // ignoreEquipmentCheck = true;
                  }
                  // Inherent weight
                  if (section?.ownBulk > 0) {
                    if (!invPlusCategoriesWeightToAdd.has(categoryId)) {
                      invPlusCategoriesWeightToAdd.set(categoryId, section.ownBulk);
                    }
                  }
                  // EXIT FOR
                  break;
                }
              }
            }
          }
        }
        // End Inventory+ module is active

        // End External modules calculation

        let appliedWeight;
        if (ignoreQuantityCheckForItemCollection) {
          appliedWeight = itemWeight;
          Logger.debug(
            `Actor '${actorEntity.name}', Item '${item.name}', Equipped '${isEquipped}', Proficient ${isProficient} :
               1 * ${itemWeight} = ${appliedWeight} on total ${weight} => ${weight + appliedWeight}`,
          );
        } else {
          appliedWeight = itemQuantity * itemWeight;
          Logger.debug(
            `Actor '${actorEntity.name}', Item '${item.name}', Equipped '${isEquipped}', Proficient ${isProficient} :
               ${itemQuantity} * ${itemWeight} = ${appliedWeight} on total ${weight} => ${weight + appliedWeight}`,
          );
        }

        mapItemEncumbrance[item.id] = appliedWeight;
        if (
          foundry.utils.getProperty(item, `flags.${CONSTANTS.MODULE_ID}.${CONSTANTS.FLAGS.ITEM.bulk}`) !== itemWeight
        ) {
          // NOTE IS ASYNC
          item.setFlag(CONSTANTS.MODULE_ID, CONSTANTS.FLAGS.ITEM.bulk, itemWeight);
        }
        return weight + appliedWeight;
      }, 0);

      // Start inventory+ module is active 2
      if (invPlusActiveTmp) {
        for (const [key, value] of invPlusCategoriesWeightToAdd) {
          Logger.debug(`Actor '${actorEntity.name}', Category '${key}' : ${value} => ${totalWeight + value}`);
          totalWeight = totalWeight + value;
        }
      }
      // End inventory+ module is active 2
      // END TOTAL WEIGHT

      // [Optional] add Currency Weight (for non-transformed actors)
      if (
        !ignoreCurrency &&
        game.settings.get(CONSTANTS.MODULE_ID, "enableCurrencyWeight") &&
        isCurrencyWeightEnabled() &&
        actorEntity.system.currency
      ) {
        const currency = actorEntity.system.currency;
        const numCoins = Object.values(currency).reduce((val, denom) => val + Math.max(denom, 0), 0);

        // const currencyPerWeight = game.settings.get('dnd5e', 'metricWeightUnits')
        // ? game.settings.get(CONSTANTS.MODULE_ID, 'fakeMetricSystem')
        // 	? game.settings.get(CONSTANTS.MODULE_ID, 'currencyWeight')
        // 	: game.settings.get(CONSTANTS.MODULE_ID, 'currencyWeightMetric')
        // : game.settings.get(CONSTANTS.MODULE_ID, 'currencyWeight');
        const currencyPerWeight = game.settings.get(CONSTANTS.MODULE_ID, "currencyWeightBulk") ?? 100;
        if (currencyPerWeight === 0) {
          totalWeight += 0;
        } else {
          totalWeight += numCoins / currencyPerWeight;
        }
        Logger.debug(
          `Actor '${actorEntity.name}' : ${numCoins} / ${currencyPerWeight} = ${
            currencyPerWeight === 0 ? 0 : numCoins / currencyPerWeight
          } => ${totalWeight}`,
        );
      }

      // Compute Encumbrance percentage
      totalWeight = totalWeight.toNearest(0.1);
      Logger.debug(`Actor '${actorEntity.name}' => ${totalWeight}`);

      let minimumBulk;
      let inventorySlot;

      const sizeOri = actorEntity.system.traits.size;
      let size = sizeOri;
      // Manage pworful build for bulk inveotry slot

      if (actorEntity.flags?.dnd5e?.powerfulBuild) {
        if (size === "tiny") {
          size = "sm";
        } else if (size === "sm") {
          size = "med";
        } else if (size === "med") {
          size = "lg";
        } else if (size === "lg") {
          size = "huge";
        } else if (size === "huge") {
          size = "grg";
        } else if (size === "grg") {
          size = "grg";
        }
      }

      if (actorEntity.type === EncumbranceActorType.CHARACTER) {
        if (size === "tiny") {
          minimumBulk = 5;

          inventorySlot =
            6 +
            (useStrValueInsteadStrModOnBulk
              ? actorEntity.system.abilities.str.value
              : actorEntity.system.abilities.str.mod);
        } else if (size === "sm") {
          minimumBulk = 10;

          inventorySlot =
            14 +
            (useStrValueInsteadStrModOnBulk
              ? actorEntity.system.abilities.str.value
              : actorEntity.system.abilities.str.mod);
        } else if (size === "med") {
          minimumBulk = 20;

          inventorySlot =
            18 +
            (useStrValueInsteadStrModOnBulk
              ? actorEntity.system.abilities.str.value
              : actorEntity.system.abilities.str.mod);
        } else if (size === "lg") {
          minimumBulk = 40;

          inventorySlot =
            22 +
            (useStrValueInsteadStrModOnBulk
              ? actorEntity.system.abilities.str.value
              : actorEntity.system.abilities.str.mod * 2);
        } else if (size === "huge") {
          minimumBulk = 80;

          inventorySlot =
            30 +
            (useStrValueInsteadStrModOnBulk
              ? actorEntity.system.abilities.str.value
              : actorEntity.system.abilities.str.mod * 4);
        } else if (size === "grg") {
          minimumBulk = 160;

          inventorySlot =
            46 +
            (useStrValueInsteadStrModOnBulk
              ? actorEntity.system.abilities.str.value
              : actorEntity.system.abilities.str.mod * 8);
        } else {
          minimumBulk = 20;

          inventorySlot =
            18 +
            (useStrValueInsteadStrModOnBulk
              ? actorEntity.system.abilities.str.value
              : actorEntity.system.abilities.str.mod);
        }
      } else if (actorEntity.type === EncumbranceActorType.VEHICLE) {
        // const capacityCargo = retrieveVehicleCargoCapacity(actorEntity);
        if (size === "tiny") {
          minimumBulk = 20;

          inventorySlot = 20;
        } else if (size === "sm") {
          minimumBulk = 60;

          inventorySlot = 60;
        } else if (size === "med") {
          minimumBulk = 180;

          inventorySlot = 180;
        } else if (size === "lg") {
          minimumBulk = 540;

          inventorySlot = 540;
        } else if (size === "huge") {
          minimumBulk = 1620;

          inventorySlot = 1620;
        } else if (size === "grg") {
          minimumBulk = 4860;

          inventorySlot = 4860;
        } else {
          minimumBulk = 180;

          inventorySlot = 180;
        }
      } else {
        // Like character by default
        if (size === "tiny") {
          minimumBulk = 5;

          inventorySlot =
            6 +
            (useStrValueInsteadStrModOnBulk
              ? actorEntity.system.abilities.str.value
              : actorEntity.system.abilities.str.mod);
        } else if (size === "sm") {
          minimumBulk = 10;

          inventorySlot =
            14 +
            (useStrValueInsteadStrModOnBulk
              ? actorEntity.system.abilities.str.value
              : actorEntity.system.abilities.str.mod);
        } else if (size === "med") {
          minimumBulk = 20;

          inventorySlot =
            18 +
            (useStrValueInsteadStrModOnBulk
              ? actorEntity.system.abilities.str.value
              : actorEntity.system.abilities.str.mod);
        } else if (size === "lg") {
          minimumBulk = 40;

          inventorySlot =
            22 +
            (useStrValueInsteadStrModOnBulk
              ? actorEntity.system.abilities.str.value
              : actorEntity.system.abilities.str.mod * 2);
        } else if (size === "huge") {
          minimumBulk = 80;

          inventorySlot =
            30 +
            (useStrValueInsteadStrModOnBulk
              ? actorEntity.system.abilities.str.value
              : actorEntity.system.abilities.str.mod * 4);
        } else if (size === "grg") {
          minimumBulk = 160;

          inventorySlot =
            46 +
            (useStrValueInsteadStrModOnBulk
              ? actorEntity.system.abilities.str.value
              : actorEntity.system.abilities.str.mod * 8);
        } else {
          minimumBulk = 20;

          inventorySlot =
            18 +
            (useStrValueInsteadStrModOnBulk
              ? actorEntity.system.abilities.str.value
              : actorEntity.system.abilities.str.mod);
        }
      }

      if (inventorySlot < minimumBulk) {
        inventorySlot = minimumBulk;
      }

      let modForSize = 1; //actorEntity.system.abilities.str.value;
      if (game.settings.get(CONSTANTS.MODULE_ID, "sizeMultipliers")) {
        modForSize = getSizeCapacityMultiplier(actorEntity.system.traits.size);
        // Powerful build support

        if (actorEntity.flags?.dnd5e?.powerfulBuild) {
          //jshint ignore:line
          // mod *= 2;
          modForSize = Math.min(modForSize * 2, 8);
        }
      }

      let strengthMultiplier = 1;
      if (game.settings.get(CONSTANTS.MODULE_ID, "useStrengthMultiplier")) {
        const unitSystem = getUnitSystem();
        strengthMultiplier =
          unitSystem === "metric"
            ? game.settings.get(CONSTANTS.MODULE_ID, "fakeMetricSystem")
              ? game.settings.get(CONSTANTS.MODULE_ID, "strengthMultiplier")
              : game.settings.get(CONSTANTS.MODULE_ID, "strengthMultiplierMetric")
            : game.settings.get(CONSTANTS.MODULE_ID, "strengthMultiplier");
      }
      const displayedUnits = game.settings.get(CONSTANTS.MODULE_ID, "unitsBulk");
      const bulkRules = readRules(ENCUMBRANCE_SYSTEMS.BULK);
      const bulkContext = buildBulkRuleContext(actorEntity, {
        modForSize,
        strengthMultiplier,
        inventorySlot,
        minimumBulk,
      });
      const bulkThresholds = computeBulkThresholds(bulkRules, bulkContext, inventorySlot);
      const lightMax = 0; // The bulk system has no light tier
      const mediumMax = bulkThresholds[0];
      const heavyMax = bulkThresholds[bulkThresholds.length - 1];

      const encumbranceTier = getTierForThresholds(totalWeight, bulkThresholds);

      let max;
      let pct;
      const totalWeightOriginal = totalWeight;

      if (actorEntity.type === EncumbranceActorType.CHARACTER) {
        // ==================
        // CHARACTER
        // ==================
        // const max = (actorEntity.system.abilities.str.value * strengthMultiplier * modForSize).toNearest(0.1);

        max = actorEntity.system.abilities.str.value * strengthMultiplier * modForSize;
        const daeValueAttributeEncumbranceMax =
          daeActive && game.settings.get(CONSTANTS.MODULE_ID, "enableDAEIntegration")
            ? retrieveAttributeEncumbranceMax(actorEntity, max)
            : 0;
        if (daeValueAttributeEncumbranceMax && daeValueAttributeEncumbranceMax > 0) {
          max = daeValueAttributeEncumbranceMax;
        }
        pct = Math.clamp((totalWeight * 100) / max, 0, 100);
      } else if (actorEntity.type === EncumbranceActorType.VEHICLE) {
        // ===============================
        // VEHICLE
        // ===============================

        const capacityCargo = retrieveVehicleCargoCapacity(actorEntity);
        // Compute overall encumbrance
        // const max = actorData.system.attributes.capacity.cargo;
        max = capacityCargo * strengthMultiplier * modForSize;
        const daeValueAttributeCapacityCargo =
          daeActive && game.settings.get(CONSTANTS.MODULE_ID, "enableDAEIntegration")
            ? retrieveAttributeCapacityCargo(actorEntity, max)
            : 0;
        if (daeValueAttributeCapacityCargo && daeValueAttributeCapacityCargo > 0) {
          max = daeValueAttributeCapacityCargo;
        }
        pct = Math.clamp((totalWeightOriginal * 100) / max, 0, 100);
      } else {
        // ===========================
        // NO CHARACTER, NO VEHICLE (BY DEFAULT THE CHARACTER)
        // ===========================
        // const max = (actorEntity.system.abilities.str.value * strengthMultiplier * modForSize).toNearest(0.1);

        max = actorEntity.system.abilities.str.value * strengthMultiplier * modForSize;
        const daeValueAttributeEncumbranceMax =
          daeActive && game.settings.get(CONSTANTS.MODULE_ID, "enableDAEIntegration")
            ? retrieveAttributeEncumbranceMax(actorEntity, max)
            : 0;
        if (daeValueAttributeEncumbranceMax && daeValueAttributeEncumbranceMax > 0) {
          max = daeValueAttributeEncumbranceMax;
        }
        pct = Math.clamp((totalWeight * 100) / max, 0, 100);
      }

      const dataEncumbrance = {
        value: totalWeightOriginal.toNearest(0.1),
        max: max.toNearest(0.1),
        pct: pct,
        encumbered: encumbranceTier !== ENCUMBRANCE_TIERS.NONE,
      };

      const encumbranceData = {
        totalWeight: totalWeightOriginal.toNearest(0.1),
        totalWeightToDisplay: totalWeight.toNearest(0.1),
        lightMax: lightMax.toNearest(0.1),
        mediumMax: mediumMax.toNearest(0.1),
        heavyMax: heavyMax.toNearest(0.1),
        thresholds: bulkThresholds,
        encumbranceTier: encumbranceTier,
        speedDecrease: 0,
        unit: displayedUnits,
        inventorySlot: inventorySlot,
        minimumBulk: minimumBulk,
        encumbrance: dataEncumbrance,
        mapItemEncumbrance: mapItemEncumbrance,
      };
      Logger.debug(JSON.stringify(encumbranceData));
      return encumbranceData;
    } else {
      throw new Logger.error("Something is wrong");
    }
  },

  /**
   * Adds dynamic effects for specific effects
   *
   * @param {string} effectName - the encumbrance state name
   * @param {object} actor - the effected actor
   * @param {number} speedDecrease - the speed penalty to apply
   */
  addDynamicEffects: async function (effectName, actor, speedDecrease) {
    // const invMidiQol = game.modules.get(CONSTANTS.MIDI_QOL_MODULE_ID)?.active;
    switch (effectName.toLowerCase()) {
      case ENCUMBRANCE_STATE.ENCUMBERED.toLowerCase():
      case ENCUMBRANCE_STATE.HEAVILY_ENCUMBERED.toLowerCase(): {
        let effect;
        if (invMidiQol) {
          effect = VariantEncumbranceBulkImpl._bulkHeavilyEncumbered();
        } else {
          effect = VariantEncumbranceBulkImpl._bulkHeavilyEncumberedNoMidi();
        }
        const speedDecreased =
          speedDecrease > 0 ? speedDecrease : game.settings.get(CONSTANTS.MODULE_ID, "heavyWeightDecreaseBulk");
        VariantEncumbranceBulkImpl._addEncumbranceEffects(effect, actor, speedDecreased);
        return effect;
      }
      case ENCUMBRANCE_STATE.UNENCUMBERED.toLowerCase(): {
        return null;
      }
      case ENCUMBRANCE_STATE.OVERBURDENED.toLowerCase(): {
        let effect;
        if (invMidiQol) {
          effect = VariantEncumbranceBulkImpl._bulkOverburdenedEncumbered();
        } else {
          effect = VariantEncumbranceBulkImpl._bulkOverburdenedEncumberedNoMidi();
        }
        VariantEncumbranceBulkImpl._addEncumbranceEffectsOverburdened(effect);
        return effect;
      }
      default: {
        throw new Logger.error("The effect name '" + effectName + "' is not recognized");
      }
    }
  },

  /**
   * Build the heavily encumbered bulk tier configuration.
   * @returns {object} The heavily encumbered tier data
   */
  _bulkHeavilyEncumbered: function () {
    return new Effect({
      name: ENCUMBRANCE_STATE.HEAVILY_ENCUMBERED,
      description: Logger.i18n(`${CONSTANTS.MODULE_ID}.effect.description.heavily_encumbered`),
      icon: "icons/svg/downgrade.svg",
      isDynamic: true,
      transfer: true,
      changes: [
        {
          key: "flags.midi-qol.disadvantage.attack.str",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.attack.dex",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.attack.con",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.ability.check.str",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.ability.check.dex",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.ability.check.con",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.ability.save.str",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.ability.save.dex",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.ability.save.con",
          type: "custom",
          value: "1",
        },
      ],
    });
  },

  /**
   * Build the heavily encumbered bulk tier configuration used when MidiQOL is absent.
   * @returns {object} The heavily encumbered tier data
   */
  _bulkHeavilyEncumberedNoMidi: function () {
    return new Effect({
      name: ENCUMBRANCE_STATE.HEAVILY_ENCUMBERED,
      description: Logger.i18n(`${CONSTANTS.MODULE_ID}.effect.description.heavily_encumbered`),
      icon: "icons/svg/downgrade.svg",
      isDynamic: true,
      transfer: true,
      changes: [],
    });
  },

  /**
   * Build the overburdened bulk tier configuration.
   * @returns {object} The overburdened tier data
   */
  _bulkOverburdenedEncumbered: function () {
    return new Effect({
      name: ENCUMBRANCE_STATE.OVERBURDENED,
      description: Logger.i18n(`${CONSTANTS.MODULE_ID}.effect.description.overburdened`),
      // icon: 'icons/svg/hazard.svg',
      icon: "icons/tools/smithing/anvil.webp",
      isDynamic: true,
      transfer: true,
      changes: [
        {
          key: "flags.midi-qol.disadvantage.attack.str",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.attack.dex",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.attack.con",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.ability.check.str",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.ability.check.dex",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.ability.check.con",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.ability.save.str",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.ability.save.dex",
          type: "custom",
          value: "1",
        },
        {
          key: "flags.midi-qol.disadvantage.ability.save.con",
          type: "custom",
          value: "1",
        },
      ],
    });
  },

  /**
   * Build the overburdened bulk tier configuration used when MidiQOL is absent.
   * @returns {object} The overburdened tier data
   */
  _bulkOverburdenedEncumberedNoMidi: function () {
    return new Effect({
      name: ENCUMBRANCE_STATE.OVERBURDENED,
      description: Logger.i18n(`${CONSTANTS.MODULE_ID}.effect.description.overburdened`),
      // icon: 'icons/svg/hazard.svg',
      icon: "icons/tools/smithing/anvil.webp",
      isDynamic: true,
      transfer: true,
      changes: [],
    });
  },

  /**
   * Add a bulk encumbrance active effect to an actor.
   * @param {object} effect - the effect template to apply
   * @param {object} actor - the actor receiving the effect
   * @param {number} value - the effect value to apply
   * @returns {Promise<void>} A promise resolved once the effect is applied
   */
  _addEncumbranceEffects: function (effect, actor, value) {
    const movement = actor.system.attributes.movement;
    for (const type of MOVEMENT_SPEED_TYPES) {
      const speed = Number(getMovementSpeed(movement, type)) || 0;
      effect.changes.push({
        key: getMovementSpeedKey(type),
        type: "override",
        value: `${speed * value}`,
      });
    }
  },

  /**
   * Add the overburdened bulk encumbrance active effect to an actor.
   * @param {object} effect - the effect template to apply
   * @returns {Promise<void>} A promise resolved once the effect is applied
   */
  _addEncumbranceEffectsOverburdened: function (effect) {
    for (const type of MOVEMENT_SPEED_TYPES) {
      effect.changes.push({
        key: getMovementSpeedKey(type),
        type: "override",
        value: "0",
      });
    }
  },

  /**
   * Adds the effect with the provided name to an actor matching the provided
   * UUID
   *
   * @param {string} effectName - the name of the effect to add
   * @param {object} actor - the actor to add the effect to
   * @param {string} origin - the origin uuid recorded on the effect
   * @param {string} encumbranceTier - the encumbrance tier driving the effect data
   */
  async addEffect(
    effectName,
    actor,
    origin,
    encumbranceTier,
    system = ENCUMBRANCE_SYSTEMS.BULK,
    speedDecreaseOverride = undefined,
  ) {
    const bulkRules = readRules(ENCUMBRANCE_SYSTEMS.BULK);
    let speedDecrease = speedDecreaseOverride ?? 1;
    if (encumbranceTier > 0 && speedDecreaseOverride === undefined) {
      if (isDefaultBulkRules(bulkRules)) {
        speedDecrease =
          encumbranceTier <= bulkRules.thresholds.length - 1
            ? game.settings.get(CONSTANTS.MODULE_ID, "heavyWeightDecreaseBulk")
            : null;
      } else {
        const row = bulkRules.thresholds[Math.min(encumbranceTier, bulkRules.thresholds.length) - 1];
        speedDecrease = row?.speedDecrease ?? 1;
      }
    }
    const effect = await VariantEncumbranceBulkImpl.addDynamicEffects(effectName, actor, speedDecrease);
    if (effect) {
      effect.flags = {
        [CONSTANTS.MODULE_ID]: {
          tier: encumbranceTier,
          system: system,
        },
      };
      effect.isTemporary = true;
      effectName = Logger.i18n(effectName);
      if (!origin) {
        origin = `Actor.${actor.id}`;
      }
      effect.origin = effect.origin ? effect.origin : origin;
      effect.overlay = false;
      if (await VariantEncumbranceDnd5eHelpers.hasEffectApplied(effectName, actor)) {
        return undefined;
      }
      // Create the Convenient Effects flags
      let ceFlags = {};
      // if (!isNewerVersion(game.version, "10.999")) {
      //   ceFlags = {
      //     core: {
      //       statusId: `Convenient Effect: ${effectName}`,
      //     },
      //   };
      // }
      ceFlags[CONSTANTS.DFREDS_CONVENIENT_EFFECTS_MODULE_ID] = {};
      ceFlags[CONSTANTS.DFREDS_CONVENIENT_EFFECTS_MODULE_ID][CONSTANTS.DFREDS_CONVENIENT_EFFECTS.FLAGS.DESCRIPTION] =
        effect.description;
      ceFlags[CONSTANTS.DFREDS_CONVENIENT_EFFECTS_MODULE_ID][CONSTANTS.DFREDS_CONVENIENT_EFFECTS.FLAGS.IS_CONVENIENT] =
        true;
      ceFlags[CONSTANTS.DFREDS_CONVENIENT_EFFECTS_MODULE_ID][CONSTANTS.DFREDS_CONVENIENT_EFFECTS.FLAGS.IS_DYNAMIC] =
        effect.isDynamic;
      ceFlags[CONSTANTS.DFREDS_CONVENIENT_EFFECTS_MODULE_ID][CONSTANTS.DFREDS_CONVENIENT_EFFECTS.FLAGS.IS_VIEWABLE] =
        effect.isViewable;
      ceFlags[CONSTANTS.DFREDS_CONVENIENT_EFFECTS_MODULE_ID][CONSTANTS.DFREDS_CONVENIENT_EFFECTS.FLAGS.NESTED_EFFECTS] =
        effect.nestedEffects;
      ceFlags[CONSTANTS.DFREDS_CONVENIENT_EFFECTS_MODULE_ID][CONSTANTS.DFREDS_CONVENIENT_EFFECTS.FLAGS.SUB_EFFECTS] =
        effect.subEffects;

      const changes = effect._handleIntegrations();
      const duration = {
        rounds: ~~(effect.rounds ?? effect.seconds / CONFIG.time.roundTime),
        seconds: ~~effect.seconds,
        startRound: game.combat?.round,
        startTime: game.time.worldTime,
        startTurn: game.combat?.turn,
        turns: ~~effect.turns,
      };
      // Create the ActiveEffect document
      // @league-of-foundry-developers is behind the curve here,
      // so we have to resort to some ts-ignores
      let activeEffectData = new CONFIG.ActiveEffect.documentClass({
        system: { changes: changes },
        disabled: false,
        duration: duration,
        flags: foundry.utils.mergeObject(ceFlags, effect.flags),
        icon: effect.icon, // icon

        name: effectName, // label
        origin: origin, // origin
        transfer: false,

        statuses: [`Convenient Effect: ${effectName}`],
      });

      const activeEffectsAdded = (await actor.createEmbeddedDocuments("ActiveEffect", [activeEffectData])) || [];

      return activeEffectsAdded[0];
    }
    return undefined;
  },

  /**
   * Render the bulk encumbrance information on an item sheet.
   * @param {object} app - the item sheet application
   * @param {object} html - the rendered sheet markup
   * @param {object} _data - the sheet render data
   * @param {object} _itemTmp - the temporary item document
   * @returns {void} Nothing
   */
  renderItemSheet(app, html, _data, _itemTmp) {
    const doNotShowCustomizedWeightOnItemSheet = game.settings.get(
      CONSTANTS.MODULE_ID,
      "doNotShowCustomizedWeightOnItemSheet",
    );
    if (!game.user.isGM && doNotShowCustomizedWeightOnItemSheet) {
      Logger.debug(`renderItemSheetBulkSystem | OFF`);
      return;
    }
    // Size
    const item = app.object ?? app.document;
    // const options = [];
    // options.push(
    //   `<option data-image="icons/svg/mystery-man.svg" value="">${Logger.i18n(`${CONSTANTS.MODULE_ID}.default`)}</option>`,
    // );
    const weight = getItemWeight(item); //data.weight.value ?? 0;
    let suggestedBulkWeight = 0;
    const suggestedBulk = checkBulkCategory(weight, item);
    if (suggestedBulk) {
      suggestedBulkWeight = suggestedBulk.bulk;
    }
    // NOTE: we use the parent no the data
    const displayedUnits = game.settings.get(CONSTANTS.MODULE_ID, "unitsBulk");
    let bulk = foundry.utils.getProperty(item, `flags.${CONSTANTS.MODULE_ID}.${CONSTANTS.FLAGS.ITEM.bulk}`) ?? 0;
    if (bulk <= 0 && game.settings.get(CONSTANTS.MODULE_ID, "automaticApplySuggestedBulk")) {
      bulk = suggestedBulkWeight;
    }

    const suggestedBulkValueS = Logger.i18nFormat(`${CONSTANTS.MODULE_ID}.label.bulk.suggestedValue`, {
      suggestedBulkWeight: suggestedBulkWeight,
    });

    let bulkLabel = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.bulk.VEBulk`) + " (" + displayedUnits + ")";
    appendItemSheetField(html, {
      label: bulkLabel,
      tooltip: suggestedBulkValueS,
      name: `flags.${CONSTANTS.MODULE_ID}.${CONSTANTS.FLAGS.ITEM.bulk}`,
      value: bulk,
      readOnly: !game.user.isGM,
    });
  },

  /**
   * Render the bulk encumbrance information on an actor sheet.
   * The bulk meter is a clone of the D&D 5th Edition 6 encumbrance meter, so the module
   * updates its custom properties and labels instead of rebuilding the legacy markup.
   * @param {object} htmlElement - the rendered sheet markup
   * @param {object} actorObject - the actor data being rendered
   * @param {object} actorEntityTmp - the temporary actor document
   * @param {object} encumbranceElement - the encumbrance element to clone
   * @returns {Promise<void>} A promise resolved once the sheet is updated
   */
  async renderActorSheet(htmlElement, actorObject, actorEntityTmp, encumbranceElement) {
    // ===============================
    // CUSTOMIZE ENCUMBRANCE
    // ===============================
    const encumbranceCard = $(encumbranceElement);
    const encumbranceMeter = encumbranceCard.find(".meter").first();
    if (encumbranceMeter.length > 0) {
      // The D&D 5th Edition 6 card stacks the meters of the active systems, so the bulk bar
      // joins the native meter instead of duplicating the Strength, Size and Multiplier panel.
      encumbranceMeter.clone().addClass("encumbrance-bulk").insertAfter(encumbranceMeter);
    } else {
      encumbranceCard
        .clone()
        .removeClass("encumbrance-variant")
        .addClass("encumbrance-bulk")
        .appendTo(encumbranceCard.parent());
    }

    if (actorObject.actor?.flags) {
      foundry.utils.setProperty(actorEntityTmp, "flags", actorObject.actor.flags);
    }
    let itemsToCheck = actorEntityTmp.items.contents;

    let encumbranceDataBulk = VariantEncumbranceBulkImpl.calculateEncumbrance(
      actorEntityTmp,
      itemsToCheck,
      false,
      invPlusActive,
    );

    const displayedUnitsBulk = encumbranceDataBulk.unit ?? game.settings.get(CONSTANTS.MODULE_ID, "unitsBulk");

    // ===============================
    // CUSTOMIZE ENCUMBRANCE BULK
    // ===============================
    renderEncumbranceMeter(htmlElement.find(".encumbrance-bulk"), encumbranceDataBulk, displayedUnitsBulk);
  },
};

// ===========================
// Item Collection/Container SUPPORT
// ===========================

/**
 * Compute the bulk of an item including the contents of flagged item collections.
 * @param {object} item - the item to weigh
 * @param {boolean} useEquippedUnequippedItemCollectionFeature - whether equipped multipliers apply
 * @param {boolean} ignoreCurrency - whether currency bulk is excluded
 * @param {boolean} doNotIncreaseWeightByQuantityForNoAmmunition - whether ammunition ignores quantity
 * @returns {number} The computed item bulk
 */
export function calcBulkItemCollection(
  item,
  useEquippedUnequippedItemCollectionFeature,
  ignoreCurrency,
  doNotIncreaseWeightByQuantityForNoAmmunition,
  { ignoreItems, ignoreTypes } = { ignoreItems: undefined, ignoreTypes: undefined },
) {
  const isEquipped = item.system?.equipped ? true : false;

  // IF IS NOT A BACKPACK

  if (item.type !== "backpack" || !item.flags.itemcollection) {
    Logger.debug(`calcBulkItemCollection | Is not a 'backpack' and is not flagged as itemcollection`);
    let itemWeight = calcItemBulk(item, ignoreCurrency, doNotIncreaseWeightByQuantityForNoAmmunition);

    itemWeight = VariantEncumbranceDnd5eHelpers.manageCustomCodeFeature(item, itemWeight, true);
    itemWeight = VariantEncumbranceDnd5eHelpers.manageEquippedAndUnEquippedFeature(item, itemWeight);

    return itemWeight;
  }
  // IF IS A BACKPACK
  // MOD 4535992 Removed variant encumbrance take care of this

  // FVTT10
  // if (this.parent instanceof Actor && (!this.system.equipped && this.system.capacity.weightlessUnequipped)) return 0;
  // const weightless = foundry.utils.getProperty(this, "system.capacity.weightless") ?? false;
  // if (weightless) return foundry.utils.getProperty(this, "flags.itemcollection.bagWeight") || 0;

  // FVTT11
  // if (this.parent instanceof Actor && (!this.system.equipped && this.flags.itemcollection.weightlessUnequipped)) return 0;
  // const weightless = foundry.utils.getProperty(this, "system.capacity.weightless") ?? false;
  // let itemWeight = getItemWeight(item) || 0;
  // if (weightless) return foundry.utils.getProperty(this, "flags.itemcollection.bagWeight") ?? 0;

  let itemWeight;

  if (useEquippedUnequippedItemCollectionFeature && !isEquipped && item.flags?.itemcollection?.weightlessUnequipped) {
    return 0;
  }
  // END MOD 4535992
  const weightless = isWeightlessContainer(item);
  if (weightless) {
    itemWeight = getItemBulk(item) ?? 0;
  } else {
    itemWeight =
      calcItemBulk(item, ignoreCurrency, doNotIncreaseWeightByQuantityForNoAmmunition, {
        ignoreItems,
        ignoreTypes,
      }) + (getItemBulk(item) ?? 0);
  }

  itemWeight = VariantEncumbranceDnd5eHelpers.manageCustomCodeFeature(item, itemWeight, true);
  itemWeight = VariantEncumbranceDnd5eHelpers.manageEquippedAndUnEquippedFeature(item, itemWeight);

  return itemWeight;
}

function calcItemBulk(
  item,
  ignoreCurrency,
  doNotIncreaseWeightByQuantityForNoAmmunition,
  { ignoreItems, ignoreTypes } = { ignoreItems: undefined, ignoreTypes: undefined },
) {
  if (item.type !== "backpack" || item.items === undefined) {
    Logger.debug(
      `calcItemBulk | Is not a backpack or has not items on it => ${_calcItemBulk(
        item,
        doNotIncreaseWeightByQuantityForNoAmmunition,
      )}`,
    );
    return _calcItemBulk(item, doNotIncreaseWeightByQuantityForNoAmmunition);
  }

  let weight = item.items.reduce(
    (acc, item) => {
      if (ignoreTypes?.some((name) => item.name.includes(name))) return acc;
      if (ignoreItems?.includes(item.name)) return acc;
      return acc + getItemBulk(item) * getItemQuantity(item);
    },
    (item.type === "backpack" ? 0 : _calcItemBulk(item, doNotIncreaseWeightByQuantityForNoAmmunition)) ?? 0,
  );
  // [Optional] add Currency Weight (for non-transformed actors)
  if (
    !ignoreCurrency &&
    game.settings.get(CONSTANTS.MODULE_ID, "enableCurrencyWeight") &&
    isCurrencyWeightEnabled() &&
    item.system.currency
  ) {
    Logger.debug(`calcItemBulk | Check out currency = true => ${weight}`);

    const currency = item.system.currency ?? {};
    const numCoins = Object.values(currency).reduce((val, denom) => val + Math.max(denom, 0), 0);

    // const unitSystem = getUnitSystem();
    // const currencyPerWeight = unitSystem === "metric"
    //   ? game.settings.get(CONSTANTS.MODULE_ID, "fakeMetricSystem")
    //     ? game.settings.get(CONSTANTS.MODULE_ID, "currencyWeight")
    //     : game.settings.get(CONSTANTS.MODULE_ID, "currencyWeightMetric")
    //   : game.settings.get(CONSTANTS.MODULE_ID, "currencyWeight");
    const currencyPerWeight = game.settings.get(CONSTANTS.MODULE_ID, "currencyWeightBulk") ?? 100;
    if (currencyPerWeight === 0) {
      weight = weight + 0;
    } else {
      weight = weight + numCoins / currencyPerWeight;
    }
    weight = Math.round(weight * 100000) / 100000;
    Logger.debug(
      `calcItemBulk | Backpack : ${numCoins} / ${currencyPerWeight} = ${
        currencyPerWeight === 0 ? 0 : numCoins / currencyPerWeight
      } => ${weight}`,
    );
  } else {
    Logger.debug(`calcItemBulk | Check out currency = false => ${weight}`);

    const currency = item.system.currency ?? {};
    const numCoins = currency ? Object.keys(currency).reduce((val, denom) => val + currency[denom], 0) : 0;
    weight = weight + numCoins / 100;
    weight = Math.round(weight * 100000) / 100000;
    Logger.debug(`calcItemBulk | Backpack : ${numCoins} / ${50} = ${numCoins / 50} => ${weight}`);
  }
  return weight;
}

function _calcItemBulk(item, doNotIncreaseWeightByQuantityForNoAmmunition) {
  let quantity;
  // Feature: Do Not increase weight by quantity for no ammunition item
  if (doNotIncreaseWeightByQuantityForNoAmmunition) {
    if (getItemSubtype(item) !== "ammo") {
      quantity = 1;
    } else {
      quantity = getItemQuantity(item);
    }
  } else {
    quantity = getItemQuantity(item);
  }
  const weight = getItemBulk(item);
  return Math.round(weight * quantity * 100000) / 100000;
}
