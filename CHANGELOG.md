# Changelog

Notable changes to this module are recorded here, following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Notes for releases before 0.16.1 were written in the legacy changelog format and remain available in the [GitHub releases](https://github.com/p4535992/foundryvtt-variant-encumbrance-dnd5e/releases).

## [Unreleased]

## [14.0.3] - 2026-12-23

### Changed

- The illustrated guide now compares the default D&D 5e and Tidy 5e sheets for characters, NPCs and vehicles. It includes examples of Standard, Bulk and Custom rules.

### Fixed

- With only Custom enabled, adding an item or changing its quantity on an open actor sheet now updates movement speed along with the load meter. Removing the last item clears the penalty.
- With several systems enabled, the module now compares all updated tiers before applying a single effect. Unloading an actor immediately replaces or removes the previous penalty.
- Players no longer get permission errors when the GM enables Bulk or Custom on an actor they do not own. Clients with read-only access also skip writing encumbrance flags and effects on inventory changes.

## [14.0.2] - 2026-12-22

### Added

- The public API exposes the custom system calculations (`calculateCustomOnActor`, `calculateCustomOnActorFromId`, `calculateCustomOnTokenFromId`, `calculateCustomOnActorWithItems` and their `...Arr` variants), mirroring the bulk methods, and the [module API guide](wiki/api/api.md) documents the encumbrance, bulk and custom methods together.

### Changed

- The module title is now `Variant Encumbrance`: the `+Midi` suffix is removed from the manifest title and from `MODULE_TITLE`, so Foundry lists the module under the new name; the module id stays `variant-encumbrance-dnd5e`.
- `lib-wrapper` is no longer a required dependency: it moves to the recommended modules, because the bundled libWrapper shim wraps `CONFIG.Actor.documentClass.prototype.prepareData` when libWrapper is not installed and warns the GM once.
- Dynamic Active Effects is declared among the recommended modules of the manifest, matching the dependency table of the README.

### Removed

- The integrations with the modules that are not available for Foundry 14 are removed: the Item Collection/Item Container weight and bulk calculation with its `useEquippedUnequippedItemCollectionFeature` setting, the Backpack Manager container weight and bulk calculation, and the DF Quality of Life Vehicle Cargo Capacity Unit handling, together with the `itemcollection`, `backpack-manager` and `df-qol` module identifiers. The `df-qol` conflict declaration stays in the module manifest.
- The Inventory Plus integration is removed, because the module is not available for Foundry 14: the `inventory-plus` module identifier, the category weight and bulk handling read from the actor flags, the `flags.inventory-plus` update filter, the `invPlusActive` calculation parameter and the `calculateWeightOnActorWithItemsNoInventoryPlus` and `calculateBulkOnActorWithItemsNoInventoryPlus` API methods, which duplicated `calculateWeightOnActorWithItems` and `calculateBulkOnActorWithItems`.

## [14.0.1] - 2026-12-22

### Added

- The DAE integration reads the Active Effect changes on the encumbered and heavily encumbered thresholds (`system.attributes.encumbrance.thresholds.encumbered`, `system.attributes.encumbrance.thresholds.heavilyEncumbered` and the `system.attributes.encumbrance` and `system.attributes.encumbrance.heavily` aliases), so an effect can adjust the two lower variant levels instead of the maximum only (issue #38).
- The Standard and Bulk systems read their thresholds from configurable rules (`standardRules`, `bulkRules`): each row is a threshold formula evaluated against the actor context (`@str`, `@strMult`, `@sizeMult`, `@lightMult`, `@mediumMult`, `@heavyMult` for Standard; `@slots` and `@bulkMin` for Bulk), so a system exposes N tiers with N-1 thresholds. The shipped defaults reproduce the previous thresholds exactly (issue #29).
- The `dominantEncumbranceSystem` setting chooses which active system owns the single encumbrance Active Effect when two systems reach the same encumbrance level; when the preferred system is disabled the first active system in the order Standard, Bulk, Custom wins. The effect records its owning system in the module flag.
- When the Standard, Bulk and Custom systems are all disabled the module leaves the native dnd5e encumbrance untouched: no thresholds, no meter, no item weight field and no Active Effect are applied.
- The Custom system is available as the third independently toggleable system (`enableCustomSystem`): it measures the load with the Standard or Bulk base chosen in its dialog, evaluates its own thresholds and shows its own encumbrance bar and item weight field (`customWeight`). A row without the custom formula switch inherits the formula of the base row with the same identifier.
- The threshold rules of the three systems are edited from three ApplicationV2 dialogs registered as module settings menus (Standard, Bulk and Custom system rules): the dialogs add and remove threshold rows, validate the formulas, keep the last row as the overburdened tier and restore the shipped defaults.
- The Active Effect changes of the three encumbrance effects (Encumbered, Heavily Encumbered and Overburdened) are configurable for each system (`standardEffects`, `bulkEffects`, `customEffects`) from three ApplicationV2 dialogs registered as module settings menus (Standard, Bulk and Custom system effects): every effect lists its change rows with key, type and value, so a table can choose which conditions the encumbrance effects apply instead of the shipped MidiQOL disadvantage flags (issue #25).
- The encumbrance meter draws a marker for every threshold beyond the two native breakpoints, so a rules system with more than three tiers keeps all its tier boundaries visible.
- The module ships an Italian translation (`lang/it.json`) covering the settings, the rules dialogs, the Active Effects and the module settings application.

### Changed

- The Standard and Bulk systems only manage the encumbrance Active Effect when they are the dominant system, so two enabled systems no longer fight over the same effect name.
- The MidiQOL disadvantage changes of the Heavily Encumbered and Overburdened effects are part of the configurable effect definition: they are applied as configured, so without MidiQOL the `flags.midi-qol.*` custom changes stay inert on the effect instead of being dropped, while the separate no-MidiQOL effect templates are gone.
- The Bulk system applies the Encumbered effect to a threshold row that selects the encumbered effect instead of the Heavily Encumbered one, so each of the three effect definitions of the Bulk system produces its own effect.
- An encumbrance Active Effect left by a system that is no longer dominant is removed when the dominant system synchronizes the effect, so the single Active Effect always belongs to the system that owns it.
- The README screenshots are refreshed for Foundry 14 and D&D 5th Edition 6: the Standard, Bulk and Custom meters, the sheet controls menu entries, the item sheet and inventory weight values and the three threshold rules dialogs, and the superseded screenshots and video are no longer embedded in the README.
- The active encumbrance meters share the single encumbrance card of the D&D 5th Edition 6 sheet: the Bulk and Custom bars are stacked in the native card instead of cloning the whole card, so the Strength, Size and Multiplier labels are shown once, each stacked bar carries the letter of its system (`S`, `B`, `C`) while more than one meter is visible, and the stacked bars are indented by the 3 px covered by the native sidebar collapser so the three bars share the same visible left edge.

### Fixed

- A change on `system.attributes.encumbrance.max` is applied to the maximum carrying capacity instead of the Strength score, and the two lower thresholds follow the same ratio used by the module multipliers: with the default 5/10/15 multipliers a maximum of 340 lb gives thresholds of 113.3 lb and 226.7 lb instead of 193.3 lb, 386.7 lb and 580 lb.
- An Active Effect overriding the whole `system.attributes.encumbrance` object no longer breaks the actor preparation.
- The Bulk and Custom weight fields are shown on the D&D 5th Edition 6 item sheet again: the system no longer renders the `.item-properties` container, so the module inserts the fields after the description pills of the Description tab.
- The threshold rules dialogs show the base system name and the legend of the formula variables, one line per `@` variable with the value it reads, and the threshold table fits the dialog width. The settings menu entry of each system repeats the same legend in its hint.

## [14.0.0] - 2026-12-21

### Added

- The encumbrance tier colours are documented in the README with screenshots of the weight and bulk meters on the character, NPC and vehicle sheets.

### Changed

- The weight unit system, the currency weight and the encumbrance rule are read from the `dnd5e.settings` cache exposed by D&D 5th Edition 6, keeping `game.settings.get` as fallback.
- The native `CONFIG.DND5E.encumbrance.threshold` values of the encumbered and heavily encumbered tiers follow the module `lightMultiplier` and `mediumMultiplier` settings, so the system encumbrance meter and the native statuses use the same tiers as the module.
- The pre-D&D 5th Edition 6 compatibility fallbacks are removed, since the module targets the system 6.1.2 only: the subtype is read from `system.type.value`, the movement speeds from `system.attributes.movement.speeds`, the vehicle cargo capacity from the `{ value, units }` object and the weightless container from the `weightlessContents` property, and the sheet rendering no longer branches on the system version.
- The pre-Foundry 14 sheet integration is removed, since the module targets Foundry 14 only: the `renderActorSheet`, `renderItemSheet` and `getActorSheetHeaderButtons` hooks, the sheet class branches for the legacy sheets and the numeric Active Effect change modes are gone, and the ApplicationV2 hooks are the only sheet integration.

### Fixed

- The actor sheet integration now uses the Foundry 14 ApplicationV2 hooks (`renderBaseActorSheet`) so the encumbrance calculation, the weight display and the per-actor switches run on the D&D 5th Edition 6 character, NPC and vehicle sheets.
- The per-actor encumbrance switch is offered as an ApplicationV2 header control (`getHeaderControlsBaseActorSheet`) and the actor flags are created on the first sheet render, so the encumbrance Active Effects are applied again.
- The encumbrance meter of the D&D 5th Edition 6 sheet is updated through `--bar-percentage`, `--breakpoint-low` and `--breakpoint-high`, with the value and maximum spans refreshed.
- The native `system.attributes.encumbrance` object is updated in place, keeping the D&D 5th Edition 6 `thresholds`, `stops` and modifiers instead of replacing them with a partial object.
- Item changes are handled after the documents are created, updated or deleted, so the encumbrance tier and the Active Effects follow every change immediately and deleting an item restores the previous tier.
- Item weight no longer counts the stack quantity twice when an item has a quantity greater than one.
- Item sheet weight suggestions target the D&D 5th Edition 6 `system.weight.value` field.
- Vehicle cargo capacity reads the D&D 5th Edition 6 `{ value, units }` object.
- Replaced the removed `Math.clamped` helper with `Math.clamp` and moved the Active Effect changes to `system.changes` with string change types.
- Containers marked weightless with the D&D 5th Edition 6 `weightlessContents` property no longer add the weight of their contents to the actor.
- Item weight lookup resolves the D&D 5th Edition 6 unit map (`baseUnits.default.imperial`/`metric`) before calling `totalWeightIn`.
- Item subtype checks for ammunition and armor categories read the D&D 5th Edition 6 `system.type.value` field.
- Creature size capacity multipliers read the D&D 5th Edition 6 `CONFIG.DND5E.actorSizes` configuration, keeping the previous values as fallback.
- The encumbrance Active Effects write the D&D 5th Edition 6 `system.attributes.movement.speeds.*` keys and read the movement speeds from the same map, instead of relying on the system compatibility shims.
- When the native D&D 5th Edition `variant` encumbrance rule is enabled, the module keeps the native encumbrance status effect and leaves the speed penalties to the system instead of removing the status and applying a second reduction.
- Container weight uses the D&D 5th Edition 6 container weight and contents weight, so weightless containers no longer subtract their contents and compendium containers fall back to the container weight instead of zero.
- The single item weight and bulk API methods no longer count the contents of a container twice.
- The standard weight calculation option derives the encumbrance tier from the computed thresholds, because D&D 5th Edition 6 no longer exposes a usable `encumbered` flag on the system encumbrance object.
- The native encumbrance effect is also recognised by the padded D&D 5th Edition 6 `dnd5eencumbered00` identifier, alongside its statuses.
- The inventory weight cell of the D&D 5th Edition 6 sheet is read from the `li.item .item-detail.item-weight` element, so the weight and bulk display options update the item rows and keep the weight icon.
- The bulk meter is a copy of the D&D 5th Edition 6 encumbrance meter and is updated through `--bar-percentage`, `--breakpoint-low`, `--breakpoint-high` and the `.label .value` and `.label .max` spans, instead of rewriting the legacy `.encumbrance-bulk` markup.
- The Active Effect changes targeting `system.attributes.encumbrance.max` and `system.attributes.capacity.cargo` are read with the Foundry 14 string change type, because the evaluated change returned the removed numeric mode.
- The bulk meter follows the Active Inventory thresholds: it turns red above the full inventory slots and yellow-black above the maximum capacity, which is half the inventory slots more than the capacity, rounded down.
- The variant weight and bulk meters colour the D&D 5th Edition 6 `::before` fill of the `.meter` element, so the green, orange, red and yellow-black tiers show on the character, NPC and vehicle sheets.
- The per-actor encumbrance flags are prepared for every world actor when the module is ready and when an actor is created, so the encumbrance Active Effects no longer wait for the first sheet render.
- Enabling the per-actor bulk weight switch computes the bulk values immediately instead of waiting for the next item update.

## [0.16.1] - 2026-12-19

### Added

- Added the module settings window, the settings reset menu and the issue tracker link in the Foundry settings.
- Added a public API that reports readiness, exposes the socket service and opens the settings window.
- Added a native Foundry 14 query service for the module socket, with a socketlib compatibility adapter for macros that still call `socketlib.modules.get("variant-encumbrance-dnd5e")`.
- Added the module build, packaging and release tooling, the automated checks and the documentation guides under `wiki/`.

### Changed

- The module now targets Foundry 14 and D&D 5th Edition 6.
- Translation files use the module ID as their only root key.
- The stylesheet is compiled from `src/styles/module.scss` into `styles/module.css`.
- The encumbrance hooks are registered during the ready phase instead of module load, so the module can be imported outside Foundry.

### Removed

- Removed the socketlib dependency; the module uses Foundry's native query service.

### Fixed

- Replaced `eval` with `Roll.safeEval` in the roll-data helpers.
- Guarded the round time lookup so the effect constants load when Foundry's `CONFIG` is unavailable.
