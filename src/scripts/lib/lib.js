import { BULK_CATEGORY } from "./../VariantEncumbranceModels.js";
import CONSTANTS from "../constants.js";
import { calcBulkItemCollection } from "../VariantEncumbranceBulkImpl.js";
import { backPackManagerActive, itemContainerActive } from "../main.js";
import API from "../api.js";
import Logger from "./Logger.js";

// =============================
// Module Generic function
// =============================

/**
 * Retrieve the Token document referenced by a uuid.
 * @param {string} documentUuid The uuid of a Token or Actor document
 * @returns {Promise<object|undefined>} The resolved token document
 */
export async function getToken(documentUuid) {
  const document = await fromUuid(documentUuid);

  return document?.token ?? document;
}

/**
 * Collect the tokens the current user owns or observes.
 * @param {boolean} priorityToControlledIfGM Whether controlled tokens win over owned tokens
 * @returns {object[]} The tokens available to the current user
 */
export function getOwnedTokens(priorityToControlledIfGM) {
  const gm = game.user?.isGM;
  if (gm) {
    if (priorityToControlledIfGM) {
      const arr = canvas.tokens?.controlled;
      if (arr && arr.length > 0) {
        return arr;
      } else {
        return canvas.tokens?.placeables;
      }
    } else {
      return canvas.tokens?.placeables;
    }
  }
  if (priorityToControlledIfGM) {
    const arr = canvas.tokens?.controlled;
    if (arr && arr.length > 0) {
      return arr;
    }
  }
  let ownedTokens = canvas.tokens?.placeables.filter((token) => token.isOwner && (!token.document.hidden || gm));
  if (ownedTokens.length === 0 || !canvas.tokens?.controlled[0]) {
    ownedTokens = canvas.tokens?.placeables.filter(
      (token) => (token.observer || token.isOwner) && (!token.document.hidden || gm),
    );
  }
  return ownedTokens;
}

/**
 * Test whether a string looks like a document uuid.
 * @param {string} inId The candidate identifier
 * @returns {boolean} True when the value is a uuid-like string
 */
export function isUUID(inId) {
  return typeof inId === "string" && (inId.match(/\./g) || []).length && !inId.endsWith(".");
}

/**
 * Resolve the uuid of a document or of the document behind a placeable.
 * @param {object} target The document or placeable to inspect
 * @returns {string|boolean} The uuid, or false when unavailable
 */
export function getUuid(target) {
  // If it's an actor, get its TokenDocument
  // If it's a token, get its Document
  // If it's a TokenDocument, just use it
  // Otherwise fail
  const document = getDocument(target);
  return document?.uuid ?? false;
}

/**
 * Resolve the document behind a document or placeable.
 * @param {object} target The document or placeable to inspect
 * @returns {object|undefined} The document instance
 */
export function getDocument(target) {
  if (target instanceof foundry.abstract.Document) return target;
  return target?.document;
}

/**
 * Test whether a value is a finite number.
 * @param {*} inNumber The value to inspect
 * @returns {boolean} True for finite numbers
 */
export function isRealNumber(inNumber) {
  return !isNaN(inNumber) && typeof inNumber === "number" && isFinite(inNumber);
}

/**
 * Test whether at least one GM is connected.
 * @returns {boolean} True when a GM is active
 */
export function isGMConnected() {
  return !!Array.from(game.users).find((user) => user.isGM && user.active);
}

/**
 * Wait for a number of milliseconds.
 * @param {number} ms The delay in milliseconds
 * @returns {Promise<void>} A promise resolved after the delay
 */
export function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Test whether a user is an active GM.
 * @param {object} user The user to inspect
 * @returns {boolean} True for connected GM users
 */
export function isActiveGM(user) {
  return user.active && user.isGM;
}

/**
 * Collect the connected GM users.
 * @returns {object[]} The active GM users
 */
export function getActiveGMs() {
  return game.users?.filter(isActiveGM);
}

/**
 * Test whether the current user is the responsible GM with the lowest id.
 * @returns {boolean} True for the responsible GM
 */
export function isResponsibleGM() {
  if (!game.user?.isGM) return false;
  return !getActiveGMs()?.some((other) => other.id < game.user?.id);
}

/**
 * Retrieve the first connected GM.
 * @returns {object|undefined} The first active GM user
 */
export function firstGM() {
  return game.users?.find((u) => u.isGM && u.active);
}

