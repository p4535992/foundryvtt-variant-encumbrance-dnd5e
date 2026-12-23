# Verification

## Automated checks

The [development guide](developing.md) covers the pinned tools, module API and build commands. The following checks apply across releases.

- ESLint for JavaScript and a source-contract check for JSON, the three identity files, literal constants, version equality, and the manifest ID at the root of every translation file.
- Prettier formatting checks using the repository's configuration.
- Behavioral tests with the built-in Node test runner for API readiness, native query registration, caller authorization, per-user results, guarded socket alias serialization, and manual identity changes.
- Compatibility-proxy tests for instance-method signatures, handler registration and ownership, variadic arguments, return values, recipient selection, and background broadcast errors.
- Release tests for tag creation, stable and prerelease policies, interrupted uploads, draft recovery, and publication guards.
- A production Vite build and distribution validation, including byte-for-byte translation copies, injected Sass identity, and reusable settings resources.
- An isolated release build, exact-tag manifest validation, ZIP layout and checksum checks, and byte-for-byte comparison of both manifest copies.

Publication uses the explicit version entered in the Create Release workflow and requires its exact dated changelog entry. Source manifest, package, and literal MODULE_VERSION remain synchronized for development builds. Release packaging stamps the selected version only into generated artifacts. Tags use strict, unprefixed SemVer. Use a plain version for the stable channel and a version with a prerelease suffix for the prerelease channel.

Run `npm run check` before preparing a release. It builds the module, compiles declared source packs in a temporary directory, and verifies the combined distribution. The check leaves development compendiums in place. The GitHub Check workflow uses the same command. The Create Release workflow repeats these checks for both channels and verifies the uploaded module.json and module.zip before publishing the release.

The `SocketlibProxy` tests exercise cached access and shared readiness, registration ownership, handler names and function-reference lookup, strict caller authorization, frozen sender context, variadic JSON arguments, and preservation of `undefined` results. They also cover current-GM selection, recipient filtering without input mutation, broadcasts that do not await handlers, background error reporting, and lifecycle cleanup.

These controlled tests validate the adapter contract without emulating all socketlib behavior or establishing real Foundry delivery. The native payload/options API and per-user result map remain separate from compatibility broadcasts. Use the [migration guide](socketlib-migration.md) when choosing the interface and interpreting its promises.

## Version 14.0.3

### Release package

On 2026-12-23, `npm run check` passed with Node.js 24.24.0 and npm 11.21.3, including all 174 tests. The release build and package verification passed for tag `14.0.3`. Both copies of `module.json` matched byte for byte. All 12 files installed in an isolated Foundry 14.371 world with D&D 5e 6.1.2 matched the ZIP.

Four browser scenarios passed with a GM and a player connected. Neither client reported an uncaught error.

- The GM changed the inventory while the player viewed the same character with Observer permission. With only Custom enabled and the first threshold set to `@str * 9`, both clients showed 30, 10, 0, 30 and 30 ft at 50, 110, 170, 80 and 50 lb respectively. The GM also verified removal of the last item, Custom with a Bulk base and the transition between penalties with all three systems enabled.
- Standard applied and removed the expected effects at each tier.
- The proficiency multiplier reduced the initial load from 98 lb to 65.5 lb. Adding a 1 lb item, unequipping gear and equipping it again produced loads of 66.5, 69.5 and 66.5 lb. Speed stayed at 30 ft.
- DAE 14.6.14 adjusted the encumbrance thresholds as expected in all 11 cases.

A separate GM session compared the default sheets with Tidy 5e Sheets 15.2.0 using the same installed ZIP. Both sheet types produced identical results for each actor. With only Custom enabled, a character using `@str * 9` walked 30 ft at 80 lb and an NPC using the default rules walked 20 ft. Both slowed to 10 ft at 110 lb and stopped at 170 lb. With Standard enabled, the vehicle reached tiers 0, 1, 2 and 3 at 82, 112, 202 and 322 lb, then returned to tier 0 at 82 lb.

### Custom inventory updates

The following checks cover the build used for the illustrations. On 2026-12-23, before the 14.0.3 version bump, a GM tested the Custom fix in the isolated 14.0.2 world described below. Chromium loaded the locally built JavaScript with D&D 5e 6.1.2 and Tidy 5e Sheets 15.2.0. The actor sheet stayed open during each inventory change.

