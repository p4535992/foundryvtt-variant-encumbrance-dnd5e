// Import JavaScript modules
import { EncumbranceFlags, ENCUMBRANCE_TIERS } from "./variant-encumbrance-models.js";
import { invPlusActive } from "./main.js";
import CONSTANTS from "./constants.js";
import { appendItemSheetField, computeStandardRuleContext, getItemWeight, renderEncumbranceMeter } from "./lib/lib.js";
import { VariantEncumbranceDnd5eHelpers } from "./lib/variant-encumbrance-dnd5e-helpers.js";
import Logger from "./lib/logger-utility.js";
import {
  ENCUMBRANCE_SYSTEMS,
  evaluateThresholds,
  getCustomBase,
  getEffectForTier,
  getTierForThresholds,
  readRules,
  resolveCustomRules,
} from "./lib/encumbrance-rules.js";
import { isDominantEncumbranceSystem } from "./encumbrance-effects.js";
import { VariantEncumbranceImpl } from "./variant-encumbrance-impl.js";
import { VariantEncumbranceBulkImpl } from "./variant-encumbrance-bulk-impl.js";

/**
 * Read the base implementation of the custom rules, which measures the carried load.
 * The custom system compares the load measured by its base system against its own thresholds.
 * @param {string} base - the base system identifier
 * @returns {object} The implementation owning the measurement
 */
function getBaseImplementation(base) {
  return base === ENCUMBRANCE_SYSTEMS.BULK ? VariantEncumbranceBulkImpl : VariantEncumbranceImpl;
}

/**
 * Build the formula context of the custom rules from the base system values.
 * A standard base exposes the weight multipliers, a bulk base exposes the inventory slots.
 * @param {object} actorEntity - the actor being weighed
 * @param {string} base - the base system identifier
 * @param {object} baseData - the data computed by the base system
 * @returns {object} The formula context
 */
function buildCustomRuleContext(actorEntity, base, baseData) {
  const standardValues = computeStandardRuleContext(actorEntity);
  if (base !== ENCUMBRANCE_SYSTEMS.BULK) {
    return standardValues.context;
  }
  return {
    ...standardValues.context,
    lightMult: 0,
    mediumMult: 0,
    heavyMult: 0,
    slots: Number(baseData.inventorySlot ?? 0) || 0,
    bulkMin: Number(baseData.minimumBulk ?? 0) || 0,
  };
}

/**
 * Read the thresholds computed by the base system, used when the custom formulas fail.
 * @param {string} base - the base system identifier
 * @param {object} baseData - the data computed by the base system
 * @returns {number[]} The fallback thresholds
 */
function readBaseThresholds(base, baseData) {
  if (base === ENCUMBRANCE_SYSTEMS.BULK) {
    return [baseData.mediumMax, baseData.heavyMax];
  }
  return [baseData.lightMax, baseData.mediumMax, baseData.heavyMax];
}

/**
 * Read the speed penalty of the reached tier of the resolved custom rules.
 * @param {object} rules - the resolved custom rules
 * @param {number} encumbranceTier - the encumbrance tier reached
 * @returns {number} The speed penalty, zero when the actor is unencumbered
 */
function readTierSpeedDecrease(rules, encumbranceTier) {
  if (encumbranceTier <= 0) {
    return 0;
  }
  const row = rules.thresholds[Math.min(encumbranceTier, rules.thresholds.length) - 1];
  return row?.speedDecrease ?? 0;
}