/**
 * Test whether the current user is the first connected GM.
 * @returns {boolean} True when the current user is the first GM
 */
export function isFirstGM() {
  return game.user?.id === firstGM()?.id;
}

/**
 * Retrieve the first active player owning a document, falling back to the first GM.
 * @param {object} doc The document whose owners are inspected
 * @returns {object|undefined} The owning user
 */
export function firstOwner(doc) {
  /* null docs could mean an empty lookup, null docs are not owned by anyone */
  if (!doc) return undefined;
  const permissionObject = (doc instanceof TokenDocument ? doc.actor?.permission : doc.permission) ?? {};
  const playerOwners = Object.entries(permissionObject)
    .filter(([id, level]) => !game.users?.get(id)?.isGM && game.users?.get(id)?.active && level === 3)
    .map(([id]) => id);

  if (playerOwners.length > 0) {
    return game.users?.get(playerOwners[0]);
  }

  /* if no online player owns this actor, fall back to first GM */
  return firstGM();
}

/* Players first, then GM */
/**
 * Test whether the current user is the first owner of a document.
 * @param {object} doc The document whose owners are inspected
 * @returns {boolean} True when the current user owns the document first
 */
export function isFirstOwner(doc) {
  return game.user?.id === firstOwner(doc)?.id;
}

// =========================================================================================

/**
 * Localize and normalize a string for loose comparisons.
 * @param {string} stringToCleanUp The string to normalize
 * @returns {string} The normalized string
 */
export function cleanUpString(stringToCleanUp) {
  // regex expression to match all non-alphanumeric characters in string
  const regex = /[^A-Za-z0-9]/g;
  if (stringToCleanUp) {
    return Logger.i18n(stringToCleanUp).replace(regex, "").toLowerCase();
  } else {
    return stringToCleanUp;
  }
}

/**
 * Compare two strings after cleanup, optionally by prefix.
 * @param {string} stringToCheck1 The first string
 * @param {string} stringToCheck2 The second string
 * @param {boolean} [startsWith=false] Whether a prefix match is enough
 * @returns {boolean} True when the strings match
 */
export function isStringEquals(stringToCheck1, stringToCheck2, startsWith = false) {
  if (stringToCheck1 && stringToCheck2) {
    const s1 = cleanUpString(stringToCheck1) ?? "";
    const s2 = cleanUpString(stringToCheck2) ?? "";
    if (startsWith) {
      return s1.startsWith(s2) || s2.startsWith(s1);
    } else {
      return s1 === s2;
    }
  } else {
    return stringToCheck1 === stringToCheck2;
  }
}

// /**
//  * The duplicate function of foundry keep converting my string value to "0"
//  * i don't know why this methos is a brute force solution for avoid that problem
//  */
// export function duplicateExtended(obj) {
//   try {
//
//     if (structuredClone) {
//
//       return structuredClone(obj);
//     } else {
//       // Shallow copy
//       // const newObject = jQuery.extend({}, oldObject);
//       // Deep copy
//       // const newObject = jQuery.extend(true, {}, oldObject);
//       return jQuery.extend(true, {}, obj);
//     }
//   } catch (e) {
//     return duplicate(obj);
//   }
// }

// /**
//  *
//  * @param obj Little helper for loop enum element on typescript
//  * @href https://www.petermorlion.com/iterating-a-typescript-enum/
//  * @returns
//  */
// export function enumKeys(obj) {
//   return Object.keys(obj).filter((k) => Number.isNaN(+k));
// }

// /**
//  * @href https://stackoverflow.com/questions/7146217/merge-2-arrays-of-objects
//  * @param target
//  * @param source
//  * @param prop
//  */
// export function mergeByProperty(target, source, prop) {
//   for (const sourceElement of source) {
//     const targetElement = target.find((targetElement) => {
//       return sourceElement[prop] === targetElement[prop];
//     });
//     targetElement ? Object.assign(targetElement, sourceElement) : target.push(sourceElement);
//   }
//   return target;
// }

// =============================
// Module specific function
// =============================

/**
 * Convert a weight from pounds to kilograms.
 * @param {number} valNum The weight in pounds
 * @returns {number} The weight in kilograms
 */
export function convertPoundsToKg(valNum) {
  return valNum / 2.20462262;
}

/**
 * Convert a weight from kilograms to pounds.
 * @param {number} valNum The weight in kilograms
 * @returns {number} The weight in pounds
 */
