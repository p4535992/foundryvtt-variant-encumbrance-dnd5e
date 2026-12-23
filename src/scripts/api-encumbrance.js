/**
 * Expose the encumbrance calculations consumed by macros and companion modules.
 * @module
 */

import { checkBulkCategory, isStringEquals } from "./lib/lib.js";
import { RetrieveHelpers } from "./lib/retrieve-helpers.js";
import { VariantEncumbranceBulkImpl } from "./variant-encumbrance-bulk-impl.js";
import { VariantEncumbranceCustomImpl } from "./variant-encumbrance-custom-impl.js";
import { VariantEncumbranceDnd5eHelpers } from "./lib/variant-encumbrance-dnd5e-helpers.js";
import { VariantEncumbranceImpl } from "./variant-encumbrance-impl.js";
import Logger from "./lib/logger-utility.js";

/** Inventory item types counted by the encumbrance calculations. */
const PHYSICAL_ITEM_TYPES = ["weapon", "equipment", "consumable", "tool", "backpack", "loot", "container"];

/**
 * Collect the physical inventory items carried by an actor.
 * @param {object} actor
 * @returns {object[]}
 */
function getPhysicalItems(actor) {
  const inventoryItems = [];
  actor.items.contents.forEach((item) => {
    if (item && PHYSICAL_ITEM_TYPES.includes(item.type)) {
      inventoryItems.push(item);
    }
  });
  return inventoryItems;
}

/**
 * Provide the historical public API of the module on the shared module API instance.
 */
export class EncumbranceApi {
  /**
   * Calculate the variant encumbrance of an actor referenced by identifier or name.
   * @param {...unknown} inAttributes Positional arguments: the actor identifier or name.
   * @returns {Promise<object | undefined>}
   */
  async calculateWeightOnActorFromIdArr(...inAttributes) {
    if (!Array.isArray(inAttributes)) {
      throw Logger.error("calculateWeightOnActorFromIdArr | inAttributes must be of type array");
    }
    const [actorIdOrName] = inAttributes;
    return this.calculateWeightOnActorFromId(actorIdOrName);
  }

  /**
   * Calculate the variant encumbrance of an actor referenced by identifier or name.
   * @param {string} actorIdOrName
   * @returns {object | undefined}
   */
  calculateWeightOnActorFromId(actorIdOrName) {
    const actor = RetrieveHelpers.getActorSync(actorIdOrName, false, true);
    return this.calculateWeightOnActor(actor);
  }

  /**
   * Calculate the variant encumbrance of the actor represented by a token reference.
   * @param {...unknown} inAttributes Positional arguments: the token identifier or name.
   * @returns {Promise<object | undefined>}
   */
  async calculateWeightOnTokenFromIdArr(...inAttributes) {
    if (!Array.isArray(inAttributes)) {
      throw Logger.error("calculateWeightOnTokenFromIdArr | inAttributes must be of type array");
    }
    const [tokenIdOrName] = inAttributes;
    return this.calculateWeightOnTokenFromId(tokenIdOrName);
  }

  /**
   * Calculate the variant encumbrance of the actor represented by a token reference.
   * @param {string} tokenIdOrName
   * @returns {object | undefined}
   */
  calculateWeightOnTokenFromId(tokenIdOrName) {
    const token = canvas.tokens?.placeables.find((tokenEntity) => {
      return isStringEquals(tokenEntity.id, tokenIdOrName) || isStringEquals(tokenEntity.name, tokenIdOrName);
    });
    if (!token) {
      Logger.warn(`No token found for reference '${tokenIdOrName}'`);
      return undefined;
    }
    const actor = RetrieveHelpers.getActorSync(token.actor, false, true);
    return this.calculateWeightOnActor(actor);
  }

  /**
   * Calculate the variant encumbrance of an actor supplied as the first argument.
   * @param {...unknown} inAttributes Positional arguments: the actor or its identifier.
   * @returns {Promise<object | undefined>}
   */
  async calculateWeightOnActorArr(...inAttributes) {
    if (!Array.isArray(inAttributes)) {
      throw Logger.error("calculateWeightOnActorArr | inAttributes must be of type array");
    }
    const [actorIdOrName] = inAttributes;
    const actor = RetrieveHelpers.getActorSync(actorIdOrName, false, true);
    return this.calculateWeightOnActor(actor);
  }

  /**
   * Calculate the variant encumbrance of an actor and its physical inventory.
   * @param {object} actor
   * @returns {object | undefined}
   */
  calculateWeightOnActor(actor) {
    if (!actor) {
      Logger.warn(`No actor is been passed`);
      return undefined;
    }
    const inventoryItems = getPhysicalItems(actor);
    return VariantEncumbranceImpl.calculateEncumbrance(actor, inventoryItems, false);
  }