| Configuration               | Result                                                                                                                                                                                                                                          |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Custom alone, Standard base | With the first threshold set to `@str * 9`, Mira walked 30 ft at 80 lb, 10 ft at 110 lb and 0 ft at 170 lb on both sheets. Returning to 80 lb removed the effect and restored 30 ft. With the default thresholds, 80 lb reduced speed to 20 ft. |
| Custom alone, Bulk base     | Using the Bulk rows, speed fell to 15 ft at 22 slots and 0 ft at 32 slots. At 17 slots it returned to 30 ft.                                                                                                                                    |
| NPC with Custom alone       | With `npc` included in the world setting, the default and Tidy sheets both applied 20, 10 and 0 ft at 80, 110 and 170 lb under the default rules. Dropping to 50 lb restored 30 ft.                                                             |
| First and last item         | Adding a single stack weighing 110 lb applied Heavily Encumbered. Removing it cleared the effect and restored 30 ft on an empty inventory.                                                                                                      |
| All three systems           | Reducing the load from 170 lb to 80 lb immediately replaced Overburdened with one Standard Encumbered effect. Speed returned to 20 ft, then 30 ft at 50 lb.                                                                                     |

The [Custom clip](images/demos/custom-character.webm), [GIF](images/demos/custom-character.gif) and [still](images/screenshots/custom-character.png) show this build. The recording started at 12:09 UTC and the still was taken at 12:10 UTC using the 1600 × 1080 viewport. The 14.0.2 result is recorded separately below.

## Version 14.0.2

### Sheet and rules checks on 2026-12-23

The Standard [gallery](../README.md#dd-5e-and-tidy-5e-sheets) and the original [guide](guide.md) examples used the local release ZIP in an isolated Foundry 14.371 world, with D&D 5e 6.1.2, Tidy 5e Sheets 15.2.0 and libWrapper 1.13.5.1. A GM used Chromium in no-canvas mode. The test used the English UI and example actors. These captures cover the sheet controls and calculations. They do not establish player permissions or third-party roll automation.

| Check                                   | Observed result                                                                                                                                                                                                                                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Standard, both character and NPC sheets | At 50, 80, 110, 140 and 170 lb, walking speed was 30, 20, 10, 10 and 0 ft. The actor had no encumbrance effect initially, then Encumbered, Heavily Encumbered and Overburdened.                                                                                                                   |
| Both vehicle sheets                     | The Large wagon showed 300 lb maximum from 150 lb cargo capacity. Loads of 82, 112, 202 and 322 lb reached tiers 0 through 3. Travel pace was outside the test.                                                                                                                                   |
| Standard, Bulk and Custom together      | The default sheets showed three meters. Tidy showed one meter on each actor type. The Tidy character menu exposed all three controls.                                                                                                                                                             |
| Bulk alone                              | With 12, 17, 22, 27 and 32 Bulk, walking speed was 30, 30, 15, 15 and 0 ft.                                                                                                                                                                                                                       |
| Custom alone                            | With the first formula set to `@str * 9`, the meter updated after quantity changes. On a new character after reload, the API returned tier 2 at 110 lb and tier 3 at 170 lb. Both Custom switches were on, but no effect appeared, the stored Custom result was absent and speed stayed at 30 ft. |
| Rules and settings                      | The editors displayed all twelve variables. Saving the first Custom override retained the other two inherited formulas. The world registered 68 module settings including the client debug preference.                                                                                            |

The browser source was `http://127.0.0.1:31186/game`. [PNG captures](images/screenshots/) use a 1.5 device scale factor. The [video clips](images/demos/) use a scale factor of 1 and show only the sheet. Each GIF was encoded from its matching WebM. The capture times below are UTC on the date above. File names omit their extensions.

| Viewport    | Time        | Captures                                                                                                              |
| ----------- | ----------- | --------------------------------------------------------------------------------------------------------------------- |
| 1600 × 1080 | 11:28–11:30 | Standard videos for `dnd5e-` and `tidy5e-` character, NPC and vehicle                                                 |
| 1600 × 1080 | 11:31       | The six Standard stills, `systems-character`, `three-systems`, `inventory-values`, `header-controls` and `item-sheet` |
| 1600 × 1080 | 11:34       | `systems-character` video                                                                                             |
| 2000 × 1500 | 11:36       | `rules-standard`, `rules-bulk`, `rules-custom` and `effects-standard`                                                 |
| 1600 × 1080 | 11:36       | `actor-types`, `systems-npc`, `systems-vehicle`, `tidy5e-controls` and `bulk-character` stills                        |
| 1600 × 1080 | 11:37       | `bulk-character` video                                                                                                |

### Release checks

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