export function convertKgToPounds(valNum) {
  return valNum * 2.20462262;
}

/**
 * Classify a bulk value into a bulk category.
 * @param {number} weight The bulk value to classify
 * @param {object} [item] The item providing the container bulk when available
 * @returns {string} The matching bulk category
 */
export function checkBulkCategory(weight, item) {
  let bulkRef = weight ?? 0;
  if (item && foundry.utils.hasProperty(item, `flags.itemcollection`) && itemContainerActive) {
    const useEquippedUnequippedItemCollectionFeature = game.settings.get(
      CONSTANTS.MODULE_ID,
      "useEquippedUnequippedItemCollectionFeature",
    );
    const doNotIncreaseWeightByQuantityForNoAmmunition = game.settings.get(
      CONSTANTS.MODULE_ID,
      "doNotIncreaseWeightByQuantityForNoAmmunition",
    );
    // TODO IS OK TO DO THIS FOR ITEM CONTAINER ????
    // bulkRef = calcWeightItemCollection(item, useEquippedUnequippedItemCollectionFeature, false, doNotIncreaseWeightByQuantityForNoAmmunition);
    // const unitSystem = game.settings.get("dnd5e", "metricWeightUnits") ? "metric" : "imperial";
    // if (unitSystem === "metric") {
    // 	bulkRef = bulkRef <= 0 ? 0 : convertPoundsToKg(bulkRef);
    // }
    bulkRef = calcBulkItemCollection(
      item,
      useEquippedUnequippedItemCollectionFeature,
      false,
      doNotIncreaseWeightByQuantityForNoAmmunition,
    );
  }
  if (bulkRef <= 0) {
    return BULK_CATEGORY.NONE;
  } else if (bulkRef <= 2) {
    return BULK_CATEGORY.TINY;
  } else if (bulkRef > 2 && bulkRef <= 5) {
    return BULK_CATEGORY.SMALL;
  } else if (bulkRef > 5 && bulkRef <= 10) {
    return BULK_CATEGORY.SMALL;
  } else if (bulkRef > 10 && bulkRef <= 35) {
    return BULK_CATEGORY.LARGE;
  } else if (bulkRef > 35 && bulkRef <= 70) {
    return BULK_CATEGORY.X_LARGE;
  } else if (bulkRef > 70) {
    return BULK_CATEGORY.XX_LARGE;
  } else {
    return BULK_CATEGORY.XX_LARGE;
  }
}

/**
 * Read the change type of an active effect change, accepting the legacy numeric mode.
 * Foundry 14 stores the change type as a string while older data used a numeric mode.
 * @param {object} change The active effect change data
 * @returns {string|undefined} The change type
 */
function readActiveEffectChangeType(change) {
  if (typeof change?.type === "string") {
    return change.type;
  }
  const legacyModes = { 0: "custom", 1: "multiply", 2: "add", 3: "downgrade", 4: "upgrade", 5: "override" };
  return typeof change?.mode === "number" ? legacyModes[change.mode] : change?.mode;
}

/**
 * Apply the active effect changes targeting the encumbrance maximum.
 * @param {object} actorEntity The actor whose effects are read
 * @param {number} standardValueN The standard maximum before effects
 * @returns {number} The effective encumbrance maximum
 */
export function retrieveAttributeEncumbranceMax(actorEntity, standardValueN) {
  // const standardValueS = foundry.utils.getProperty(actor, 'system.attributes.encumbrance.max');
  // let standardValueN = 0;
  // try {
  //   standardValueN = Number(standardValueS);
  // } catch (e) {
  //   standardValueN = 0;
  // }
  const daeValue = retrieveActiveEffectDataChangeByKey(actorEntity, "system.attributes.encumbrance.max");
  try {
    if (daeValue) {
      const valueN = Number(daeValue.value);
      const changeType = readActiveEffectChangeType(daeValue);
      if (changeType === "add") {
        return standardValueN + valueN;
      } else if (changeType === "downgrade") {
        return standardValueN - valueN;
      } else if (changeType === "multiply") {
        return standardValueN * valueN;
      } else if (changeType === "custom" || changeType === "override" || changeType === "upgrade") {
        return valueN;
      } else {
        Logger.warn(`Can't parse the mode value ${daeValue.mode} for 'data.attributes.encumbrance.max'`);
        return 0;
      }
    } else {
      return 0;
    }
  } catch {
    Logger.warn(`Can't parse the value ${daeValue} for 'data.attributes.encumbrance.max'`);
    return 0;
  }
}