export const VariantEncumbranceCustomImpl = {
  /**
   * Recompute the custom encumbrance state of an actor after a document change.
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
        await VariantEncumbranceCustomImpl._updateEncumbranceInternal(actorEntity, updatedItem, updatedEffect, mode);
      }
    } else {
      await VariantEncumbranceCustomImpl._updateEncumbranceInternal(actorEntity, undefined, updatedEffect, mode);
    }
  },

  /**
   * Apply the custom encumbrance update to a single actor and its affected items.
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
      await VariantEncumbranceCustomImpl.calculateEncumbranceWithEffect(
        actorEntity,
        inventoryItems,
        false,
        invPlusActive,
      );
    } else {
      VariantEncumbranceCustomImpl.calculateEncumbrance(actorEntity, inventoryItems, false, invPlusActive);
    }
  },

  /**
   * Calculate the custom encumbrance of an actor including its active effects.
   * @param {object} actorEntity - the actor to evaluate
   * @param {object[]} inventoryItems - the inventory items to weigh
   * @param {boolean} ignoreCurrency - whether currency is excluded from the load
   * @param {boolean} invPlusActive - whether Inventory Plus is active
   * @returns {Promise<object>} The computed custom encumbrance data
   */
  calculateEncumbranceWithEffect: async function (actorEntity, inventoryItems, ignoreCurrency, invPlusActive) {
    const encumbranceData = VariantEncumbranceCustomImpl.calculateEncumbrance(
      actorEntity,
      inventoryItems,
      ignoreCurrency,
      invPlusActive,
    );

    if (game.settings.get(CONSTANTS.MODULE_ID, "enablePreCheckEncumbranceTier")) {
      if (foundry.utils.hasProperty(actorEntity, `flags.${CONSTANTS.MODULE_ID}.${EncumbranceFlags.DATA_CUSTOM}`)) {
        const encumbranceDataCurrent = actorEntity.getFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.DATA_CUSTOM);
        if (encumbranceDataCurrent.encumbranceTier === encumbranceData.encumbranceTier) {
          //We ignore all the AE check
          await actorEntity.setFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.DATA_CUSTOM, encumbranceData);
          return encumbranceData;
        }
      }
    }

    const enableVarianEncumbranceEffectsOnActorFlag = actorEntity.getFlag(
      CONSTANTS.MODULE_ID,
      EncumbranceFlags.ENABLED_AE_CUSTOM,
    );
    await actorEntity.setFlag(CONSTANTS.MODULE_ID, EncumbranceFlags.DATA_CUSTOM, encumbranceData);
    // Only the dominant system manages the single encumbrance active effect.
    if (
      enableVarianEncumbranceEffectsOnActorFlag &&
      isDominantEncumbranceSystem(actorEntity, ENCUMBRANCE_SYSTEMS.CUSTOM)
    ) {
      await VariantEncumbranceCustomImpl.manageActiveEffect(actorEntity, encumbranceData.encumbranceTier);
    }
    return encumbranceData;
  },

  /**
   * Synchronize the custom encumbrance active effect of an actor with its tier.
   * The effect itself is the one of the base system, so the custom system inherits the
   * behaviour of the system it extends instead of duplicating the effect templates.
   * @param {object} actorEntity - the actor to update
   * @param {number} encumbranceTier - the encumbrance tier reached
   * @returns {Promise<void>} A promise resolved once the effect is synchronized
   */
  manageActiveEffect: async function (actorEntity, encumbranceTier) {
    const customRules = readRules(ENCUMBRANCE_SYSTEMS.CUSTOM);
    const base = getCustomBase(customRules);
    const resolvedRules = resolveCustomRules(customRules, readRules(base));
    const effectKey = getEffectForTier(resolvedRules, encumbranceTier);
    const speedDecrease = readTierSpeedDecrease(resolvedRules, encumbranceTier);
    const baseImpl = getBaseImplementation(base);
    await baseImpl.manageActiveEffect(
      actorEntity,
      encumbranceTier,
      effectKey,
      ENCUMBRANCE_SYSTEMS.CUSTOM,
      speedDecrease,
    );
  },

  /**
   * Compute the custom encumbrance values of an actor.
   * The load is measured by the base system, the thresholds come from the custom rules with the
   * formulas inherited from the base system unless a row overrides them.
   * @param {object} actorEntity - the actor to evaluate
   * @param {object[]} inventoryItems - the inventory items to weigh
   * @param {boolean} ignoreCurrency - whether currency is excluded from the load
   * @param {boolean} invPlusActiveTmp - whether Inventory Plus is active
   * @returns {object} The computed custom encumbrance data
   */
  calculateEncumbrance: function (actorEntity, inventoryItems, ignoreCurrency, invPlusActiveTmp) {
    const customRules = readRules(ENCUMBRANCE_SYSTEMS.CUSTOM);
    const base = getCustomBase(customRules);
    const baseData =
      base === ENCUMBRANCE_SYSTEMS.BULK
        ? VariantEncumbranceBulkImpl.calculateEncumbrance(
            actorEntity,
            inventoryItems,
            ignoreCurrency,
            invPlusActiveTmp,
            true,
          )
        : VariantEncumbranceImpl.calculateEncumbrance(
            actorEntity,
            inventoryItems,
            ignoreCurrency,
            invPlusActiveTmp,
            true,
            true,
          );

    const resolvedRules = resolveCustomRules(customRules, readRules(base));
    const context = buildCustomRuleContext(actorEntity, base, baseData);
    const evaluated = evaluateThresholds(resolvedRules, context);
    const thresholds = evaluated.errors.length ? readBaseThresholds(base, baseData) : evaluated.thresholds;
    const lightMax = Number(thresholds[0] ?? 0) || 0;
    const mediumMax = Number(thresholds[1] ?? lightMax) || lightMax;
    const heavyMax = Number(thresholds[thresholds.length - 1] ?? 0) || 0;
    const totalWeight = Number(baseData.totalWeightToDisplay ?? 0) || 0;
    const encumbranceTier = getTierForThresholds(totalWeight, thresholds);
    const speedDecrease = readTierSpeedDecrease(resolvedRules, encumbranceTier);
    const maximum = heavyMax > 0 ? heavyMax : 1;
    const dataEncumbrance = {
      value: Number(baseData.totalWeight ?? totalWeight).toNearest(0.1),
      max: heavyMax.toNearest(0.1),
      pct: Math.clamp((totalWeight * 100) / maximum, 0, 100),
      encumbered: encumbranceTier !== ENCUMBRANCE_TIERS.NONE,
    };

    // The native encumbrance object follows the custom thresholds when the custom system
    // extends the standard one, because that object measures the carried weight.
    if (base !== ENCUMBRANCE_SYSTEMS.BULK) {
      VariantEncumbranceImpl.applyEncumbranceToActor(actorEntity, dataEncumbrance, lightMax, mediumMax, heavyMax);
    }

    const encumbranceData = {
      totalWeight: Number(baseData.totalWeight ?? 0).toNearest(0.1),
      totalWeightToDisplay: totalWeight.toNearest(0.1),
      lightMax: lightMax.toNearest(0.1),
      mediumMax: mediumMax.toNearest(0.1),
      heavyMax: heavyMax.toNearest(0.1),
      thresholds: thresholds,
      encumbranceTier: encumbranceTier,
      speedDecrease: speedDecrease,
      unit: baseData.unit ?? "",
      base: base,
      encumbrance: dataEncumbrance,
      mapItemEncumbrance: baseData.mapItemEncumbrance ?? {},
    };
    Logger.debug(JSON.stringify(encumbranceData));
    return encumbranceData;
  },

  /**
   * Render the custom encumbrance information on an item sheet.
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
      Logger.debug(`renderItemSheetCustomSystem | OFF`);
      return;
    }
    const item = app.object ?? app.document;
    const base = getCustomBase(readRules(ENCUMBRANCE_SYSTEMS.CUSTOM));
    const displayedUnits =
      base === ENCUMBRANCE_SYSTEMS.BULK
        ? game.settings.get(CONSTANTS.MODULE_ID, "unitsBulk")
        : game.settings.get(CONSTANTS.MODULE_ID, "units");
    const customWeight =
      foundry.utils.getProperty(item, `flags.${CONSTANTS.MODULE_ID}.${CONSTANTS.FLAGS.ITEM.customWeight}`) ??
      getItemWeight(item, null, null, null) ??
      0;
    const suggestedValueS = Logger.i18nFormat(`${CONSTANTS.MODULE_ID}.label.custom.suggestedValue`, {
      suggestedCustomWeight: customWeight,
    });
    const customLabel = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.custom.VECustom`) + " (" + displayedUnits + ")";
    appendItemSheetField(html, {
      label: customLabel,
      tooltip: suggestedValueS,
      name: `flags.${CONSTANTS.MODULE_ID}.${CONSTANTS.FLAGS.ITEM.customWeight}`,
      value: customWeight,
      readOnly: !game.user.isGM,
    });
  },

  /**
   * Render the custom encumbrance information on an actor sheet.
   * The custom meter is a clone of the D&D 5th Edition 6 encumbrance meter, so the module
   * updates its custom properties and labels instead of rebuilding the legacy markup.
   * @param {object} htmlElement - the rendered sheet markup
   * @param {object} actorObject - the actor data being rendered
   * @param {object} actorEntityTmp - the temporary actor document
   * @param {object} encumbranceElement - the encumbrance element to clone
   * @returns {Promise<void>} A promise resolved once the sheet is updated
   */
  async renderActorSheet(htmlElement, actorObject, actorEntityTmp, encumbranceElement) {
    const encumbranceCard = $(encumbranceElement);
    const encumbranceMeters = encumbranceCard.find(".meter");
    if (encumbranceMeters.length > 0) {
      // The custom bar joins the meters already stacked in the native card, below the bulk one.
      // It clones the native meter so it does not inherit the classes of the bulk clone.
      const lastMeter = encumbranceMeters.last();
      encumbranceMeters.first().clone().addClass("encumbrance-custom").insertAfter(lastMeter);
    } else {
      encumbranceCard
        .clone()
        .removeClass("encumbrance-variant")
        .addClass("encumbrance-custom")
        .appendTo(encumbranceCard.parent());
    }

    if (actorObject.actor?.flags) {
      foundry.utils.setProperty(actorEntityTmp, "flags", actorObject.actor.flags);
    }
    const encumbranceData = VariantEncumbranceCustomImpl.calculateEncumbrance(
      actorEntityTmp,
      actorEntityTmp.items.contents,
      false,
      invPlusActive,
    );
    renderEncumbranceMeter(htmlElement.find(".encumbrance-custom"), encumbranceData, encumbranceData.unit ?? "");
  },
};
