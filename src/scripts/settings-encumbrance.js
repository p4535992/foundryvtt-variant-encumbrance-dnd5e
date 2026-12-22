/**
 * Register the encumbrance and bulk world settings.
 * @module
 */

import CONSTANTS from "./constants.js";
import {
  BulkEffectsApplication,
  CustomEffectsApplication,
  StandardEffectsApplication,
  buildEffectsMenuHint,
} from "./applications/encumbrance-effects.js";
import {
  BulkRulesApplication,
  CustomRulesApplication,
  StandardRulesApplication,
  buildRulesMenuHint,
} from "./applications/encumbrance-rules.js";
import { EFFECT_SETTING_KEYS, createDefaultEffectDefinitions } from "./lib/encumbrance-effect-definitions.js";
import {
  createDefaultRules,
  DOMINANT_SYSTEM_SETTING,
  ENCUMBRANCE_SYSTEMS,
  RULES_SETTING_KEYS,
} from "./lib/encumbrance-rules.js";

/**
 * Register the encumbrance and bulk settings owned by this module.
 * @returns {void}
 */
export function registerEncumbranceSettings() {
  // Removed on 0.6.5
  game.settings.register(CONSTANTS.MODULE_ID, "enabled", {
    name: CONSTANTS.MODULE_ID + ".setting.enabled.name",
    hint: CONSTANTS.MODULE_ID + ".setting.enabled.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "useVarianEncumbranceWithSpecificType", {
    name: CONSTANTS.MODULE_ID + ".setting.useVarianEncumbranceWithSpecificType.name",
    hint: CONSTANTS.MODULE_ID + ".setting.useVarianEncumbranceWithSpecificType.hint",
    scope: "world",
    config: true,
    type: String,
    default: "character,vehicle",
  });

  game.settings.register(CONSTANTS.MODULE_ID, "fakeMetricSystem", {
    name: CONSTANTS.MODULE_ID + ".setting.fakeMetricSystem.name",
    hint: CONSTANTS.MODULE_ID + ".setting.fakeMetricSystem.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "lightMultiplier", {
    name: CONSTANTS.MODULE_ID + ".setting.lightMultiplier.name",
    hint: CONSTANTS.MODULE_ID + ".setting.lightMultiplier.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 5,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "lightMultiplierMetric", {
    name: CONSTANTS.MODULE_ID + ".setting.lightMultiplierMetric.name",
    hint: CONSTANTS.MODULE_ID + ".setting.lightMultiplierMetric.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 2.5,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "mediumMultiplier", {
    name: CONSTANTS.MODULE_ID + ".setting.mediumMultiplier.name",
    hint: CONSTANTS.MODULE_ID + ".setting.mediumMultiplier.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 10,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "mediumMultiplierMetric", {
    name: CONSTANTS.MODULE_ID + ".setting.mediumMultiplierMetric.name",
    hint: CONSTANTS.MODULE_ID + ".setting.mediumMultiplierMetric.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 5,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "heavyMultiplier", {
    name: CONSTANTS.MODULE_ID + ".setting.heavyMultiplier.name",
    hint: CONSTANTS.MODULE_ID + ".setting.heavyMultiplier.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 15,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "heavyMultiplierMetric", {
    name: CONSTANTS.MODULE_ID + ".setting.heavyMultiplierMetric.name",
    hint: CONSTANTS.MODULE_ID + ".setting.heavyMultiplierMetric.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 7.5,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "useStrengthMultiplier", {
    name: CONSTANTS.MODULE_ID + ".setting.useStrengthMultiplier.name",
    hint: CONSTANTS.MODULE_ID + ".setting.useStrengthMultiplier.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "strengthMultiplier", {
    name: CONSTANTS.MODULE_ID + ".setting.strengthMultiplier.name",
    hint: CONSTANTS.MODULE_ID + ".setting.strengthMultiplier.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 15,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "strengthMultiplierMetric", {
    name: CONSTANTS.MODULE_ID + ".setting.strengthMultiplierMetric.name",
    hint: CONSTANTS.MODULE_ID + ".setting.strengthMultiplierMetric.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 7.5,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "useVariantEncumbrance", {
    name: CONSTANTS.MODULE_ID + ".setting.useVariantEncumbrance.name",
    hint: CONSTANTS.MODULE_ID + ".setting.useVariantEncumbrance.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "unequippedMultiplier", {
    name: CONSTANTS.MODULE_ID + ".setting.unequippedMultiplier.name",
    hint: CONSTANTS.MODULE_ID + ".setting.unequippedMultiplier.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 1,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "equippedMultiplier", {
    name: CONSTANTS.MODULE_ID + ".setting.equippedMultiplier.name",
    hint: CONSTANTS.MODULE_ID + ".setting.equippedMultiplier.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 1,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "profEquippedMultiplier", {
    name: CONSTANTS.MODULE_ID + ".setting.profEquippedMultiplier.name",
    hint: CONSTANTS.MODULE_ID + ".setting.profEquippedMultiplier.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 1,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "enableCurrencyWeight", {
    name: CONSTANTS.MODULE_ID + ".setting.enableCurrencyWeight.name",
    hint: CONSTANTS.MODULE_ID + ".setting.enableCurrencyWeight.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "currencyWeight", {
    name: CONSTANTS.MODULE_ID + ".setting.currencyWeight.name",
    hint: CONSTANTS.MODULE_ID + ".setting.currencyWeight.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 50,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "currencyWeightMetric", {
    name: CONSTANTS.MODULE_ID + ".setting.currencyWeightMetric.name",
    hint: CONSTANTS.MODULE_ID + ".setting.currencyWeightMetric.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 110,
  });

  // game.settings.register(CONSTANTS.MODULE_ID, "vehicleWeightMultiplier", {
  //     name: CONSTANTS.MODULE_ID + ".setting.vehicleWeightMultiplier.name",
  //     hint: CONSTANTS.MODULE_ID + ".setting.vehicleWeightMultiplier.hint",
  //     scope: "world",
  //     config: true,
  //     type: Number,
  //     default: 2000,
  //     onChange: (value) => {
  //         // NOT NECESSARY WE USE THE VALUE ON THE SETTING
  //     },
  // });

  // game.settings.register(CONSTANTS.MODULE_ID, "vehicleWeightMultiplierMetric", {
  //     name: CONSTANTS.MODULE_ID + ".setting.vehicleWeightMultiplierMetric.name",
  //     hint: CONSTANTS.MODULE_ID + ".setting.vehicleWeightMultiplierMetric.hint",
  //     scope: "world",
  //     config: true,
  //     type: Number,
  //     default: 1000,
  //     onChange: (value) => {
  //         // NOT NECESSARY WE USE THE VALUE ON THE SETTING
  //     },
  // });

  game.settings.register(CONSTANTS.MODULE_ID, "sizeMultipliers", {
    name: CONSTANTS.MODULE_ID + ".setting.sizeMultipliers.name",
    hint: CONSTANTS.MODULE_ID + ".setting.sizeMultipliers.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "units", {
    name: CONSTANTS.MODULE_ID + ".setting.units.name",
    hint: CONSTANTS.MODULE_ID + ".setting.units.hint",
    scope: "world",
    config: true,
    type: String,
    default: "lbs.",
  });

  game.settings.register(CONSTANTS.MODULE_ID, "unitsMetric", {
    name: CONSTANTS.MODULE_ID + ".setting.unitsMetric.name",
    hint: CONSTANTS.MODULE_ID + ".setting.unitsMetric.hint",
    scope: "world",
    config: true,
    type: String,
    default: "kg.",
  });

  game.settings.register(CONSTANTS.MODULE_ID, "lightWeightDecrease", {
    name: CONSTANTS.MODULE_ID + ".setting.lightWeightDecrease.name",
    hint: CONSTANTS.MODULE_ID + ".setting.lightWeightDecrease.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 10,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "lightWeightDecreaseMetric", {
    name: CONSTANTS.MODULE_ID + ".setting.lightWeightDecreaseMetric.name",
    hint: CONSTANTS.MODULE_ID + ".setting.lightWeightDecreaseMetric.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 3,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "heavyWeightDecrease", {
    name: CONSTANTS.MODULE_ID + ".setting.heavyWeightDecrease.name",
    hint: CONSTANTS.MODULE_ID + ".setting.heavyWeightDecrease.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 20,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "heavyWeightDecreaseMetric", {
    name: CONSTANTS.MODULE_ID + ".setting.heavyWeightDecreaseMetric.name",
    hint: CONSTANTS.MODULE_ID + ".setting.heavyWeightDecreaseMetric.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 6,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "enablePreCheckEncumbranceTier", {
    name: CONSTANTS.MODULE_ID + ".setting.enablePreCheckEncumbranceTier.name",
    hint: CONSTANTS.MODULE_ID + ".setting.enablePreCheckEncumbranceTier.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "enableVarianEncumbranceOnSpecificActor", {
    name: CONSTANTS.MODULE_ID + ".setting.enableVarianEncumbranceOnSpecificActor.name",
    hint: CONSTANTS.MODULE_ID + ".setting.enableVarianEncumbranceOnSpecificActor.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "removeLabelButtonsSheetHeader", {
    name: CONSTANTS.MODULE_ID + ".setting.removeLabelButtonsSheetHeader.name",
    hint: CONSTANTS.MODULE_ID + ".setting.removeLabelButtonsSheetHeader.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "useStandardWeightCalculation", {
    name: CONSTANTS.MODULE_ID + ".setting.useStandardWeightCalculation.name",
    hint: CONSTANTS.MODULE_ID + ".setting.useStandardWeightCalculation.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "useEquippedUnequippedItemCollectionFeature", {
    name: CONSTANTS.MODULE_ID + ".setting.useEquippedUnequippedItemCollectionFeature.name",
    hint: CONSTANTS.MODULE_ID + ".setting.useEquippedUnequippedItemCollectionFeature.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "enableDAEIntegration", {
    name: CONSTANTS.MODULE_ID + ".setting.enableDAEIntegration.name",
    hint: CONSTANTS.MODULE_ID + ".setting.enableDAEIntegration.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "doNotShowCustomizedWeightOnItemSheet", {
    name: CONSTANTS.MODULE_ID + ".setting.doNotShowCustomizedWeightOnItemSheet.name",
    hint: CONSTANTS.MODULE_ID + ".setting.doNotShowCustomizedWeightOnItemSheet.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "replaceStandardWeightValue", {
    name: CONSTANTS.MODULE_ID + ".setting.replaceStandardWeightValue.name",
    hint: CONSTANTS.MODULE_ID + ".setting.replaceStandardWeightValue.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  // ======================================================
  // BULK SYSTEM
  // ======================================================

  game.settings.register(CONSTANTS.MODULE_ID, "enableBulkSystem", {
    name: CONSTANTS.MODULE_ID + ".setting.enableBulkSystem.name",
    hint: CONSTANTS.MODULE_ID + ".setting.enableBulkSystem.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "unitsBulk", {
    name: CONSTANTS.MODULE_ID + ".setting.unitsBulk.name",
    hint: CONSTANTS.MODULE_ID + ".setting.unitsBulk.hint",
    scope: "world",
    config: true,
    type: String,
    default: "bulk",
  });

  game.settings.register(CONSTANTS.MODULE_ID, "heavyWeightDecreaseBulk", {
    name: CONSTANTS.MODULE_ID + ".setting.heavyWeightDecreaseBulk.name",
    hint: CONSTANTS.MODULE_ID + ".setting.heavyWeightDecreaseBulk.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 0.5,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "automaticApplySuggestedBulk", {
    name: CONSTANTS.MODULE_ID + ".setting.automaticApplySuggestedBulk.name",
    hint: CONSTANTS.MODULE_ID + ".setting.automaticApplySuggestedBulk.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "currencyWeightBulk", {
    name: CONSTANTS.MODULE_ID + ".setting.currencyWeightBulk.name",
    hint: CONSTANTS.MODULE_ID + ".setting.currencyWeightBulk.hint",
    scope: "world",
    config: true,
    type: Number,
    default: 100,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "hideStandardEncumbranceBar", {
    name: CONSTANTS.MODULE_ID + ".setting.hideStandardEncumbranceBar.name",
    hint: CONSTANTS.MODULE_ID + ".setting.hideStandardEncumbranceBar.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "hideStandardWeightUnits", {
    name: CONSTANTS.MODULE_ID + ".setting.hideStandardWeightUnits.name",
    hint: CONSTANTS.MODULE_ID + ".setting.hideStandardWeightUnits.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "disableEquippedUnequippedProficientWeightManagement", {
    name: `${CONSTANTS.MODULE_ID}.setting.disableEquippedUnequippedProficientWeightManagement.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.disableEquippedUnequippedProficientWeightManagement.hint`,
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
  });

  // ======================================================
  // Homebrew Rule
  // ======================================================

  game.settings.register(CONSTANTS.MODULE_ID, "doNotIncreaseWeightByQuantityForNoAmmunition", {
    name: `${CONSTANTS.MODULE_ID}.setting.doNotIncreaseWeightByQuantityForNoAmmunition.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.doNotIncreaseWeightByQuantityForNoAmmunition.hint`,
    scope: "world",
    config: true,
    default: false,
    type: Boolean,
  });
  // Setting nascosto (DEPRECATED)
  game.settings.register(CONSTANTS.MODULE_ID, "doNotApplyWeightForEquippedArmor", {
    name: `${CONSTANTS.MODULE_ID}.setting.doNotApplyWeightForEquippedArmor.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.doNotApplyWeightForEquippedArmor.hint`,
    scope: "world",
    config: false,
    default: false,
    type: Boolean,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForEquippedArmor", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedArmor.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedArmor.hint`,
    scope: "world",
    config: true,
    default: -1,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForEquippedArmorClothing", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedArmorClothing.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedArmorClothing.hint`,
    scope: "world",
    config: true,
    default: 0,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForEquippedArmorLight", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedArmorLight.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedArmorLight.hint`,
    scope: "world",
    config: true,
    default: 0,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForEquippedArmorMedium", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedArmorMedium.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedArmorMedium.hint`,
    scope: "world",
    config: true,
    default: 0,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForEquippedArmorHeavy", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedArmorHeavy.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedArmorHeavy.hint`,
    scope: "world",
    config: true,
    default: 0,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForEquippedArmorNatural", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedArmorNatural.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedArmorNatural.hint`,
    scope: "world",
    config: true,
    default: 0,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForProficientArmor", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForProficientArmor.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForProficientArmor.hint`,
    scope: "world",
    config: true,
    default: -1,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForProficientArmorClothing", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForProficientArmorClothing.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForProficientArmorClothing.hint`,
    scope: "world",
    config: true,
    default: 0,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForProficientArmorLight", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForProficientArmorLight.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForProficientArmorLight.hint`,
    scope: "world",
    config: true,
    default: 0,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForProficientArmorMedium", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForProficientArmorMedium.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForProficientArmorMedium.hint`,
    scope: "world",
    config: true,
    default: 0,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForProficientArmorHeavy", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForProficientArmorHeavy.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForProficientArmorHeavy.hint`,
    scope: "world",
    config: true,
    default: 0,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForProficientArmorNatural", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForProficientArmorNatural.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForProficientArmorNatural.hint`,
    scope: "world",
    config: true,
    default: 0,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForEquippedWeapon", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedWeapon.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedWeapon.hint`,
    scope: "world",
    config: true,
    default: -1,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForProficientWeapon", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForProficientWeapon.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForProficientWeapon.hint`,
    scope: "world",
    config: true,
    default: -1,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "applyWeightMultiplierForEquippedContainer", {
    name: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedContainer.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.applyWeightMultiplierForEquippedContainer.hint`,
    scope: "world",
    config: true,
    default: -1,
    type: Number,
  });

  game.settings.register(CONSTANTS.MODULE_ID, "useStrValueInsteadStrModOnBulk", {
    name: `${CONSTANTS.MODULE_ID}.setting.useStrValueInsteadStrModOnBulk.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.useStrValueInsteadStrModOnBulk.hint`,
    scope: "world",
    config: true,
    default: false,
    type: Boolean,
  });

  // ======================================================
  // CUSTOM SYSTEM AND RULES
  // ======================================================

  game.settings.register(CONSTANTS.MODULE_ID, "enableCustomSystem", {
    name: `${CONSTANTS.MODULE_ID}.setting.enableCustomSystem.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.enableCustomSystem.hint`,
    scope: "world",
    config: true,
    default: false,
    type: Boolean,
  });

  game.settings.register(CONSTANTS.MODULE_ID, DOMINANT_SYSTEM_SETTING, {
    name: `${CONSTANTS.MODULE_ID}.setting.${DOMINANT_SYSTEM_SETTING}.name`,
    hint: `${CONSTANTS.MODULE_ID}.setting.${DOMINANT_SYSTEM_SETTING}.hint`,
    scope: "world",
    config: true,
    default: ENCUMBRANCE_SYSTEMS.STANDARD,
    type: String,
    choices: {
      [ENCUMBRANCE_SYSTEMS.STANDARD]: `${CONSTANTS.MODULE_ID}.setting.${DOMINANT_SYSTEM_SETTING}.choice.standard`,
      [ENCUMBRANCE_SYSTEMS.BULK]: `${CONSTANTS.MODULE_ID}.setting.${DOMINANT_SYSTEM_SETTING}.choice.bulk`,
      [ENCUMBRANCE_SYSTEMS.CUSTOM]: `${CONSTANTS.MODULE_ID}.setting.${DOMINANT_SYSTEM_SETTING}.choice.custom`,
    },
  });

  for (const system of Object.values(ENCUMBRANCE_SYSTEMS)) {
    game.settings.register(CONSTANTS.MODULE_ID, RULES_SETTING_KEYS[system], {
      name: `${CONSTANTS.MODULE_ID}.setting.${RULES_SETTING_KEYS[system]}.name`,
      hint: `${CONSTANTS.MODULE_ID}.setting.${RULES_SETTING_KEYS[system]}.hint`,
      scope: "world",
      config: false,
      default: createDefaultRules(system),
      type: Object,
    });
  }

  // Each system exposes its own editor; the settings stay hidden because the dialog owns the
  // whole rules object and writes it in one step.
  const rulesMenus = {
    [ENCUMBRANCE_SYSTEMS.STANDARD]: StandardRulesApplication,
    [ENCUMBRANCE_SYSTEMS.BULK]: BulkRulesApplication,
    [ENCUMBRANCE_SYSTEMS.CUSTOM]: CustomRulesApplication,
  };
  for (const [system, application] of Object.entries(rulesMenus)) {
    const menu = {
      name: `${CONSTANTS.MODULE_ID}.rules.menu.${system}.name`,
      label: `${CONSTANTS.MODULE_ID}.rules.menu.${system}.label`,
      icon: "fa-solid fa-scale-balanced",
      type: application,
      restricted: true,
    };
    // The hint carries the formula variable legend, so it is read when the settings window
    // renders instead of being fixed during init.
    Object.defineProperty(menu, "hint", {
      enumerable: true,
      get: () => buildRulesMenuHint(system),
    });
    game.settings.registerMenu(CONSTANTS.MODULE_ID, `${RULES_SETTING_KEYS[system]}Menu`, menu);
  }

  // The effect definitions hold the Active Effect changes of the three encumbrance effects of
  // each system; the dialogs own the whole object, so the settings stay hidden.
  for (const system of Object.values(ENCUMBRANCE_SYSTEMS)) {
    game.settings.register(CONSTANTS.MODULE_ID, EFFECT_SETTING_KEYS[system], {
      name: `${CONSTANTS.MODULE_ID}.setting.${EFFECT_SETTING_KEYS[system]}.name`,
      hint: `${CONSTANTS.MODULE_ID}.setting.${EFFECT_SETTING_KEYS[system]}.hint`,
      scope: "world",
      config: false,
      default: createDefaultEffectDefinitions(),
      type: Object,
    });
  }

  const effectsMenus = {
    [ENCUMBRANCE_SYSTEMS.STANDARD]: StandardEffectsApplication,
    [ENCUMBRANCE_SYSTEMS.BULK]: BulkEffectsApplication,
    [ENCUMBRANCE_SYSTEMS.CUSTOM]: CustomEffectsApplication,
  };
  for (const [system, application] of Object.entries(effectsMenus)) {
    const menu = {
      name: `${CONSTANTS.MODULE_ID}.effects.menu.${system}.name`,
      label: `${CONSTANTS.MODULE_ID}.effects.menu.${system}.label`,
      icon: "fa-solid fa-wand-magic-sparkles",
      type: application,
      restricted: true,
    };
    // The hint is localized, so it is read when the settings window renders instead of being
    // fixed during init.
    Object.defineProperty(menu, "hint", {
      enumerable: true,
      get: () => buildEffectsMenuHint(system),
    });
    game.settings.registerMenu(CONSTANTS.MODULE_ID, `${EFFECT_SETTING_KEYS[system]}Menu`, menu);
  }

  // =============================================================================================================
}