  /**
   * Calculate the bulk encumbrance of an actor referenced by identifier or name.
   * @param {...unknown} inAttributes Positional arguments: the actor identifier or name.
   * @returns {Promise<object | undefined>}
   */
  async calculateBulkOnActorFromIdArr(...inAttributes) {
    if (!Array.isArray(inAttributes)) {
      throw Logger.error("calculateBulkOnActorFromIdArr | inAttributes must be of type array");
    }
    const [actorIdOrName] = inAttributes;
    return this.calculateBulkOnActorFromId(actorIdOrName);
  }

  /**
   * Calculate the bulk encumbrance of an actor referenced by identifier or name.
   * @param {string} actorIdOrName
   * @returns {object | undefined}
   */
  calculateBulkOnActorFromId(actorIdOrName) {
    const actor = RetrieveHelpers.getActorSync(actorIdOrName, false, true);
    return this.calculateBulkOnActor(actor);
  }

  /**
   * Calculate the bulk encumbrance of the actor represented by a token reference.
   * @param {...unknown} inAttributes Positional arguments: the token identifier or name.
   * @returns {Promise<object | undefined>}
   */
  async calculateBulkOnTokenFromIdArr(...inAttributes) {
    if (!Array.isArray(inAttributes)) {
      throw Logger.error("calculateBulkOnTokenFromIdArr | inAttributes must be of type array");
    }
    const [tokenIdOrName] = inAttributes;
    return this.calculateBulkOnTokenFromId(tokenIdOrName);
  }

  /**
   * Calculate the bulk encumbrance of the actor represented by a token reference.
   * @param {string} tokenIdOrName
   * @returns {object | undefined}
   */
  calculateBulkOnTokenFromId(tokenIdOrName) {
    const token = canvas.tokens?.placeables.find((tokenEntity) => {
      return isStringEquals(tokenEntity.id, tokenIdOrName) || isStringEquals(tokenEntity.name, tokenIdOrName);
    });
    if (!token) {
      Logger.warn(`No token found for reference '${tokenIdOrName}'`);
      return undefined;
    }
    const actor = RetrieveHelpers.getActorSync(token.actor, false, true);
    return this.calculateBulkOnActor(actor);
  }

  /**
   * Calculate the bulk encumbrance of an actor supplied as the first argument.
   * @param {...unknown} inAttributes Positional arguments: the actor or its identifier.
   * @returns {Promise<object | undefined>}
   */
  async calculateBulkOnActorArr(...inAttributes) {
    if (!Array.isArray(inAttributes)) {
      throw Logger.error("calculateBulkOnActorArr | inAttributes must be of type array");
    }
    const [actorIdOrName] = inAttributes;
    const actor = RetrieveHelpers.getActorSync(actorIdOrName, false, true);
    return this.calculateBulkOnActor(actor);
  }

  /**
   * Calculate the bulk encumbrance of an actor and its physical inventory.
   * @param {object} actor
   * @returns {object | undefined}
   */
  calculateBulkOnActor(actor) {
    if (!actor) {
      Logger.warn(`No actor is been passed`);
      return undefined;
    }
    const inventoryItems = getPhysicalItems(actor);
    return VariantEncumbranceBulkImpl.calculateEncumbrance(actor, inventoryItems, false);
  }

  /**
   * Calculate the variant encumbrance of an actor with an explicit item collection.
   * @param {object} actor
   * @param {object[]} items
   * @param {boolean} [ignoreCurrency]
   * @returns {object | undefined}
   */
  calculateWeightOnActorWithItems(actor, items, ignoreCurrency = true) {
    if (!actor) {
      Logger.warn(`No actor is been passed`);
      return undefined;
    }
    return VariantEncumbranceImpl.calculateEncumbrance(actor, items, ignoreCurrency);
  }

  /**
   * Calculate the bulk encumbrance of an actor with an explicit item collection.
   * @param {object} actor
   * @param {object[]} items
   * @param {boolean} [ignoreCurrency]
   * @returns {object | undefined}
   */
  calculateBulkOnActorWithItems(actor, items, ignoreCurrency = true) {
    if (!actor) {
      Logger.warn(`No actor is been passed`);
      return undefined;
    }
    return VariantEncumbranceBulkImpl.calculateEncumbrance(actor, items, ignoreCurrency);
  }