/**
 * Read the numeric cargo capacity of a vehicle, accepting the dnd5e 6 object shape.
 * @param {object} actorEntity The vehicle actor
 * @returns {number} The cargo capacity in the actor weight units
 */
export function retrieveVehicleCargoCapacity(actorEntity) {
  const cargo = actorEntity?.system?.attributes?.capacity?.cargo;
  if (typeof cargo === "number") {
    return cargo;
  }
  return Number(cargo?.value ?? 0) || 0;
}

/**
 * Apply the active effect changes targeting the vehicle cargo capacity.
 * @param {object} actor The vehicle whose effects are read
 * @param {number} standardValueN The standard capacity before effects
 * @returns {number} The effective cargo capacity
 */
export function retrieveAttributeCapacityCargo(actor, standardValueN) {
  // const standardValueS = foundry.utils.getProperty(actor, 'system.attributes.capacity.cargo');
  // let standardValueN = 0;
  // try {
  //   standardValueN = Number(standardValueS);
  // } catch (e) {
  //   standardValueN = 0;
  // }
  const daeValue = retrieveActiveEffectDataChangeByKey(actor, "system.attributes.capacity.cargo");
  try {
    if (daeValue) {
      const valueN = Number(daeValue.value);
      const changeType = readActiveEffectChangeType(daeValue);
      if (changeType === "add") {
        return standardValueN + valueN;
      } else if (changeType === "downgrade") {
        return standardValueN - valueN;
      } else if (changeType === "multiply") {
        return standardValueN * valueN;
      } else if (changeType === "custom" || changeType === "override" || changeType === "upgrade") {
        return valueN;
      } else {
        Logger.warn(`Can't parse the mode value ${daeValue.mode} for 'system.attributes.capacity.cargo'`);
        return 0;
      }
    } else {
      return 0;
    }
  } catch {
    Logger.warn(`Can't parse the value ${daeValue} for 'system.attributes.capacity.cargo'`);
    return 0;
  }
}

/**
 * Find the first enabled active effect change matching a key on an actor.
 * @param {object} actor The actor whose effects are read
 * @param {string} key The change key to look for
 * @returns {object|undefined} The matching change data
 */
export function retrieveActiveEffectDataChangeByKey(actor, key) {
  if (!actor) {
    return undefined;
  }
  if (actor.documentName !== "Actor") {
    return undefined;
  }
  const isPlayerOwned = actor.token?.isOwner;
  if (!game.user?.isGM && !isPlayerOwned) {
    return undefined;
  }
  // let sourceToken = actor.token?.object;
  // if (!sourceToken) {
  //   sourceToken = canvas.tokens?.placeables.find((t) => {
  //     return t.actor?.id === actor.id;
  //   });
  // }
  // if (!sourceToken) {
  //   return;
  // }

  let valueDefault = undefined;
  const actorEffects = actor?.effects;
  for (const aef of actorEffects) {
    if (aef.disabled) {
      continue;
    }

    const c = retrieveActiveEffectDataChangeByKeyFromActiveEffect(actor, key, aef.system?.changes ?? aef.changes ?? []);
    if (c && c.value) {
      valueDefault = c;
      break;
    }
  }
  return valueDefault;
}

/**
 * Evaluate the active effect change matching a key on a single effect.
 * @param {object} actor The actor providing the roll data
 * @param {string} activeEffectDataChangeKey The change key to look for
 * @param {object[]} effectChanges The changes of one active effect
 * @returns {object|undefined} The evaluated change data
 */
