# Variant Encumbrance

![Latest Release Download Count](https://img.shields.io/github/downloads/p4535992/foundryvtt-variant-encumbrance-dnd5e/latest/module.zip?color=2b82fc&label=DOWNLOADS&style=for-the-badge)
[![Forge Installs](https://img.shields.io/badge/dynamic/json?label=Forge%20Installs&query=package.installs&suffix=%25&url=https%3A%2F%2Fforge-vtt.com%2Fapi%2Fbazaar%2Fpackage%2Fvariant-encumbrance-dnd5e&colorB=006400&style=for-the-badge)](https://forge-vtt.com/bazaar#package=variant-encumbrance-dnd5e)
![Foundry Core Compatible Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fp4535992%2Ffoundryvtt-variant-encumbrance-dnd5e%2Fmain%2Fsrc%2Fmodule.json&label=Foundry%20Version&query=$.compatibility.verified&colorB=orange&style=for-the-badge)
![Foundry VTT compatibility](https://img.shields.io/badge/Foundry%20VTT-14.371-green?style=for-the-badge)
![D&D 5th Edition compatibility](https://img.shields.io/badge/dnd5e-6.1.2-green?style=for-the-badge)
![Latest Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fp4535992%2Ffoundryvtt-variant-encumbrance-dnd5e%2Fmain%2Fsrc%2Fmodule.json&label=Latest%20Release&prefix=v&query=$.version&colorB=red&style=for-the-badge)
[![Foundry Hub Endorsements](https://img.shields.io/endpoint?logoColor=white&url=https%3A%2F%2Fwww.foundryvtt-hub.com%2Fwp-json%2Fhubapi%2Fv1%2Fpackage%2Fvariant-encumbrance-dnd5e%2Fshield%2Fendorsements&style=for-the-badge)](https://www.foundryvtt-hub.com/package/variant-encumbrance-dnd5e/)
![GitHub all releases](https://img.shields.io/github/downloads/p4535992/foundryvtt-variant-encumbrance-dnd5e/total?style=for-the-badge)

[![JavaScript](https://img.shields.io/badge/source-JavaScript-f7df1e)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Vite](https://img.shields.io/badge/build-Vite-646cff)](https://vite.dev/guide/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

### If you want to buy me a coffee [![alt-text](https://img.shields.io/badge/-Patreon-%23ff424d?style=for-the-badge)](https://www.patreon.com/p4535992)

## Summary

A module for Foundry Virtual Tabletop 14 and the D&D 5th Edition system 6 that applies the [Variant Encumbrance optional rule](https://5thsrd.org/rules/abilities/strength/) and the [Active Inventory (bulk) system](https://www.giffyglyph.com/darkerdungeons/grimoire/4.0.0/en/active_inventory.html) to characters, NPCs and vehicles.

- If you carry weight in excess of 5 times your Strength score, you are encumbered, which means your speed drops by 10 feet.
- If you carry weight in excess of 10 times your Strength score, up to your maximum carrying capacity, you are heavily encumbered, which means your speed drops by 20 feet and you have disadvantage on ability checks, attack rolls and saving throws that use Strength, Dexterity or Constitution.
- The module draws the four weight thresholds on the character sheet, applies the speed penalties through Active Effects and, when the bulk system is enabled, replaces weight with inventory slots and bulk.
- The Standard, Bulk and Custom systems are independent toggles: each one has its own threshold formulas, edited from its own dialog, and only the dominant system owns the single encumbrance Active Effect. Disabling all three leaves the native dnd5e encumbrance untouched.

![The Standard, Bulk and Custom meters stacked in the encumbrance card of the D&D 5th Edition character sheet, marked S, B and C](wiki/images/screenshots/three-systems.png)

## Features

### Redesigned weight bar

The default character weight bar is repainted with labels for all four weight thresholds. The thresholds are configurable in the module settings and the bar is redrawn with the new proportions.

### Effect-based speed reduction with Active Effects

The encumbrance tier is used to apply a modified speed value: the character speed is reduced by 10 when encumbered, by 20 when heavily encumbered and to 0 when overburdened. The penalties are applied as Active Effects, so other modules can read and modify them.

**NOTE:** The Active Effect changes of the three encumbrance effects are configurable per system from the module settings, see [Encumbrance effect dialogs](#encumbrance-effect-dialogs). A change of type `custom` is applied only by a module listening to the `applyActiveEffect` hook, while every other change type is applied by Foundry to the actor document; the speed reduction is always applied by the module.

**NOTE:** When the D&D 5th Edition system setting _Encumbrance_ uses the variant rule, the system keeps its own encumbrance status effect and applies the speed reduction. The module then keeps the tier Active Effect for its own effect changes but leaves the speed changes to the system, so the penalty is not applied twice.

### Character size and Powerful Build (optional)

_Powerful Build: You count as one size larger when determining your carrying capacity and the weight you can push, drag or lift._

Enabled by default with the module setting _Variant Encumbrance Size Modifiers_, the module modifies the maximum carry weight according to the character size and to the Powerful Build special trait. Credit to [Eruestani](https://github.com/Eruestani) for implementing it.

### Item weight multipliers (optional)

The module settings provide custom multipliers for unequipped, equipped and proficiently equipped items, so a table can give equipped proficient items a small weight reduction.

### Header buttons to enable or disable the features actor by actor

The actor sheet header shows buttons that decide, for that single actor, whether the module applies the Active Effects and the weight calculation. In Foundry 14 the buttons are listed in the sheet controls menu, opened by the vertical ellipsis button of the sheet header, as the `Enabled VE+WE`, `Enabled Bulk VE+WE` and `Enabled Custom VE+WE` entries (or their `Disabled` counterpart); the setting _Remove label from buttons on the header character sheet_ hides the label and leaves the icon only.

![The three module entries in the sheet controls menu](wiki/images/screenshots/header-controls.png)

|                                 Header button                                 | Description                                                                                                                                                                                                                                                               |
| :---------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
|      ![weight-hanging-solid](wiki/images/icons/weight-hanging-solid.svg)      | The Variant Encumbrance Active Effects and the weight calculation are both active on the actor (default).                                                                                                                                                                 |
| ![balance-scale-right-solid](wiki/images/icons/balance-scale-right-solid.svg) | The Variant Encumbrance Active Effects are disabled on the actor. **The weight calculation stays active.**                                                                                                                                                                |
|             ![feather-solid](wiki/images/icons/feather-solid.svg)             | The Variant Encumbrance Active Effects and the weight calculation are both disabled on the actor. The weight is frozen, unless the setting _Use standard calculation weight of the dnd5e system_ is enabled, in which case the standard dnd5e weight calculation is used. |

### Fake the metric system calculation

This feature is enabled with the module setting _Fake the metric system calculation, but we using the imperial one_.

Use it only with the system setting _Use Metric Weight Units_ checked. That system setting renames the unit label without converting the item weights, so the calculation would be visually wrong. With this module setting enabled the module uses the imperial constants and avoids the problem. The metric values 2.5, 5 and 7.5 are the official dnd5e values; the issue is that checking the metric system checkbox does not convert 1 lb into 0.45 kg, so an item of 6 lb is shown as 6 kg.

### Bulk system based on the rules from [Giffyglyph](https://www.giffyglyph.com/darkerdungeons/grimoire/4.0.0/en/active_inventory.html)

An active inventory manages items using inventory slots (storage capacity) and object bulk (carrying effort). The bulk system is disabled by default: enable it with the module setting _Enable Bulk System_ and disable _Enabled_ when you want the bulk calculation only.

#### Inventory slots

Inventory slots describe storage capacity: how much can a thing carry without being overwhelmed? One slot holds one small object, such as a potion bottle, a dagger or a loaf of bread.

Anything that can hold, carry or contain objects can make use of inventory slots. Creatures use slots to describe how much they can carry before they are encumbered, containers use slots to describe how much they can store before they are full, and vehicles use slots to describe how much they can transport before they can no longer move.

#### Your inventory

Your inventory capacity depends on your creature size and Strength modifier: the bigger and stronger you are, the more inventory slots you have. As your size increases, so too does your bulk, because a larger creature takes more effort to carry. Your bulk equals the larger of either a) your minimum bulk or b) the total bulk of everything in your inventory.

| Creature Size | Inventory Slots  | Minimum Bulk |
| :-----------: | :--------------: | :----------: |
|     Tiny      |     6 + STR      |      5       |
|     Small     |     14 + STR     |      10      |
|    Medium     |     18 + STR     |      20      |
|     Large     | 22 + [ STR x 2 ] |      40      |
|     Huge      | 30 + [ STR x 4 ] |      80      |
|  Gargantuan   | 46 + [ STR x 8 ] |     160      |

Three examples of the calculation:

- Valiant, a human cleric, is a medium-sized creature (18 slots) with +2 STR (+2 slots). He has a total of 20 inventory slots and occupies a minimum of 20 slots when carried.
- Crackle, a kobold wizard, is a small creature (14 slots) with -1 STR (-1 slot). She has 13 inventory slots and occupies a minimum of 10 slots.
- Brakken, a goliath barbarian, is a medium-sized creature with _Powerful Build_ (22 slots) and +3 STR (+6 slots). She has 28 inventory slots and occupies a minimum of 20 slots when carried.

#### Bulk

Objects use bulk to describe how many inventory slots they fill: the bulkier the object, the more slots occupied. Bulk represents the effort needed by a medium-sized creature to carry an object based on its size, weight and shape; the more awkward or uncomfortable it is to hold an object, the higher its bulk.

When the bulk feature is enabled, a _Suggested Bulk_ label appears in the item sheet preview and suggests the conversion from lb or kg to bulk using the table below.

| Category | Bulk | Size                                                                                     | Weight                                                            |
| :------: | :--: | :--------------------------------------------------------------------------------------- | :---------------------------------------------------------------- |
|   Tiny   | 0.2  | Smaller than the palm of your hand. You can hold many of these in one hand.              | Negligible: a negligible or trivial weight.                       |
|  Small   |  1   | Up to a handspan, 9 inches. Can be held comfortably with one hand.                       | Up to 2 lbs. The weight of a loaf of bread or a bag of sugar.     |
|  Medium  |  2   | Up to an arm's length, 2 feet long. Can be held with one hand.                           | Up to 5 lbs. About as heavy as a few big bags of sugar.           |
|  Large   |  3   | Longer than an arm. Usually can be held with one hand, but is most comfortable with two. | Up to 10 lbs. About as heavy as a cat or a sack of potatoes.      |
| X-Large  |  6   | Longer than the height of an average person. Requires two hands to hold.                 | Up to 35 lbs. About a quarter of the weight of an average person. |
| XX-Large |  9   | Longer than the height of two people. Requires two hands to hold.                        | Up to 70 lbs. About half as heavy as an average person.           |

### Custom system

The custom system is the third independent toggle, enabled with the module setting _Enable Custom System_. It measures the load with the base system chosen in its dialog, the Standard weight or the Bulk inventory, and evaluates its own threshold rows: a row without the custom formula switch inherits the formula of the base row with the same identifier, and a row with the switch on overrides it. The custom bar is stacked below the base bar and the item sheet carries a custom weight field (`customWeight`).

![The Custom system rules dialog](wiki/images/screenshots/rules-custom.png)

### Threshold rules dialogs

Each system reads its thresholds from its own rules, edited from the module settings menu: _Standard system rules_, _Bulk system rules_ and _Custom system rules_. A row is one threshold: the tier starts when the carried value exceeds the row formula, the speed decrease is the penalty applied at that tier, in feet for the Standard and Custom systems and a speed multiplier for the Bulk system, and the last row is always the overburdened tier. The dialogs validate the formulas before saving and restore the shipped defaults on request. The legend above the threshold table explains every variable a formula can read, and the settings menu entry of each system repeats the same legend in its hint so the variables are readable before opening the dialog:

| Variable      | Value                                        |
| ------------- | -------------------------------------------- |
| `@str`        | Strength score of the actor                  |
| `@strMod`     | Strength modifier of the actor               |
| `@sizeMult`   | Size capacity multiplier                     |
| `@strMult`    | Strength multiplier                          |
| `@level`      | Level of the actor                           |
| `@prof`       | Proficiency bonus of the actor               |
| `@lightMult`  | Unencumbered strength multiplier             |
| `@mediumMult` | Encumbered strength multiplier               |
| `@heavyMult`  | Heavily encumbered strength multiplier       |
| `@slots`      | Inventory slots of the actor (Bulk system)   |
| `@bulkMin`    | Minimum bulk of the actor (Bulk system)      |
| `@cargo`      | Cargo capacity of the actor, 0 on characters |

![The Standard system rules dialog](wiki/images/screenshots/rules-standard.png)

![The Bulk system rules dialog](wiki/images/screenshots/rules-bulk.png)

### Encumbrance effect dialogs

The Active Effect changes of the three encumbrance effects are configurable for each system, edited from the module settings menu: _Standard system effects_, _Bulk system effects_ and _Custom system effects_. Each dialog lists the Encumbered, Heavily Encumbered and Overburdened effect with its change rows: the key is the document path to change, the type is how the value is applied (`add`, `subtract`, `multiply`, `override`, `upgrade`, `downgrade` or `custom`) and the value is the amount. The dialogs validate the rows before saving and restore the shipped defaults on request. The movement speed changes computed from the threshold row are still added by the module, so a row must not duplicate them, and the custom system keeps its own changes instead of inheriting them from the base system.

| Effect             | Shipped changes                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Encumbered         | None: the effect only applies the movement speed penalty of the threshold row                                                                    |
| Heavily Encumbered | Nine `custom` changes on `flags.midi-qol.disadvantage.*`: attack rolls, ability checks and saving throws of Strength, Dexterity and Constitution |
| Overburdened       | The same nine `custom` changes                                                                                                                   |

A `custom` change is applied only by a module listening to the `applyActiveEffect` hook, such as [Dynamic Active Effects](https://gitlab.com/tposney/dae), so without such a module the shipped `custom` changes stay inert on the effect, while every other change type is applied by Foundry to the actor document.

### Item weight values

The item sheet shows the values the module computes for the item: the suggested variant weight in the tooltip of the weight field, the bulk weight of the Bulk system and the custom weight of the Custom system. The inventory list of the actor adds the bulk and custom values under the weight of every item row, one line per enabled system.

Container items follow the D&D 5th Edition 6 `weightlessContents` property: a container marked weightless adds its own weight to the actor without the weight of its contents, in the Standard weight and in the Bulk calculation.

![The Bulk and Custom weight fields on the item sheet](wiki/images/screenshots/item-sheet.png)

![The weight, bulk and custom values on the inventory rows](wiki/images/screenshots/inventory-values.png)

### Header buttons for the bulk and custom features

The same header buttons enable or disable the bulk and the custom calculation and their Active Effects actor by actor, with the bulk and custom variants of the three states.

### Variant Encumbrance flags

Should you wish to integrate some of the module calculations into your own modules, a flag stores the actor encumbrance tier, weight and modified speed. The encumbrance tier is 0 when the actor is unencumbered and then one value per threshold row of the active system, so with the shipped rules it is 1 encumbered, 2 heavily encumbered and 3 over encumbered.

Flags on the actor document:

```javascript
variant-encumbrance-dnd5e: {
  burrow: 0,
  climb: 0,
  fly: 0,
  swim: 0,
  walk: 30,
  data: {
    totalWeight: 0,
    totalWeightToDisplay: 0,
    lightMax: 50,
    mediumMax: 100,
    heavyMax: 150,
    encumbranceTier: 0,
    speedDecrease: 0,
    unit: "lbs",
    encumbrance: {
      value: 150,
      max: 100,
      pct: 200,
      encumbered: true
    },
    mapItemEncumbrance: {}
  },
  bulk: {
    totalWeight: 0,
    totalWeightToDisplay: 0,
    lightMax: 50,
    mediumMax: 100,
    heavyMax: 150,
    encumbranceTier: 0,
    speedDecrease: 0,
    unit: "bulk",
    encumbrance: {
      value: 150,
      max: 100,
      pct: 200,
      encumbered: true
    },
    mapItemEncumbrance: {},
    inventorySlot: 60,
    minimumBulk: 2
  },
  enabledae: true,
  enabledwe: true,
  enabledaebulk: false,
  enabledwebulk: true,
  enabledaecustom: false,
  enabledwecustom: false
}
```

Flags on the item document:

```javascript
variant-encumbrance-dnd5e: {
  bulk: 0,
  customWeight: 0,
  veweight: 0
}
```

The item flags store the bulk weight (`bulk`), the custom weight (`customWeight`) and the variant weight (`veweight`) computed by the module.

- **burrow**, **climb**, **fly**, **swim**, **walk**: the movement values read from `actor.system.attributes.movement`.
- **totalWeight**: the real total weight, synchronized with the dnd5e system.
- **totalWeightToDisplay**: the display total weight, not synchronized with the dnd5e system.
- **lightMax**: the weight value where the actor passes from unencumbered to encumbered and back.
- **mediumMax**: the weight value where the actor passes from encumbered to heavily encumbered and back.
- **heavyMax**: the weight value where the actor passes from heavily encumbered to overburdened and back.
- **encumbranceTier**: the tier currently applied to the actor: 0 unencumbered, then one value per threshold row of the active system (with the shipped rules 1 encumbered, 2 heavily encumbered, 3 over encumbered).
- **speedDecrease**: the reduced movement value in units, which changes with the metric system setting.
- **unit**: the label applied to the weight unit, a visual value only (default `lbs.`, `kg.` with the metric system).
- **encumbrance**: the standard dnd5e encumbrance data, useful for integration between modules.
- **inventorySlot**: the storage capacity of the actor in inventory slots.
- **minimumBulk**: the calculated minimum bulk for the actor.
- **enabledae**: whether the module manages the weight Active Effects on the actor.
- **enabledwe**: whether the module manages the weight calculation on the actor.
- **enabledaebulk**: whether the module manages the bulk Active Effects on the actor.
- **enabledwebulk**: whether the module manages the bulk calculation on the actor.
- **enabledaecustom**: whether the module manages the custom Active Effects on the actor.
- **enabledwecustom**: whether the module manages the custom weight calculation on the actor.
- **mapItemEncumbrance**: the internal map of the item weight values modified by this module.
- **custom_base**: the custom system data, with the same weight fields as `data` and `bulk` plus the `thresholds` and the `base` system it extends.

### Dynamic Active Effects (DAE) integration

When the [Dynamic Active Effects](https://gitlab.com/tposney/dae) module is active and the module setting _Enable DAE integration_ is on, the Active Effect changes that target the encumbrance keys adjust the variant thresholds. The changes are read from the actor Active Effects, so a change created by DAE or by the standard Active Effects mechanism works the same way.

| Active Effect change key                                     | Threshold adjusted                  |
| ------------------------------------------------------------ | ----------------------------------- |
| `system.attributes.encumbrance.max`                          | maximum carrying capacity           |
| `system.attributes.encumbrance.thresholds.encumbered`        | encumbered (light) threshold        |
| `system.attributes.encumbrance.thresholds.heavilyEncumbered` | heavily encumbered threshold        |
| `system.attributes.encumbrance`                              | encumbered (light) threshold, alias |
| `system.attributes.encumbrance.heavily`                      | heavily encumbered threshold, alias |

The change type is applied to the standard value of the key: `add` and `downgrade` add or subtract the value, `multiply` multiplies it, and `override`, `upgrade` and `custom` replace it. A change on the maximum scales the two lower levels with the same ratio used by the module multipliers, so with the default 5/10/15 multipliers a maximum of 340 lb gives thresholds of 113.3 lb and 226.7 lb. The level keys are applied after that scaling, and the native system key wins over its alias when both are present.

### Hooks

The `variant-encumbrance-dnd5e.customizeItemWeight` hook lets your own code customize the item weight. The module checks these keys on the options object:

- `veweight`: the new item weight
- `bulk`: the new item bulk weight

**NOTE:** the callback is not an async function.

**NOTE:** `typeOfWeight` indicates the weight type used: `veweight` for the standard weight and `bulk` for the bulk weight.

```javascript
Hooks.on("variant-encumbrance-dnd5e.customizeItemWeight", (actor, item, itemWeight, typeOfWeight, options) => {
    if (typeOfWeight === "veweight") {
        const newWeight = itemWeight * 2;
        foundry.utils.setProperty(options, "veweight", newWeight); // the value must be a number or it is ignored
    }
    if (typeOfWeight === "bulk") {
        const newBulk = 1;
        foundry.utils.setProperty(options, "bulk", newBulk); // the value must be a number or it is ignored
    }
});
```

## Settings

The full list of the 68 registered settings, with keys, defaults and descriptions, is in the [settings reference](wiki/settings.md). The settings most tables change first are listed here.

| Setting                                                           | Key                                    | Default             | Description                                                                                                            |
| ----------------------------------------------------------------- | -------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Enabled                                                           | `enabled`                              | `true`              | Enables the variant encumbrance feature. Disable it when you want the bulk system only.                                |
| Use Variant Encumbrance with specific type of actor               | `useVarianEncumbranceWithSpecificType` | `character,vehicle` | Comma separated, case sensitive list of actor types handled by the module. An empty value disables the module.         |
| Fake the metric system calculation, but we using the imperial one | `fakeMetricSystem`                     | `false`             | Uses the imperial constants when the dnd5e metric weight units setting is enabled without converting the item weights. |
| Unencumbered Strength Multiplier                                  | `lightMultiplier`                      | `5`                 | Weight multiplier before being encumbered.                                                                             |
| Encumbered Strength Multiplier                                    | `mediumMultiplier`                     | `10`                | Weight multiplier before being heavily encumbered.                                                                     |
| Heavily Encumbered (old Strength Multiplier)                      | `heavyMultiplier`                      | `15`                | Weight multiplier for the maximum carrying capacity.                                                                   |
| Variant Encumbrance Speed Penalties                               | `useVariantEncumbrance`                | `true`              | Applies the automatic speed penalties from the carry weight.                                                           |
| Enable Bulk System                                                | `enableBulkSystem`                     | `false`             | Enables the bulk inventory system.                                                                                     |
| Enable Custom System                                              | `enableCustomSystem`                   | `false`             | Enables the custom system, whose thresholds are edited from the Custom system rules dialog.                            |
| Unequipped Item Weight Multiplier                                 | `unequippedMultiplier`                 | `1`                 | Weight multiplier for items that are not equipped.                                                                     |
| Equipped Item Weight Multiplier                                   | `equippedMultiplier`                   | `1`                 | Weight multiplier for equipped items.                                                                                  |
| Proficient Equipped Item Weight Multiplier                        | `profEquippedMultiplier`               | `1`                 | Weight multiplier for proficient equipped items.                                                                       |
| Enable currency Per Weight Unit                                   | `enableCurrencyWeight`                 | `true`              | Adds the weight of the carried currency to the total.                                                                  |
| Currency Per Weight Unit                                          | `currencyWeight`                       | `50`                | Number of coins required to equal one unit of weight.                                                                  |

## API

Macros and other modules can use the public API after the Foundry `init` hook. The full reference, with the readiness, remote call and calculation methods and their examples, is in the [module API guide](wiki/api/api.md).

## Installation

It is always easiest to install modules from the in-game add-on browser.

To install this module manually:

1. Inside the Foundry "Configuration and Setup" screen, click "Add-on Modules".
2. Click "Install Module".
3. In the "Manifest URL" field, paste the following URL:

    `https://github.com/p4535992/foundryvtt-variant-encumbrance-dnd5e/releases/latest/download/module.json`

4. Click "Install" and wait for the installation to complete.
5. Enable the module in game using the "Manage Module" button.

### Requirements and dependencies

| Dependency                                                                        | Type        | Notes                                                                                                                                                                            |
| --------------------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Foundry Virtual Tabletop 14                                                       | Required    | Verified on Foundry 14.                                                                                                                                                          |
| D&D 5th Edition system 6.1.2 or later                                             | Required    | The module reads the dnd5e encumbrance and inventory data.                                                                                                                       |
| [libWrapper](https://github.com/ruipin/fvtt-lib-wrapper)                          | Recommended | Optional: when it is installed the module registers its actor `prepareData` wrapper through libWrapper; without it the bundled shim wraps the same method and warns the GM once. |
| [DFreds Convenient Effects](https://github.com/DFreds/dfreds-convenient-effects/) | Recommended | Optional: the module creates and removes its encumbrance Active Effects through Convenient Effects when it is installed.                                                         |
| [Dynamic Active Effects](https://gitlab.com/tposney/dae)                          | Recommended | Optional: applies the `custom` changes of the encumbrance effects through the `applyActiveEffect` hook and enables the DAE threshold integration.                                |
| [DF Quality of Life](https://github.com/flamewave000/dragonflagon-fvtt)           | Conflict    | The Vehicle Cargo Capacity Unit feature can produce a wrong calculation on vehicle sheets.                                                                                       |

The module no longer requires socketlib: the template socket service provides the `game.modules.get("variant-encumbrance-dnd5e").socket` alias and the optional `api.socket.compat` interface described in the [socketlib migration guide](wiki/socketlib-migration.md).

## Compatibility

### Character sheets

The default D&D 5th Edition character sheet draws the variant weight meter and, when the bulk and custom systems are enabled, the bulk and custom meters. The active meters share the single encumbrance card of the sheet: they are stacked one above the other and each bar carries the letter of its system, `S` for Standard, `B` for Bulk and `C` for Custom, while the Strength, Size and Multiplier labels stay once below the bars.

Tidy 5e Sheets 15.2.0 keeps its own encumbrance bar: the module writes the variant weight and bulk values into the dnd5e encumbrance data, so the bar, its tier colour and the Strength, Size and Multiplier labels show the variant values without a Tidy specific patch.

#### Encumbrance tier colours

The weight meter keeps the same four tier colours on the character, NPC and vehicle sheets: green below the light threshold, orange in the light tier, red in the heavy tier and the yellow-black stripes in the maximum tier. The bulk meter keeps three of them, green, red and the yellow-black stripes, because the Active Inventory rules define no light tier.

The bulk meter turns red above the full inventory slots, where the actor is encumbered, and yellow-black above the maximum capacity, which is half the inventory slots more than the capacity, rounded down.

- D&D 5th Edition 6 character, NPC, vehicle, group, encounter and faction sheets, which are ApplicationV2 classes.
- Tidy 5e Sheets 15.2.0 character sheet, where the module drives the native encumbrance bar.
- Other ApplicationV2 sheets that keep the system encumbrance meter: the Active Effects and the weight calculation work, and the meter is updated only when the sheet renders the `.encumbrance` element of the system.
- The legacy Foundry 13 sheets and the sheets that replace the system templates with their own markup are not supported: the module registers the ApplicationV2 hooks only.

## Known issues

- Because the module rechecks and refreshes the flags every time an item with weight is inserted, updated, deleted or edited, an attentive player may notice a slowdown on large inventories.
- Some character sheets are not supported; open an issue and a fix will be attempted.
- The DAE integration reads the Active Effect changes on the encumbrance keys only; the other DAE features are not interpreted by the module.
- The vehicle sheet has not been fully tested; feedback is welcome.

## Documentation

All project guides live in the `wiki/` directory alongside `src/` and `build/`. For local setup, start with the [development guide](wiki/development.md#local-setup) and its [command reference](wiki/development.md#development-commands).

| Guide                                              | What it covers                                                                            |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [Settings reference](wiki/settings.md)             | Every registered setting with key, default and description                                |
| [Module API](wiki/api/api.md)                      | Public methods, readiness, remote calls and integration examples                          |
| [Runtime](wiki/runtime.md)                         | Lifecycle, settings, public API, optional wrappers and Foundry smoke tests                |
| [Configuration](wiki/configuration.md)             | Module metadata, local Foundry configuration, build settings and project conventions      |
| [Development](wiki/development.md)                 | Source and output layout, development builds, linking, the local launcher and compendiums |
| [Releasing](wiki/releasing.md)                     | Changelog preparation, exact-tag artifacts, release descriptions and installation         |
| [Upstream](wiki/upstream.md)                       | Checking for changes in the template used to create the module                            |
| [Verification](wiki/verification.md)               | Automated release checks and Foundry runtime validation requirements                      |
| [Socketlib migration](wiki/socketlib-migration.md) | The optional `api.socket.compat` interface and the native socket service                  |
| [Build tools](build/README.md)                     | Packaging and the local build, link and compendium tooling                                |

The screenshots embedded in this README live in `wiki/images/screenshots/` and the sheet control icons in `wiki/images/icons/`. The superseded screenshots, animations and videos kept for reference are in `wiki/images/` and are no longer linked from this README.

The `wiki/` guides document the repository: they are excluded from the installed module and its release archive, like the developer utilities in `build/`.

## Issues

Any issues, bugs or feature requests can be raised on the [issues page](https://github.com/p4535992/foundryvtt-variant-encumbrance-dnd5e/issues) of the GitHub repository.

## License

This package is licensed under the [MIT license](LICENSE).

The module is a rework of [Variant Encumbrance](https://github.com/IHaveThatPower/variant-encumbrance-dnd5e) by IHaveThatPower, with contributions from Vanir and 47Y, and it keeps the original MIT license. The build, socket and documentation infrastructure comes from [foundryvtt-module-template](https://github.com/p4535992/foundryvtt-module-template). Third-party notices are recorded in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Acknowledgements

- [IHaveThatPower](https://github.com/IHaveThatPower/variant-encumbrance-dnd5e) for the original Variant Encumbrance module.
- [Eruestani](https://github.com/Eruestani) for the character size and Powerful Build feature.
- [Giffyglyph](https://www.giffyglyph.com/darkerdungeons/grimoire/4.0.0/en/active_inventory.html) for the active inventory bulk rules.
- [Pin Cushion](https://github.com/p4535992/foundryvtt-pin-cushion) and [foundryvtt-module-template](https://github.com/p4535992/foundryvtt-module-template) for the project conventions.
