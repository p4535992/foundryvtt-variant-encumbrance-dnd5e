# Changelog

Notable changes to this module are recorded here, following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Notes for releases before 0.16.1 were written in the legacy changelog format and remain available in the [GitHub releases](https://github.com/p4535992/foundryvtt-variant-encumbrance-dnd5e/releases).

## [Unreleased]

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
- Containers marked weightless with the D&D 5th Edition 6 `weightlessContents` property no longer add the weight of their contents to the actor, alongside the legacy `capacity.weightless` flag.
- Item weight lookup resolves the D&D 5th Edition 6 unit map (`baseUnits.default.imperial`/`metric`) before calling `totalWeightIn`.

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