export function retrieveActiveEffectDataChangeByKeyFromActiveEffect(actor, activeEffectDataChangeKey, effectChanges) {
  const effectEntityChanges = effectChanges.sort((a, b) => a.priority - b.priority);
  const atcvEffectChangeData = effectEntityChanges.find((aee) => {
    if (aee.key === activeEffectDataChangeKey && aee.value) {
      return aee;
    }
    return false;
  });
  if (!atcvEffectChangeData || !atcvEffectChangeData.value) {
    return undefined;
  }
  let myvalue;
  if (
    (atcvEffectChangeData.value && String(atcvEffectChangeData.value).includes("data.")) ||
    (atcvEffectChangeData.value && String(atcvEffectChangeData.value).includes("system."))
  ) {
    // Retrieve the formula.
    const formula = atcvEffectChangeData.value.replace(/data\./g, "@");
    // Replace shorthand.
    // formula = formula
    //   .replace(/@abil\./g, '@abilities.')
    //   .replace(/@attr\./g, '@attributes.');
    // Roll the dice!
    // Build the roll.
    const data = actor ? actor.getRollData() : {};
    const roll = new Roll(formula, data);
    // Roll the dice.
    let myresult;
    //roll.roll();
    try {
      // TODO Roll#evaluate is becoming asynchronous. In the short term you may pass async=true or async=false
      // to evaluation options to nominate your preferred behavior.
      roll.evaluate({ async: false });
      //await roll.evaluate({async: true});
      myresult = roll.total ? String(roll.total) : roll.result;
    } catch {
      const evalValue = Roll.safeEval(String(roll.result));
      myresult = evalValue ? String(evalValue) : "";
    }
    myvalue = myresult;
  } else if (atcvEffectChangeData.value && String(atcvEffectChangeData.value).includes("@")) {
    // Retrieve the formula.
    const formula = atcvEffectChangeData.value;
    // Replace shorthand.
    // formula = formula
    //   .replace(/@abil\./g, '@abilities.')
    //   .replace(/@attr\./g, '@attributes.');
    // Roll the dice!
    // Build the roll.
    const data = actor ? actor.getRollData() : {};
    const roll = new Roll(formula, data);
    // Roll the dice.
    let myresult;
    //roll.roll();
    try {
      // TODO Roll#evaluate is becoming asynchronous. In the short term you may pass async=true or async=false
      // to evaluation options to nominate your preferred behavior.
      roll.evaluate({ async: false });
      //await roll.evaluate({async: true});
      myresult = roll.total ? String(roll.total) : roll.result;
    } catch {
      const evalValue = Roll.safeEval(String(roll.result));
      myresult = evalValue ? String(evalValue) : "";
    }
    myvalue = myresult;
  } else {
    try {
      const evalValue = Roll.safeEval(String(atcvEffectChangeData.value));
      myvalue = evalValue ? String(evalValue) : "";
    } catch {
      myvalue = atcvEffectChangeData.value;
    }
  }
  return {
    key: atcvEffectChangeData.key,
    value: myvalue,
    mode: atcvEffectChangeData.mode,
    priority: atcvEffectChangeData.priority,
  };
}

/**
 * Determine whether a container ignores the weight of the items it holds. The legacy
 * `system.capacity.weightless` flag and the dnd5e 6 `weightlessContents` property are both supported.
 * @param {object} item The container item to inspect
 * @returns {boolean} Whether the contents are weightless
 */
export function isWeightlessContainer(item) {
  if (foundry.utils.getProperty(item, "system.capacity.weightless") ?? false) {
    return true;
  }
  return item?.system?.properties?.has?.("weightlessContents") ?? false;
}

/**
 * Compute the weight of an item, including the carried contents for containers.
 * @param {object} item The item to weigh
 * @param {string} [baseUnits=null] Explicit weight unit overriding the configured one
 * @param {"metric"|"imperial"} [unitSystem=null]
 * @param {"character"|"npc"|"vehicle"} [_actorType=null] Kept for signature compatibility, the unit decides the weight
 * @param {boolean} [ignoreCurrency=false]
 * @returns {number} The item weight in the configured unit system
 */
export function getItemWeight(item, baseUnits = null, unitSystem = null, _actorType = null, ignoreCurrency = false) {
  const unitSystem0 = unitSystem ?? (game.settings.get("dnd5e", "metricWeightUnits") ? "metric" : "imperial");
  const baseUnits0 = baseUnits ?? CONFIG.DND5E.encumbrance.baseUnits.default?.[unitSystem0] ?? "lb";

  if (item.container || item.type === "container") {
    // Does the weight of the items in the container carry over to the actor?
    const currencyWeight = item.system.currencyWeight || 0;
    const contentsWeightNoCurrency = item.system.contentsWeight - currencyWeight || 0;
    const contentsWeightWithCurrency = item.system.contentsWeight || 0;
    const totalWeight = item.system.totalWeight || 0;
    const onlyContainerWeight = totalWeight - item.system.contentsWeight || 0;
    const containerWeight = ignoreCurrency ? contentsWeightNoCurrency : contentsWeightWithCurrency;
    const weightless = isWeightlessContainer(item);
    const itemWeight = weightless ? onlyContainerWeight : onlyContainerWeight + containerWeight;
    return itemWeight ?? 0;
  } else {
    // dnd5e 6 exposes totalWeightIn as the weight of the whole stack, so the quantity
    // is removed to keep returning the weight of a single item like the callers expect.
    const quantity = isRealNumber(item.system.quantity) && item.system.quantity > 0 ? item.system.quantity : 1;
    const value = item.system.totalWeightIn?.(baseUnits0[unitSystem0]);
    const itemWeight = isRealNumber(value) ? value / quantity : 0;
    return itemWeight ?? 0;
  }
}

