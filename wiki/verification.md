# Verification

## Version 14.1.0

Version 14.1.0 adds the ModuleApi readiness and settings contract, explicit identity constants, native Foundry 14 queries, and the opt-in SocketlibProxy. Development dependencies are pinned in package.json and resolved in the committed package-lock.json; use npm ci for reproducible installations.

The validation gates for this release include:

- ESLint for JavaScript and a source-contract check for JSON, the three identity files, literal constants, version equality, and the manifest ID at the root of every translation file.
- Prettier formatting checks using the repository's configuration.
- Behavioral tests with the built-in Node test runner for API readiness, native query registration, caller authorization, per-user results, guarded socket alias serialization, and manual identity changes.
- Compatibility-proxy tests for instance-method signatures, handler registration and ownership, variadic arguments, return values, recipient selection, and background broadcast errors.
- Release tests for tag creation, stable and prerelease policies, interrupted uploads, draft recovery, and publication guards.
- A production Vite build and distribution validation, including byte-for-byte translation copies, injected Sass identity, and reusable settings resources.
- An isolated release build, exact-tag manifest validation, ZIP layout and checksum checks, and byte-for-byte comparison of both manifest copies.

Publication uses the explicit version entered in the Create Release workflow and requires its exact dated changelog entry. Source manifest, package, and literal MODULE_VERSION remain synchronized for development builds; release packaging stamps the selected version only into generated artifacts. Tags use strict, unprefixed SemVer. The stable channel rejects prerelease suffixes; the prerelease channel requires one.

Run `npm run check` before preparing a release. It builds the module, compiles declared source packs in a temporary directory, and verifies the combined distribution. The check leaves development compendiums in place. The GitHub Check workflow uses the same command. The Create Release workflow repeats these checks for both channels and verifies the uploaded module.json and module.zip before publishing the release.

The `SocketlibProxy` tests exercise cached access and shared readiness, registration ownership, handler names and function-reference lookup, strict caller authorization, frozen sender context, variadic JSON arguments, and preservation of `undefined` results. They also cover current-GM selection, recipient filtering without input mutation, broadcasts that do not await handlers, background error reporting, and lifecycle cleanup.

These controlled tests validate the adapter contract without emulating all socketlib behavior or establishing real Foundry delivery. The native payload/options API and per-user result map remain separate from compatibility broadcasts. Use the [migration guide](socketlib-migration.md) when choosing the interface and interpreting its promises.

## Version 14.0.2

Version 14.0.2 removes the integrations with the modules that are not available for Foundry 14: the
Item Collection/Item Container weight and bulk calculation with its `useEquippedUnequippedItemCollectionFeature`
setting, the Backpack Manager container weight and bulk calculation, the DF Quality of Life Vehicle
Cargo Capacity Unit handling, and the Inventory Plus integration with its category weight and bulk
handling, its `flags.inventory-plus` update filter, the `invPlusActive` calculation parameter and the
`calculateWeightOnActorWithItemsNoInventoryPlus` and `calculateBulkOnActorWithItemsNoInventoryPlus` API
methods. The `df-qol` conflict declaration stays in the module manifest, and the container weightless
handling keeps reading the D&D 5th Edition 6 `weightlessContents` property.

On 2026-12-22, on this tree, `npm run lint`, `npm run format:check`, `npm run types:check`,
`npm run docs:check`, the 172 unit tests, the production build and the distribution check passed with
Node.js 26.13.1 and npm 11.6.2; the isolated release packaging with
`npm run release:prepare -- --tag 14.0.2` and `npm run verify:package -- --tag 14.0.2` produced the
12-file package. The removed integrations were not exercised in a Foundry world, because those modules
are not available for Foundry 14.

## Version 14.0.1

Version 14.0.1 adds the configurable threshold rules of the Standard, Bulk and Custom systems, the
configurable Active Effect changes of the three encumbrance effects of each system, the Italian
translation, and the legend of the formula variables in the threshold rules dialogs and in the
settings menu hints. The release was prepared with Node.js 26.13.1 and npm 11.6.2; the Create
Release workflow uses the Node.js version recorded in .nvmrc.

