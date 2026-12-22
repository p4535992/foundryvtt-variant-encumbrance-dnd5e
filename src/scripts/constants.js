/**
 * Define the package identity, namespaced localization keys and module constants.
 * @module
 */

/** Stable Foundry package identifier. */
export const MODULE_ID = "variant-encumbrance-dnd5e";
/** Display name used in application windows. */
export const MODULE_TITLE = "Variant Encumbrance+Midi";
/** Source version validated against the manifest. */
export const MODULE_VERSION = "14.0.0";
/** Base path for resources served by this module. */
export const MODULE_PATH = `modules/${MODULE_ID}`;

/**
 * Read the installed version, falling back to the authored module version.
 * @returns {string}
 */
export function getModuleVersion() {
  return globalThis.game?.modules?.get(MODULE_ID)?.version ?? MODULE_VERSION;
}

/**
 * Qualify a localization key with the module identifier.
 * @param {string} key
 * @returns {string}
 */
export function translationKey(key) {
  return `${MODULE_ID}.${key}`;
}

const CONSTANTS = {
  MODULE_ID,
  MODULE_TITLE,
  MODULE_VERSION,
  PATH: `${MODULE_PATH}/`,
  // FLAG: "variant-encumbrance-dnd5e",
  FLAGS: {
    ACTOR: {
      burrow: "burrow",
      climb: "climb",
      fly: "fly",
      swim: "swim",
      walk: "walk",
      data_base: "data",
      data: {
        totalWeight: "totalWeight",
        totalWeightToDisplay: "totalWeightToDisplay",
        lightMax: "lightMax",
        mediumMax: "mediumMax",
        heavyMax: "heavyMax",
        encumbranceTier: "encumbranceTier",
        speedDecrease: "speedDecrease",
        unit: "unit",
        encumbrance_base: "encumbrance",
        encumbrance: {
          value: "value",
          max: "max",
          pct: "pct",
          encumbered: "encumbered",
        },
        mapItemEncumbrance: "mapItemEncumbrance",
      },
      bulk_base: "bulk",
      bulk: {
        totalWeight: "totalWeight",
        totalWeightToDisplay: "totalWeightToDisplay",
        lightMax: "lightMax",
        mediumMax: "mediumMax",
        heavyMax: "heavyMax",
        encumbranceTier: "encumbranceTier",
        speedDecrease: "speedDecrease",
        unit: "unit",
        encumbrance_base: "encumbrance",
        encumbrance: {
          value: "value",
          max: "max",
          pct: "pct",
          encumbered: "encumbered",
        },
        mapItemEncumbrance: "mapItemEncumbrance",
        inventorySlot: "inventorySlot",
        minimumBulk: "minimumBulk",
      },
      enabledae: "enabledae",
      enabledwe: "enabledwe",
      enabledaebulk: "enabledaebulk",
      enabledwebulk: "enabledwebulk",
      custom_base: "custom_base",
      enabledaecustom: "enabledaecustom",
      enabledwecustom: "enabledwecustom",
    },
    ITEM: {
      bulk: "bulk",
      veweight: "veweight",
      customWeight: "customWeight",
    },
  },
  INVENTORY_PLUS_MODULE_ID: "inventory-plus",
  MIDI_QOL_MODULE_ID: "midi-qol",
  ITEM_COLLECTION_MODULE_ID: "itemcollection",
  DFREDS_CONVENIENT_EFFECTS_MODULE_ID: "dfreds-convenient-effects",
  DF_QUALITY_OF_LIFE_MODULE_ID: "df-qol",
  DAE_MODULE_ID: "dae",
  BACKPACK_MANAGER_MODULE_ID: "backpack-manager",
  DFREDS_CONVENIENT_EFFECTS: {
    FLAGS: {
      DESCRIPTION: "description",
      IS_CONVENIENT: "isConvenient",
      IS_DYNAMIC: "isDynamic",
      IS_VIEWABLE: "isViewable",
      NESTED_EFFECTS: "nestedEffects",
      SUB_EFFECTS: "subEffects",
    },
    COLORS: {
      COLD_FIRE: "#389888",
      FIRE: "#f98026",
      WHITE: "#ffffff",
      MOON_TOUCHED: "#f4f1c9",
    },
    SECONDS: {
      IN_ONE_ROUND: globalThis.CONFIG?.time?.roundTime ?? 6,
      IN_ONE_MINUTE: 60,
      IN_TEN_MINUTES: 600,
      IN_ONE_HOUR: 3600,
      IN_SIX_HOURS: 21600,
      IN_EIGHT_HOURS: 28800,
      IN_ONE_DAY: 86400,
      IN_ONE_WEEK: 604800,
    },
    SIZES_ORDERED: ["tiny", "sm", "med", "lg", "huge", "grg"],
  },
};

export default CONSTANTS;