/**
 * Read the quantity of an item, defaulting to zero.
 * @param {object} item The item to inspect
 * @returns {number} The item quantity
 */
export function getItemQuantity(item) {
  const itemQuantity = isRealNumber(item.system.quantity) ? item.system.quantity : 0;
  return itemQuantity ?? 0;
}

/**
 * Compute the bulk of an item, including the carried contents for containers.
 * @param {object} item The item to weigh
 * @param {"character"|"npc"|"vehicle"} [_baseUnits=null]
 * @param {"metric"|"imperial"} [_unitSystem=null]
 * @param {"default"|"vehicle"} [_actorType=default]
 * @param {boolean} [ignoreCurrency=false]
 * @returns {number} The item bulk
 */
export function getItemBulk(item, _baseUnits = null, _unitSystem = null, _actorType = null, ignoreCurrency = false) {
  // Does the weight of the items in the container carry over to the actor?
  if (item.container || item.type === "container") {
    const currencyWeight = item.system.currencyWeight || 0;
    const contentsWeightNoCurrency = item.system.contentsWeight - currencyWeight || 0;
    const contentsWeightWithCurrency = item.system.contentsWeight || 0;
    const totalWeight = item.system.totalWeight || 0;
    const onlyContainerWeight = totalWeight - item.system.contentsWeight || 0;
    const containerWeight = ignoreCurrency ? contentsWeightNoCurrency : contentsWeightWithCurrency;
    const weightless = isWeightlessContainer(item);
    const containerTotalWeight = weightless ? onlyContainerWeight : onlyContainerWeight + containerWeight;
    return checkBulkCategory(containerTotalWeight, item).bulk;
  } else {
    const itemBulk = foundry.utils.getProperty(item, `flags.${CONSTANTS.MODULE_ID}.bulk`);
    const itemWeightBulk = isRealNumber(itemBulk) ? itemBulk : 0;
    return itemWeightBulk ?? 0;
  }
}

/**
 * Localize the configured bulk unit label.
 * @returns {string} The bulk label
 */
export function getBulkLabel() {
  const bulkLabelI18n = Logger.i18n(`${CONSTANTS.MODULE_ID}.label.bulk.Bulk`);
  const displayedUnits = game.settings.get(CONSTANTS.MODULE_ID, "unitsBulk");
  const bulkLabel = capitalizeFirstLetter(displayedUnits ?? bulkLabelI18n);
  return bulkLabel;
}

/**
 * Localize the configured weight unit label.
 * @returns {string} The weight label
 */
export function getWeightLabel() {
  const unitSystem = game.settings.get("dnd5e", "metricWeightUnits") ? "metric" : "imperial";
  const displayedUnits =
    unitSystem === "metric"
      ? game.settings.get(CONSTANTS.MODULE_ID, "unitsMetric")
      : game.settings.get(CONSTANTS.MODULE_ID, "units");
  const weightLabel = capitalizeFirstLetter(displayedUnits);
  return weightLabel;
}

function capitalizeFirstLetter(string) {
  return string.charAt(0).toUpperCase() + string.slice(1);
}

/* Whether this is a valid item to put in a backpack. */
/**
 * Test whether an item can be stowed in a Backpack Manager bag.
 * @param {object} item The item to validate
 * @returns {boolean} True when the item is a valid stowed item
 */