  /**
   * Calculate the custom encumbrance of an actor referenced by identifier or name.
   * @param {...unknown} inAttributes Positional arguments: the actor identifier or name.
   * @returns {Promise<object | undefined>}
   */
  async calculateCustomOnActorFromIdArr(...inAttributes) {
    if (!Array.isArray(inAttributes)) {
      throw Logger.error("calculateCustomOnActorFromIdArr | inAttributes must be of type array");
    }
    const [actorIdOrName] = inAttributes;
    return this.calculateCustomOnActorFromId(actorIdOrName);
  }

  /**
   * Calculate the custom encumbrance of an actor referenced by identifier or name.
   * @param {string} actorIdOrName
   * @returns {object | undefined}
   */
  calculateCustomOnActorFromId(actorIdOrName) {
    const actor = RetrieveHelpers.getActorSync(actorIdOrName, false, true);
    return this.calculateCustomOnActor(actor);
  }

  /**
   * Calculate the custom encumbrance of the actor represented by a token reference.
   * @param {...unknown} inAttributes Positional arguments: the token identifier or name.
   * @returns {Promise<object | undefined>}
   */
  async calculateCustomOnTokenFromIdArr(...inAttributes) {
    if (!Array.isArray(inAttributes)) {
      throw Logger.error("calculateCustomOnTokenFromIdArr | inAttributes must be of type array");
    }
    const [tokenIdOrName] = inAttributes;
    return this.calculateCustomOnTokenFromId(tokenIdOrName);
  }

  /**
   * Calculate the custom encumbrance of the actor represented by a token reference.
   * @param {string} tokenIdOrName
   * @returns {object | undefined}
   */
  calculateCustomOnTokenFromId(tokenIdOrName) {
    const token = canvas.tokens?.placeables.find((tokenEntity) => {
      return isStringEquals(tokenEntity.id, tokenIdOrName) || isStringEquals(tokenEntity.name, tokenIdOrName);
    });
    if (!token) {
      Logger.warn(`No token found for reference '${tokenIdOrName}'`);
      return undefined;
    }
    const actor = RetrieveHelpers.getActorSync(token.actor, false, true);
    return this.calculateCustomOnActor(actor);
  }

  /**
   * Calculate the custom encumbrance of an actor supplied as the first argument.
   * @param {...unknown} inAttributes Positional arguments: the actor or its identifier.
   * @returns {Promise<object | undefined>}
   */
  async calculateCustomOnActorArr(...inAttributes) {
    if (!Array.isArray(inAttributes)) {
      throw Logger.error("calculateCustomOnActorArr | inAttributes must be of type array");
    }
    const [actorIdOrName] = inAttributes;
    const actor = RetrieveHelpers.getActorSync(actorIdOrName, false, true);
    return this.calculateCustomOnActor(actor);
  }

  /**
   * Calculate the custom encumbrance of an actor and its physical inventory.
   * The load is measured by the Standard or Bulk base chosen in the custom rules and the
   * thresholds come from the custom rules.
   * @param {object} actor
   * @returns {object | undefined}
   */
  calculateCustomOnActor(actor) {
    if (!actor) {
      Logger.warn(`No actor is been passed`);
      return undefined;
    }
    const inventoryItems = getPhysicalItems(actor);
    return VariantEncumbranceCustomImpl.calculateEncumbrance(actor, inventoryItems, false);
  }

  /**
   * Calculate the custom encumbrance of an actor with an explicit item collection.
   * @param {object} actor
   * @param {object[]} items
   * @param {boolean} [ignoreCurrency]
   * @returns {object | undefined}
   */
  calculateCustomOnActorWithItems(actor, items, ignoreCurrency = true) {
    if (!actor) {
      Logger.warn(`No actor is been passed`);
      return undefined;
    }
    return VariantEncumbranceCustomImpl.calculateEncumbrance(actor, items, ignoreCurrency);
  }

  /**
   * Convert a weight in pounds to the bulk category of an item.
   * @param {number} weight
   * @param {object} item
   * @returns {number}
   */
  convertLbToBulk(weight, item) {
    return checkBulkCategory(weight, item).bulk;
  }

  /**
   * Calculate the weight contribution of a single item.
   * @param {object} item
   * @returns {number | undefined}
   */
  calculateWeightOnItem(item) {
    if (!item) {
      Logger.warn(`No item is been passed`);
      return undefined;
    }
    return VariantEncumbranceDnd5eHelpers.manageItemWeight(item);
  }

  /**
   * Calculate the bulk contribution of a single item.
   * @param {object} item
   * @returns {number | undefined}
   */
  calculateBulkOnItem(item) {
    if (!item) {
      Logger.warn(`No item is been passed`);
      return undefined;
    }
    return VariantEncumbranceDnd5eHelpers.manageItemBulk(item);
  }
}
