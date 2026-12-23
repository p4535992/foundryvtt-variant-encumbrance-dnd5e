# Developing Variant Encumbrance

For macros, start with the [public API](api/api.md), [actor and item flags](#variant-encumbrance-flags) and [item weight hook](#item-weight-hook). For changes to the module, work in a checkout outside Foundry’s data directory and use a separate D&D 5e test world.

## Local setup

Use Node.js 24.24.0 from [`.nvmrc`](../.nvmrc) and npm 11.21.3 from [`package.json`](../package.json). The supported Node range is `>=24.14.1 <25`. Install the locked dependencies from the repository root.

```sh
node --version
npm --version
npm ci
```

In a local clone, `npm ci` enables the pre-commit hook that formats staged files with Prettier. Copy `foundryconfig.example.json` to `foundryconfig.json` and set your local paths.

Set `dataPath` to the **Data directory**, such as `/home/example/FoundryVTT/Data`. The link command uses `Data/modules`. The launcher passes the parent to Foundry's `--dataPath` argument.

```json
{
    "dataPath": "/home/example/FoundryVTT/Data",
    "foundryUrl": "http://127.0.0.1:30000",
    "vitePort": 30001,
    "defaultVersion": "14",
    "versions": {
        "14": {
            "entry": "/home/example/foundryvtt-14/main.mjs",
            "args": []
        }
    }
}
```

`entry` must identify the actual Node entry point in your installation. The launcher uses the current Node executable by default. Add `executable` to select a different Node installation, or specify a desktop executable and omit `entry` to launch the desktop application. A version profile can provide its own `dataPath` to keep test worlds separate. The launcher passes arguments directly to the child process without a shell.

`foundryUrl` is the URL of the running Foundry server. It is used by the Vite proxy. `vitePort` is the local proxy port. To change Foundry’s listening port, configure Foundry itself or pass the port in the version profile.

```sh
npm run dev
npm run link
npm run foundry -- --version 14
```

The first command builds the module. The second links `dist/<module-id>` into `Data/modules/<module-id>`. The third starts your configured Foundry installation. Enable the module in a development world.

On Windows, the link command creates a directory junction. Running it again with the same target is harmless. It refuses to replace a real directory or silently repoint an existing link.

## Development commands

Use the [build modes](#build-modes) guide for watch and hot reload behavior. The [types and API documentation](#types-and-api-documentation) section covers `npm run types`, `npm run types:check` and `npm run docs`.

| Command                                                                                              | Purpose                                                                     |
| ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `npm run dev`                                                                                        | Create one development build with source maps.                              |
| `npm run watch`                                                                                      | Rebuild while source and copied resources change.                           |
| `npm run hot`                                                                                        | Start Vite's local proxy to the running Foundry server.                     |
| `npm run stage`                                                                                      | Create a staging build.                                                     |
| `npm run build`                                                                                      | Create the production distribution.                                         |
| `npm run clean`                                                                                      | Clean managed build output while protecting live compendium data.           |
| `npm run link`                                                                                       | Link the built module into the configured Foundry Data directory.           |
| `npm run foundry -- --version 14`                                                                    | Launch a configured Foundry installation.                                   |
| `npm run pack`                                                                                       | Build declared compendiums from source data.                                |
| `npm run unpack`                                                                                     | Extract declared compendiums back into editable source data.                |
| `npm run lint`                                                                                       | Check JavaScript and JSON/source conventions.                               |
| `npm run format:check`                                                                               | Check formatting without changing files.                                    |
| `npm run format`                                                                                     | Format project text files.                                                  |
| `npm test`                                                                                           | Run behavioral tests with Node's built-in test runner.                      |
| `npm run verify:package`                                                                             | Validate a built module and its manifest paths.                             |
| `npm run check`                                                                                      | Run lint, format, types, strict docs, tests, build and distribution checks. |
| `npm run release:prepare -- --tag 14.0.2 --repository p4535992/foundryvtt-variant-encumbrance-dnd5e` | Prepare release assets for the given version.                               |
| `npm run upstream:check`                                                                             | Manually compare approved upstream files against the recorded baseline.     |

## Build modes

| Command         | Behavior                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------- |
| `npm run dev`   | One development build, source maps, readable JavaScript, and a development lock file        |
| `npm run watch` | Development build followed by JavaScript/style rebuilds and static-resource synchronization |
| `npm run hot`   | Local Vite proxy, CSS hot updates, and full-page reloads for runtime/static changes         |
| `npm run stage` | Compact local build with the development lock retained                                      |
| `npm run build` | Compact production build without the development lock                                       |
| `npm run clean` | Remove generated files for this module while preserving live compendium packs               |

`BUILD_MODE` is an explicit compile-time constant. Vite’s `--mode development` and `NODE_ENV` are separate settings, so `import.meta.env.DEV` alone cannot identify the configured build mode.

### Watch mode

```sh
npm run watch
```

Vite rebuilds JavaScript and styles. A resource watcher also synchronizes new, changed, and deleted files in `src/lang`, `src/templates`, and `src/assets`, together with `src/module.json`. Reload Foundry after changes.

If you change the module id, stop the watcher, rebuild, and create the new link before restarting. A running watcher refuses to write a new identity into the old module directory.

### Hot mode

Build and link the module once, start Foundry, then start the proxy.

```sh
npm run hot
```

Open the Vite URL, normally `http://127.0.0.1:30001`, instead of the direct Foundry URL. Requests outside this module are proxied to Foundry, including its socket connection.

Styles update in place. Runtime JavaScript, manifest, translation, template, and asset changes reload the page. A full reload recreates the hooks and application state. The dev proxy serves a virtual module entry and stylesheet response, so it does not create dummy files in the repository root.

### Output ownership and custom destinations

Builds use `dist/<module-id>`. An ownership marker beside that directory identifies it as generated by this checkout. Cleanup refuses an existing nonempty directory without a matching marker, and it refuses an output directory that is itself a symbolic link.

Use `--out-root` for a separate output directory.

```sh
npm run build -- --out-root .local-build
```

This produces `.local-build/<module-id>`. Existing sibling directories are not cleaned. Every normal build preserves `packs/` inside its managed module directory, including changes made in Foundry. Release preparation uses a separate staging directory so those editable packs are not accidentally packaged.

## Where to make changes

The manifest loads `module.js` as an ES module. Vite compiles the JavaScript and Sass and the build copies translations, templates and assets. Edit the sources below. Files in `dist/variant-encumbrance-dnd5e/` are generated.

| Area                       | Source                                                                                                                                                                                                                      |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity and compatibility | [Manifest](../src/module.json), [package](../package.json) and [constants](../src/scripts/constants.js). Keep the ID and version synchronized and use the ID as the only root key in each translation.                      |
| Lifecycle and actor sheets | [Entry point](../src/module.js), [hooks](../src/scripts/hooks/), [sheet integration](../src/scripts/main.js) and [styles](../src/styles/module.scss)                                                                        |
| Standard, Bulk and Custom  | [Weight](../src/scripts/variant-encumbrance-impl.js), [slots](../src/scripts/variant-encumbrance-bulk-impl.js), [custom rules](../src/scripts/variant-encumbrance-custom-impl.js) and [shared helpers](../src/scripts/lib/) |
| Rules and effects          | [Threshold evaluation](../src/scripts/lib/encumbrance-rules.js), [effect definitions](../src/scripts/lib/encumbrance-effect-definitions.js) and [effect ownership](../src/scripts/encumbrance-effects.js)                   |
| Settings and UI            | [Registration](../src/scripts/settings-encumbrance.js), [applications](../src/scripts/applications/), [templates](../src/templates/) and [translations](../src/lang/)                                                       |
| Integrations               | [API](../src/scripts/api.js), [calculations](../src/scripts/api-encumbrance.js), [wrapper](../src/scripts/wrappers.js) and [native queries](../src/scripts/socket/)                                                         |

Keep runtime imports relative with a `.js` extension. Write typed JSDoc for public APIs. Register settings during `init`, set up the actor preparation wrapper during `setup` and attach the sheet and inventory listeners during `ready`. The wrapper calls the original `prepareData` first and updates the existing D&D 5e encumbrance object in place. The optional libWrapper dependency has a bundled fallback for this wrapper.

After an item is created, changed or deleted on an open actor sheet, [the item hooks](../src/scripts/main.js) pass the change to [the inventory helpers](../src/scripts/lib/variant-encumbrance-dnd5e-helpers.js). Each enabled system measures the updated inventory. The helpers save the tiers for systems with effects enabled on that actor before resolving which system applies the effect. An empty inventory still needs this pass to remove a previous penalty.

The D&D 5e sheet integration uses `renderBaseActorSheet` for the extra meters and item rows. The generic `renderActorSheetV2` and `getHeaderControlsActorSheetV2` hooks handle actor flags and GM controls. Tidy reads the prepared encumbrance data and renders its own meter.

## Variant Encumbrance flags

Read module flags with `getFlag("variant-encumbrance-dnd5e", key)`. These values can be absent or stale, especially after an inventory edit with the sheet closed. Use the [calculation methods](api/api.md#encumbrance-bulk-and-custom-methods) if you need a fresh result.

| System   | Actor data    | Calculation switch | Effect switch     |
| -------- | ------------- | ------------------ | ----------------- |
| Standard | `data`        | `enabledwe`        | `enabledae`       |
| Bulk     | `bulk`        | `enabledwebulk`    | `enabledaebulk`   |
| Custom   | `custom_base` | `enabledwecustom`  | `enabledaecustom` |

The per-actor switches belong to the GM controls. The `enabledae` names refer to effect management and do not indicate whether the DAE module is installed. The effect’s `system` flag identifies its owner. The highest severity wins, with `dominantEncumbranceSystem` breaking ties. If needed, the fallback order is Standard, Bulk, Custom.

| Result fields                                 | Meaning                                                                                                                                         |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `totalWeight`, `totalWeightToDisplay`, `unit` | Computed total, displayed total and label for the chosen system.                                                                                |
| `thresholds`, `encumbranceTier`               | Ordered boundaries and the number strictly exceeded. Zero means unencumbered. Bulk and Standard can assign different effects to the same index. |
| `lightMax`, `mediumMax`, `heavyMax`           | Meter breakpoints and maximum. Bulk sets `lightMax` to zero. Use `thresholds` for additional rows.                                              |
| `speedDecrease`, `encumbrance`                | Penalty data and the summary with `value`, `max`, `pct` and `encumbered`. Read the actor’s prepared movement for its resulting speed.           |
| `mapItemEncumbrance`                          | Calculated contributions indexed by item ID.                                                                                                    |
| `inventorySlot`, `minimumBulk`                | Slot capacity and its lower bound for Bulk.                                                                                                     |
| `base`                                        | The system Custom uses to measure the inventory.                                                                                                |

Actor movement flags include `burrow`, `climb`, `fly`, `swim` and `walk`. Item flags include `veweight`, `bulk` and `customWeight`. Custom takes its measured total from the selected base. Its item field alone does not replace that calculation.

## Item weight hook

`variant-encumbrance-dnd5e.customizeItemWeight` runs synchronously. Set the numeric property that matches the requested weight type. This example doubles the weight of an item named Supply Crate and assigns it five Bulk slots.

```js
Hooks.on("variant-encumbrance-dnd5e.customizeItemWeight", (actor, item, weight, type, options) => {
    if (item.name !== "Supply Crate") return;
    if (type === "veweight") options.veweight = weight * 2;
    if (type === "bulk") options.bulk = 5;
});
```

## Dynamic Active Effects

With DAE active and **Enable DAE integration** checked, the default Standard calculation reads changes on these paths. A customized threshold formula takes precedence when it evaluates successfully.

| Active Effect key                                            | Target                    | Legacy alias                            |
| ------------------------------------------------------------ | ------------------------- | --------------------------------------- |
| `system.attributes.encumbrance.max`                          | Maximum carrying capacity |                                         |
| `system.attributes.encumbrance.thresholds.encumbered`        | First threshold           | `system.attributes.encumbrance`         |
| `system.attributes.encumbrance.thresholds.heavilyEncumbered` | Second threshold          | `system.attributes.encumbrance.heavily` |
| `system.attributes.capacity.cargo`                           | Vehicle capacity          |                                         |

The module reads the native key before its alias. Its threshold reader adds for `add`, subtracts for `downgrade`, multiplies for `multiply` and replaces for `override`, `upgrade` or `custom`. A positive maximum rescales the two lower levels before individual adjustments. With the default ratios, a maximum of 300 lb gives 100 and 200 lb.

## Lifecycle and public API

The API is attached at `init`. Await `api.whenReady` before using remote calls. The [runtime guide](runtime.md) covers lifecycle, policies, serialization and multiplayer tests. The [socketlib migration guide](socketlib-migration.md) describes the optional `api.socket.compat` adapter. Register new actions with an authorization policy in [handlers.js](../src/scripts/socket/handlers.js).

```js
const api = game.modules.get("variant-encumbrance-dnd5e").api;
await api.whenReady;
const actor = game.actors.getName("Mira Ashford");
if (actor) console.log(api.calculateWeightOnActor(actor));
```

## Types and API documentation

| Command               | Output                                                                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `npm run types`       | Generate TypeScript declarations in `.generated/types/`.                                                                      |
| `npm run types:check` | Generate declarations and compile a strict consumer against them, including calls that should be rejected.                    |
| `npm run docs`        | Generate the searchable TypeDoc reference at `.generated/reference/index.html`. Use `npm run docs:check` to fail on warnings. |

Document JavaScript APIs with typed JSDoc. Use `@import` for type-only dependencies. Declaration generation uses `allowJs`, `declaration` and `emitDeclarationOnly`. TypeScript validates the emitted declarations and the example consumer in a separate strict pass. Vite produces the installable JavaScript. Generated types and HTML stay outside the distribution. After changing a public method, update its documentation and the example in `tests/types/`.

## Verification

Run the focused tests while changing a rule, then run the same checks as CI.

```sh
node --test tests/encumbrance-rules.test.js tests/encumbrance-effects.test.js tests/encumbrance-sync.test.js tests/encumbrance-effect-definitions.test.js
npm run check
```

In a test world, verify effects and meters with the actor sheet open. Check both GM and player permissions before release. See the [verification record](verification.md) for tested versions and the [configuration guide](configuration.md) for launcher and tooling details.

## Documentation media

The [README](../README.md) is for GMs and players. Keep setup for contributors, implementation notes, commands and release instructions here. Put play examples in the [illustrated guide](guide.md) and check setting labels against the English client. Use [README.html](../README.html) as the Foundry VTT package description. Keep the Markdown badges as unlinked images. Pair sheet images and videos at 50% width each in plain HTML without headings, scripts or custom CSS. Use absolute HTTPS URLs for embedded media. The only clickable links are the README, the [API reference](api/api.md) and the issue tracker.

The screenshots in [images/screenshots](images/screenshots/) and clips in [images/demos](images/demos/) use the same test inventory. To reproduce them, start with a Medium actor with Strength 10, a 30 ft walking speed and no coins. Add a 5 lb satchel, 5 lb bedroll, 10 lb rope and a 30 lb crate. Assign 2, 2, 3 and 5 Bulk respectively. Change the crate quantity from one to five. For the Large wagon use 150 lb of cargo capacity, 52 lb of other cargo and quantities 1, 2, 5 and 9.

Capture only the sheet or dialog in a test world. Keep the cropped WebM and derive its looping GIF from that file. For example, from the repository root with FFmpeg on the path, create a preview under a new filename.

```sh
ffmpeg -n -i wiki/images/demos/dnd5e-character.webm -filter_complex "fps=8,hqdn3d=1.5:1:3:3,split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" -loop 0 preview.gif
```

## Distribution and release assets

Keep [CHANGELOG.md](../CHANGELOG.md) entries under `Unreleased` until a release has a date and version. The release workflow takes an explicit unprefixed version and requires the matching dated entry. For example, these commands prepare and check the existing 14.0.2 release locally.

```sh
npm run release:prepare -- --tag 14.0.2 --repository p4535992/foundryvtt-variant-encumbrance-dnd5e
npm run verify:package -- --artifacts artifacts --tag 14.0.2 --repository p4535992/foundryvtt-variant-encumbrance-dnd5e
```

The two installable artifacts are `artifacts/module.json` and `artifacts/module.zip`. The ZIP contains the module directory with its manifest, bundled code, styles, translations, templates and assets. The two manifests must match byte for byte. Documentation and media stay in the repository.

See [build tools](../build/README.md) for pack handling, [releasing](releasing.md) for publication and recovery, and [upstream](upstream.md) for reviewing template changes.