export function isValidBackPackManagerItem(item) {
  if (!backPackManagerActive) {
    return false;
  }
  if (game.system.id === "dnd5e") {
    if (["class", "subclass", "feat", "spell", "background", "race"].includes(item.type)) {
      return false;
    }
    if (item.system.quantity < 1) {
      return false;
    }
    if (item.type !== "backpack") {
      return true;
    }
  }

  // it must not be setup with this module:
  const uuid = item.getFlag(CONSTANTS.BACKPACK_MANAGER_MODULE_ID, "containerActorUuid");
  if (!uuid) {
    return true;
  }

  const backpack = fromUuidSync(uuid);
  if (!backpack) {
    return true;
  }
  // if for some ungodly reason, you put yourself in yourself:
  if (backpack === item.parent) {
    return true;
  }
  return false;
}

/* Whether this is a valid item to put in a backpack. */
/**
 * Retrieve the Backpack Manager actor owning an item.
 * @param {object} item The item carrying the Backpack Manager flag
 * @returns {object|undefined} The owning actor
 */
export function retrieveBackPackManagerItem(item) {
  if (!backPackManagerActive || !item) {
    return undefined;
  }
  if (!foundry.utils.hasProperty(item, `flags.${CONSTANTS.BACKPACK_MANAGER_MODULE_ID}.containerActorUuid`)) {
    return undefined;
  }

  // it must not be setup with this module:
  const uuid = foundry.utils.getProperty(item, `flags.${CONSTANTS.BACKPACK_MANAGER_MODULE_ID}.containerActorUuid`);
  if (!uuid) {
    return undefined;
  }

  const backpack = fromUuidSync(uuid);
  if (!backpack) {
    Logger.warn(`No backpack (Actor) is been found with uuid:${uuid} on item: ${item.name}`);
    return undefined;
  }
  // if for some ungodly reason, you put yourself in yourself:
  if (backpack === item.parent) {
    Logger.warn(
      `No backpack (Actor) is been evaluate with uuid:${uuid} on item: ${item.name} if for some ungodly reason, you put yourself in yourself`,
    );
    return undefined;
  }
  return backpack;
}

// The items stowed on the Backpack Actor.
/**
 * List the items stowed on a Backpack Manager bag.
 * @param {object} bag The bag actor
 * @returns {object[]} The stowed items sorted by name
 */
export function stowedItemBackPackManager(bag) {
  return bag.items
    .filter((item) => {
      return isValidBackPackManagerItem(item);
    })
    .sort((a, b) => {
      return a.name.localeCompare(b.name);
    });
}

// // The items held on the Actor.
// export function itemItemBackPackManager(bag) {
// 	return this.actor.items
// 		.filter((item) => {
// 			return isValidBackPackManagerItem(item);
// 		})
// 		.sort((a, b) => {
// 			return a.name.localeCompare(b.name);
// 		});
// }

/**
 * Compute the weight stored in a Backpack Manager bag.
 * @param {object} item The bag item
 * @param {object} bag The bag actor
 * @param {boolean} ignoreCurrency Whether currency weight is excluded
 * @returns {number} The stored weight or item count
 */
export function calculateBackPackManagerWeight(item, bag, ignoreCurrency) {
  const data = {};
  const stowed = stowedItemBackPackManager(bag);

  const type = item.system.capacity.type;
  if (type === "weight") {
    const backpackManagerWeight =
      API.calculateWeightOnActorWithItems(bag, stowed, ignoreCurrency)?.totalWeight ?? getItemWeight(item);
    data.bagValue = backpackManagerWeight;
  } else if (type === "items") {
    data.bagValue = stowed.reduce((acc, item) => {
      return acc + getItemQuantity(item);
    }, 0);
  }

  return data.bagValue;
}

/**
 * Compute the bulk stored in a Backpack Manager bag.
 * @param {object} item The bag item
 * @param {object} bag The bag actor
 * @param {boolean} ignoreCurrency Whether currency bulk is excluded
 * @returns {number} The stored bulk or item count
 */
export function calculateBackPackManagerBulk(item, bag, ignoreCurrency) {
  const data = {};
  const stowed = stowedItemBackPackManager(bag);

  const type = item.system.capacity.type;
  if (type === "weight") {
    const backpackManagerBulk =
      API.calculateBulkOnActorWithItems(bag, stowed, ignoreCurrency)?.totalWeight ?? getItemBulk(item);
    data.bagValue = backpackManagerBulk;
  } else if (type === "items") {
    data.bagValue = stowed.reduce((acc, item) => {
      return acc + getItemQuantity(item);
    }, 0);
  }

  return data.bagValue;
}
