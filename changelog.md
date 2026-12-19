# Changelog

Notable changes to this module are recorded here, following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Notes for releases before 0.16.1 were written in the legacy changelog format and remain available in the [GitHub releases](https://github.com/p4535992/foundryvtt-variant-encumbrance-dnd5e/releases).

## [Unreleased]

### Fixed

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
