import Logger from "./logger-utility.js";

/**
 * Helpers resolving Foundry documents from identifiers, uuids and placeables.
 */
export class RetrieveHelpers {
  /**
   * Resolve the uuid of a document from its collection type, pack and identifier.
   *
   * @param {object} options - the lookup criteria
   * @param {string} [options.documentName] - the expected document name
   * @param {string} [options.documentId] - the expected document identifier
   * @param {string} [options.documentCollectionType] - the collection type holding the document
   * @param {string} [options.documentPack] - the pack identifier holding the document
   * @param {boolean} [options.ignoreError=false] - whether a missing document returns undefined instead of throwing
   */
  static retrieveUuid({ documentName, documentId, documentCollectionType, documentPack, ignoreError = false }) {
    let uuid = null;
    if (documentCollectionType || documentPack === "world") {
      const collection = game.collections.get(documentCollectionType);
      if (!collection) {
        // DO NOTHING
        Logger.warn(`Cannot retrieve collection for ${collection}`);
      } else {
        // Get the original document, if the name still matches - take no action
        const original = documentId ? collection.get(documentId) : null;
        if (original) {
          if (documentName) {
            if (original.name !== documentName) {
              // DO NOTHING
            } else {
              return original.uuid;
            }
          } else {
            return original.uuid;
          }
        }
        // Otherwise, find the document by ID or name (ID preferred)
        const doc = collection.find((e) => e.id === documentId || e.name === documentName) || null;
        if (doc) {
          return doc.uuid;
        }
      }
    }
    if (documentPack) {
      const pack = RetrieveHelpers.getCompendiumCollectionSync(documentPack, ignoreError);
      if (!pack) {
        // DO NOTHING
        Logger.warn(`Cannot retrieve pack for ${documentPack}`);
      } else {
        // Get the original entry, if the name still matches - take no action
        const original = documentId ? pack.index.get(documentId) : null;
        if (original) {
          if (documentName) {
            if (original.name !== documentName) {
              // DO NOTHING
            } else {
              return original.uuid;
            }
          } else {
            return original.uuid;
          }
        }

        // Otherwise, find the document by ID or name (ID preferred)
        const doc = pack.index.find((i) => i._id === documentId || i.name === documentName) || null;
        if (doc) {
          return doc.uuid;
        }
      }
    }
    return uuid;
  }

  /**
   * Retrieve the document behind a uuid, a document or a placeable.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @returns {object|undefined} The resolved document
   */
  static getDocument(target) {
    if (RetrieveHelpers.stringIsUuid(target)) {
      target = fromUuidSync(target);
    }
    return target?.document ?? target;
  }

  /**
   * Test whether a string looks like a document uuid.
   * @param {string} inId The candidate identifier
   * @returns {boolean} True when the value is a uuid-like string
   */
  static stringIsUuid(inId) {
    const valid = typeof inId === "string" && (inId.match(/\./g) || []).length && !inId.endsWith(".");
    if (valid) {
      return !!fromUuidSync(inId);
    } else {
      return false;
    }
  }

  /**
   * Resolve the uuid of an identifier, uuid, document or placeable.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @returns {string|undefined} The resolved uuid
   */
  static getUuid(target) {
    if (RetrieveHelpers.stringIsUuid(target)) {
      return target;
    }
    const document = RetrieveHelpers.getDocument(target);
    return document?.uuid ?? false;
  }