On 2026-12-22, the production build was exercised in a licensed Foundry 14.371 world running D&D5e
6.1.2 with the module installed as the module under test. The Standard threshold rules dialog showed
the base system name, the legend of the twelve formula variables and the threshold table, and the
settings menu entry of each of the three systems repeated the same legend in its hint; switching
the core language to Italian translated the module settings, the dialog and the hints. On the same
tree, `npm run lint`, `npm run types:check`, `npm run docs:check`, the 172 unit tests, the
production build, the distribution check, and the isolated release packaging with
`npm run verify:package` passed. The effect definitions of the three systems are covered by the unit
tests of the definition module (shipped defaults, normalization, validation and the per-system copy
handed to the effect builders); the three effects dialogs were not exercised in a browser session.

## Version 14.0.0: historical baseline

The initial release was published on 2026-11-19 under the legacy tag `v14.0.0`, from commit `f1b35fb1f6bf8e0fc3de3ef062766b5f71565558`. Its tag and published assets remain the historical record. The first release was prepared with Node.js 24.22.3 and npm 11.9.0.

The current API, identity, native-query, and compatibility-proxy checks above describe the 14.1.0 release scope; they do not retroactively verify those features in the original 14.0.0 artifact. Current publication uses unprefixed tags, beginning with `14.1.0`, and preserves the original prefixed tag.

## Build tools on Foundry 14.371

On 2026-12-02, the build tools were checked with the official Foundry 14.371 Node distribution and Node 24.22.3. On a clean checkout with a declared Scene pack, `npm run check` passed before any development pack existed. The Foundry CLI compiled and extracted a Scene with an embedded Level, preserving both document IDs. The `BaseModule` schema from 14.371 validated the release manifest. The LevelDB driver bundled with that build opened the database from the release ZIP and read both records.

The launcher selected the configured Node entry point and user data directory. Foundry reported generation 14, build 371 and requested a license signature. The test environment blocked the local listening socket, so the session ended before a world or browser client could connect.

## Foundry runtime validation

On 2026-12-02, the production build loaded in a licensed Foundry 14.371 world running D&D5e 6.1.2 with separate GM and player browser sessions. Both clients reached API readiness. The loaded manifest reported `minimum`, `verified` and `maximum` as `"14"`.

The player opened and closed the settings window, received the correct module status from the GM through the native socket and the positional adapter, and received successful results from both connected users in a native broadcast. The service rejected a GM-only action from the player and a query to an unknown user ID. The runtime socket alias matched the API service and both manifest serializers preserved the true socket flag. No uncaught browser errors were observed during these checks.

Repeat the [runtime smoke tests](runtime.md) and [adapter checks](socketlib-migration.md#runtime-validation) after changing the template in a derived module. The runtime result above covers the named scenarios on build 14.371.

## Foundry 14 encumbrance validation

On 2026-12-20, the production build was exercised in a licensed Foundry 14.371 world running D&D5e 6.1.2 with the `variant-encumbrance-dnd5e` build installed as the module under test. The laboratory scenario created a character with Strength 10 and speed 30, opened the character sheet and added loot items of 30, 30, 50 and 50 lb.

The observed results were: encumbrance value 30/60/110/160 lb with a maximum of 150 lb, module tier 0/1/2/3, walk speed 30/20/10/0, and the `Encumbered`, `Heavily Encumbered` and `Overburdened` Active Effects applied as the tier changed. The native `thresholds` and `stops` values stayed available on `system.attributes.encumbrance`, the sheet meter reported `--bar-percentage`, `--breakpoint-low` at 33.33333% and `--breakpoint-high` at 66.66667%, and the ApplicationV2 header control of the module was present. The item sheet showed the suggested weight tooltip on `system.weight.value`, deleting an item restored the previous tier and effect, and raising the quantity of a 50 lb item to two raised the tier to overburdened. No module console errors or deprecation warnings were recorded.

The laboratory scenario is not part of this repository. Repeat it with the module installed in a Foundry 14 world with D&D5e 6.1.2 after changing the sheet hooks, the encumbrance calculation or the Active Effect data.

## Maintaining the verification record

Keep release-specific test results separate from compatibility claims. Adding a dependency, integration, compendium, or permission-sensitive feature may require additional focused checks. Record the exact Foundry build and client roles used when completing runtime validation.