  /**
   * Synchronously retrieve a compendium collection.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {object|undefined} The compendium collection document
   */
  static getCompendiumCollectionSync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`CompendiumCollection is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof CompendiumCollection) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof CompendiumCollection) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = fromUuidSync(targetTmp);
    } else {
      if (game.packs.get(targetTmp)) {
        targetTmp = game.packs.get(targetTmp);
      } else if (!ignoreName && game.packs.getName(targetTmp)) {
        targetTmp = game.packs.getName(targetTmp);
      }
    }
    // }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`CompendiumCollection is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`CompendiumCollection is not found`, true, targetTmp);
      }
    }
    // Type checking
    if (!(targetTmp instanceof CompendiumCollection)) {
      if (ignoreError) {
        Logger.warn(`Invalid CompendiumCollection`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Invalid CompendiumCollection`, true, targetTmp);
      }
    }
    return targetTmp;
  }

  /**
   * Asynchronously retrieve a compendium collection.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {Promise<object|undefined>} The compendium collection document
   */
  static async getCompendiumCollectionAsync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`CompendiumCollection is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof CompendiumCollection) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof CompendiumCollection) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = await fromUuid(targetTmp);
    } else {
      if (game.packs.get(targetTmp)) {
        targetTmp = game.packs.get(targetTmp);
      } else if (!ignoreName && game.packs.getName(targetTmp)) {
        targetTmp = game.packs.getName(targetTmp);
      }
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`CompendiumCollection is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`CompendiumCollection is not found`, true, targetTmp);
      }
    }
    // Type checking
    if (!(targetTmp instanceof CompendiumCollection)) {
      if (ignoreError) {
        Logger.warn(`Invalid CompendiumCollection`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Invalid CompendiumCollection`, true, targetTmp);
      }
    }
    return targetTmp;
  }

  /**
   * Synchronously retrieve a user.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {object|undefined} The user document
   */
  static getUserSync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`User is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof User) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof User) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = fromUuidSync(targetTmp);
    } else {
      if (game.users.get(targetTmp)) {
        targetTmp = game.users.get(targetTmp);
      } else if (!ignoreName && game.users.getName(targetTmp)) {
        targetTmp = game.users.getName(targetTmp);
      }
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`User is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`User is not found`, true, targetTmp);
      }
    }
    // Type checking
    // if (!(targetTmp instanceof User)) {
    //   if (ignoreError) {
    //     Logger.warn(`Invalid User`, false, targetTmp);
    //     return;
    //   } else {
    //     throw Logger.error(`Invalid User`, true, targetTmp);
    //   }
    // }
    return targetTmp;
  }

  /**
   * Synchronously retrieve an actor.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {object|undefined} The actor document
   */
  static getActorSync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`Actor is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof Actor) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof Actor) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = fromUuidSync(targetTmp);
    } else {
      if (game.actors.get(targetTmp)) {
        targetTmp = game.actors.get(targetTmp);
      } else if (!ignoreName && game.actors.getName(targetTmp)) {
        targetTmp = game.actors.getName(targetTmp);
      }
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`Actor is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Actor is not found`, true, targetTmp);
      }
    }
    // Type checking
    // if (!(targetTmp instanceof Actor)) {
    //   if (ignoreError) {
    //     Logger.warn(`Invalid Actor`, false, targetTmp);
    //     return;
    //   } else {
    //     throw Logger.error(`Invalid Actor`, true, targetTmp);
    //   }
    // }
    return targetTmp;
  }

  /**
   * Asynchronously retrieve an actor.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {Promise<object|undefined>} The actor document
   */
  static async getActorAsync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`Actor is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof Actor) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof Actor) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = await fromUuid(targetTmp);
    } else {
      if (game.actors.get(targetTmp)) {
        targetTmp = game.actors.get(targetTmp);
      } else if (!ignoreName && game.actors.getName(targetTmp)) {
        targetTmp = game.actors.getName(targetTmp);
      }
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`Actor is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Actor is not found`, true, targetTmp);
      }
    }
    // Type checking
    if (!(targetTmp instanceof Actor)) {
      if (ignoreError) {
        Logger.warn(`Invalid Actor`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Invalid Actor`, true, targetTmp);
      }
    }
    return targetTmp;
  }

  /**
   * Synchronously retrieve a journal entry.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {object|undefined} The journal entry document
   */
  static getJournalSync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`Journal is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof JournalEntry) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof JournalEntry) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = fromUuidSync(targetTmp);
    } else {
      if (game.journal.get(targetTmp)) {
        targetTmp = game.journal.get(targetTmp);
      } else if (!ignoreName && game.journal.getName(targetTmp)) {
        targetTmp = game.journal.getName(targetTmp);
      }
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`Journal is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Journal is not found`, true, targetTmp);
      }
    }
    // Type checking
    // if (!(targetTmp instanceof JournalEntry)) {
    //   if (ignoreError) {
    //     Logger.warn(`Invalid Journal`, false, targetTmp);
    //     return;
    //   } else {
    //     throw Logger.error(`Invalid Journal`, true, targetTmp);
    //   }
    // }
    return targetTmp;
  }

  /**
   * Asynchronously retrieve a journal entry.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {Promise<object|undefined>} The journal entry document
   */
  static async getJournalAsync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`Journal is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof JournalEntry) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof JournalEntry) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = await fromUuid(targetTmp);
    } else {
      if (game.journal.get(targetTmp)) {
        targetTmp = game.journal.get(targetTmp);
      } else if (!ignoreName && game.journal.getName(targetTmp)) {
        targetTmp = game.journal.getName(targetTmp);
      }
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`Journal is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Journal is not found`, true, targetTmp);
      }
    }
    // Type checking
    if (!(targetTmp instanceof JournalEntry)) {
      if (ignoreError) {
        Logger.warn(`Invalid Journal`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Invalid Journal`, true, targetTmp);
      }
    }
    return targetTmp;
  }

  /**
   * Synchronously retrieve a macro.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {object|undefined} The macro document
   */
  static getMacroSync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`Macro is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof Macro) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof Macro) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = fromUuidSync(targetTmp);
    } else {
      if (game.macros.get(targetTmp)) {
        targetTmp = game.macros.get(targetTmp);
      } else if (!ignoreName && game.macros.getName(targetTmp)) {
        targetTmp = game.macros.getName(targetTmp);
      }
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`Macro is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Macro is not found`, true, targetTmp);
      }
    }
    // Type checking
    // if (!(targetTmp instanceof Macro)) {
    //   if (ignoreError) {
    //     Logger.warn(`Invalid Macro`, false, targetTmp);
    //     return;
    //   } else {
    //     throw Logger.error(`Invalid Macro`, true, targetTmp);
    //   }
    // }
    return targetTmp;
  }

  /**
   * Asynchronously retrieve a macro.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {Promise<object|undefined>} The macro document
   */
  static async getMacroAsync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`Macro is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof Macro) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof Macro) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = await fromUuid(targetTmp);
    } else {
      if (game.macros.get(targetTmp)) {
        targetTmp = game.macros.get(targetTmp);
      } else if (!ignoreName && game.macros.getName(targetTmp)) {
        targetTmp = game.macros.getName(targetTmp);
      }
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`Macro is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Macro is not found`, true, targetTmp);
      }
    }
    // Type checking
    if (!(targetTmp instanceof Macro)) {
      if (ignoreError) {
        Logger.warn(`Invalid Macro`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Invalid Macro`, true, targetTmp);
      }
    }
    return targetTmp;
  }

  /**
   * Synchronously retrieve a scene.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {object|undefined} The scene document
   */
  static getSceneSync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`Scene is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof Scene) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof Scene) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = fromUuidSync(targetTmp);
    } else {
      if (game.scenes.get(targetTmp)) {
        targetTmp = game.scenes.get(targetTmp);
      } else if (!ignoreName && game.scenes.getName(targetTmp)) {
        targetTmp = game.scenes.getName(targetTmp);
      }
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`Scene is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Scene is not found`, true, targetTmp);
      }
    }
    // Type checking
    // if (!(targetTmp instanceof Scene)) {
    //   if (ignoreError) {
    //     Logger.warn(`Invalid Scene`, false, targetTmp);
    //     return;
    //   } else {
    //     throw Logger.error(`Invalid Scene`, true, targetTmp);
    //   }
    // }
    return targetTmp;
  }

  /**
   * Asynchronously retrieve a scene.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {Promise<object|undefined>} The scene document
   */
  static async getSceneAsync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`Scene is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof Scene) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof Scene) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = await fromUuid(targetTmp);
    } else {
      if (game.scenes.get(targetTmp)) {
        targetTmp = game.scenes.get(targetTmp);
      } else if (!ignoreName && game.scenes.getName(targetTmp)) {
        targetTmp = game.scenes.getName(targetTmp);
      }
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`Scene is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Scene is not found`, true, targetTmp);
      }
    }
    // Type checking
    if (!(targetTmp instanceof Scene)) {
      if (ignoreError) {
        Logger.warn(`Invalid Scene`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Invalid Scene`, true, targetTmp);
      }
    }
    return targetTmp;
  }

  /**
   * Synchronously retrieve an item.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {object|undefined} The item document
   */
  static getItemSync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`Item is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof Item) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof Item) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = fromUuidSync(targetTmp);
    } else {
      if (game.items.get(targetTmp)) {
        targetTmp = game.items.get(targetTmp);
      } else if (!ignoreName && game.items.getName(targetTmp)) {
        targetTmp = game.items.getName(targetTmp);
      }
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`Item is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Item is not found`, true, targetTmp);
      }
    }
    // Type checking
    // if (!(targetTmp instanceof Item)) {
    //   if (ignoreError) {
    //     Logger.warn(`Invalid Item`, false, targetTmp);
    //     return;
    //   } else {
    //     throw Logger.error(`Invalid Item`, true, targetTmp);
    //   }
    // }
    return targetTmp;
  }

  /**
   * Asynchronously retrieve an item.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {Promise<object|undefined>} The item document
   */
  static async getItemAsync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`Item is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof Item) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof Item) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = await fromUuid(targetTmp);
    } else {
      if (game.items.get(targetTmp)) {
        targetTmp = game.items.get(targetTmp);
      } else if (!ignoreName && game.items.getName(targetTmp)) {
        targetTmp = game.items.getName(targetTmp);
      }
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`Item is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Item is not found`, true, targetTmp);
      }
    }
    // Type checking
    if (!(targetTmp instanceof Item)) {
      if (ignoreError) {
        Logger.warn(`Invalid Item`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Invalid Item`, true, targetTmp);
      }
    }
    return targetTmp;
  }

  /**
   * Synchronously retrieve the path of a playlist sound.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [_ignoreName=true] Whether the name lookup is skipped
   * @returns {object|undefined} The playlist sound document
   */
  static getPlaylistSoundPathSync(target, ignoreError = false, _ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`PlaylistSound is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof PlaylistSound) {
      return targetTmp.path;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof PlaylistSound) {
      return targetTmp;
    }
    if (typeof targetTmp === "string" || targetTmp instanceof String) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = fromUuidSync(targetTmp);
    } else {
      targetTmp = game.playlists.contents
        .flatMap((playlist) => playlist.sounds.contents)
        .find((playlistSound) => {
          return playlistSound.id === targetTmp || playlistSound.name === targetTmp;
        });
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`PlaylistSound is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`PlaylistSound is not found`, true, targetTmp);
      }
    }
    // Type checking
    // if (!(targetTmp instanceof PlaylistSound)) {
    //   if (ignoreError) {
    //     Logger.warn(`Invalid PlaylistSound`, false, targetTmp);
    //     return;
    //   } else {
    //     throw Logger.error(`Invalid PlaylistSound`, true, targetTmp);
    //   }
    // }
    return targetTmp.path;
  }

  /**
   * Asynchronously retrieve the path of a playlist sound.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [_ignoreName=true] Whether the name lookup is skipped
   * @returns {Promise<object|undefined>} The playlist sound document
   */
  static async getPlaylistSoundPathAsync(target, ignoreError = false, _ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`PlaylistSound is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof PlaylistSound) {
      return targetTmp.path;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof PlaylistSound) {
      return targetTmp;
    }
    if (typeof targetTmp === "string" || targetTmp instanceof String) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = await fromUuid(targetTmp);
    } else {
      targetTmp = game.playlists.contents
        .flatMap((playlist) => playlist.sounds.contents)
        .find((playlistSound) => {
          return playlistSound.id === targetTmp || playlistSound.name === targetTmp;
        });
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`PlaylistSound is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`PlaylistSound is not found`, true, targetTmp);
      }
    }
    // Type checking
    if (!(targetTmp instanceof PlaylistSound)) {
      if (ignoreError) {
        Logger.warn(`Invalid PlaylistSound`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Invalid PlaylistSound`, true, targetTmp);
      }
    }
    return targetTmp.path;
  }

  /**
   * Synchronously retrieve a token document.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {object|undefined} The token document
   */
  static getTokenSync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`Token is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof Token) {
      return targetTmp;
    }
    if (targetTmp instanceof TokenDocument) {
      targetTmp = targetTmp?.object ?? targetTmp;
      return targetTmp;
    }
    if (targetTmp instanceof Actor) {
      if (targetTmp.token) {
        targetTmp = canvas.tokens.get(targetTmp.token);
      } else {
        targetTmp = targetTmp.prototypeToken;
      }
      if (!targetTmp) {
        if (ignoreError) {
          Logger.warn(`Token is not found`, false, targetTmp);
          return;
        } else {
          throw Logger.error(`Token is not found`, true, targetTmp);
        }
      }
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }
    if (targetTmp instanceof Token) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = fromUuidSync(targetTmp);
    } else {
      targetTmp = canvas.tokens?.placeables.find((t) => {
        return t.id === target;
      });
      if (!ignoreName) {
        targetTmp = canvas.tokens?.placeables.find((t) => {
          return t.name === target;
        });
      }
    }
    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`Token is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Token is not found`, true, targetTmp);
      }
    }
    targetTmp = targetTmp?.token ?? targetTmp;
    if (targetTmp instanceof TokenDocument) {
      targetTmp = targetTmp?.object ?? targetTmp;
    }
    // Type checking
    // if (!(targetTmp instanceof Token)) {
    //   if (ignoreError) {
    //     Logger.warn(`Invalid Token`, false, targetTmp);
    //     return;
    //   } else {
    //     throw Logger.error(`Invalid Token`, true, targetTmp);
    //   }
    // }
    return targetTmp;
  }

  /**
   * Synchronously retrieve a roll table.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {object|undefined} The roll table document
   */
  static getRollTableSync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`RollTable is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof RollTable) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof RollTable) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = fromUuidSync(targetTmp);
    } else {
      if (game.tables.get(targetTmp)) {
        targetTmp = game.tables.get(targetTmp);
      } else if (!ignoreName && game.tables.getName(targetTmp)) {
        targetTmp = game.tables.getName(targetTmp);
      }
    }

    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`RollTable is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`RollTable is not found`, true, targetTmp);
      }
    }
    // Type checking
    // if (!(targetTmp instanceof RollTable)) {
    //   if (ignoreError) {
    //     Logger.warn(`Invalid RollTable`, false, targetTmp);
    //     return;
    //   } else {
    //     throw Logger.error(`Invalid RollTable`, true, targetTmp);
    //   }
    // }
    return targetTmp;
  }

  /**
   * Asynchronously retrieve a roll table.
   * @param {string|object} target The identifier, uuid or document to resolve
   * @param {boolean} [ignoreError=false] Whether a missing document returns undefined instead of throwing
   * @param {boolean} [ignoreName=true] Whether the name lookup is skipped
   * @returns {Promise<object|undefined>} The roll table document
   */
  static async getRollTableAsync(target, ignoreError = false, ignoreName = true) {
    let targetTmp = target;
    if (!targetTmp) {
      throw Logger.error(`RollTable is undefined`, true, targetTmp);
    }
    if (targetTmp instanceof RollTable) {
      return targetTmp;
    }
    // This is just a patch for compatibility with others modules
    if (targetTmp.document) {
      targetTmp = targetTmp.document;
    }
    if (targetTmp.uuid) {
      targetTmp = targetTmp.uuid;
    }

    if (targetTmp instanceof RollTable) {
      return targetTmp;
    }
    if (RetrieveHelpers.stringIsUuid(targetTmp)) {
      targetTmp = await fromUuid(targetTmp);
    } else {
      if (game.tables.get(targetTmp)) {
        targetTmp = game.tables.get(targetTmp);
      } else if (!ignoreName && game.tables.getName(targetTmp)) {
        targetTmp = game.tables.getName(targetTmp);
      }
    }

    if (!targetTmp) {
      if (ignoreError) {
        Logger.warn(`RollTable is not found`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`RollTable is not found`, true, targetTmp);
      }
    }
    // Type checking
    if (!(targetTmp instanceof RollTable)) {
      if (ignoreError) {
        Logger.warn(`Invalid RollTable`, false, targetTmp);
        return;
      } else {
        throw Logger.error(`Invalid RollTable`, true, targetTmp);
      }
    }
    return targetTmp;
  }
}
