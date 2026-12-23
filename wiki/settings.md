# Variant Encumbrance settings

[Illustrated examples](guide.md) · [Installation](../README.md#installation)

Open **Configure Settings → Variant Encumbrance** as GM. These are the English labels, defaults and keys in 14.0.3. The world shares all rules and settings except debug logging, which belongs to each client.

**Reset module settings** resets visible preferences after confirmation. The rules and effect definitions have their own **Restore defaults** buttons. The hidden legacy armor setting is separate.

## Systems and actors

| Setting                                                                                           | Default             | Key                                      | What it does                                                             |
| ------------------------------------------------------------------------------------------------- | ------------------- | ---------------------------------------- | ------------------------------------------------------------------------ |
| Enable Standard system                                                                            | `true`              | `enabled`                                | Use variant weight thresholds.                                           |
| Enable Bulk system                                                                                | `false`             | `enableBulkSystem`                       | Count inventory slots.                                                   |
| Enable Custom system                                                                              | `false`             | `enableCustomSystem`                     | Compare the selected base load against custom thresholds.                |
| Use Variant Encumbrance with specific type of actor                                               | `character,vehicle` | `useVarianEncumbranceWithSpecificType`   | Add `npc` to include NPCs. Separate the types with commas and no spaces. |
| Dominant encumbrance system                                                                       | `standard`          | `dominantEncumbranceSystem`              | Break a tie between systems that reach the same severity.                |
| Variant Encumbrance Speed Penalties                                                               | `true`              | `useVariantEncumbrance`                  | Apply automatic movement penalties.                                      |
| Enable/Disable the feature for applying the variant encumbrance active effects for specific actor | `true`              | `enableVarianEncumbranceOnSpecificActor` | Give the GM per-actor controls in the sheet menu.                        |
| Use standard calculation weight of the dnd5e system                                               | `false`             | `useStandardWeightCalculation`           | Use the D&D 5e weight calculation.                                       |
| Enable DAE integration                                                                            | `true`              | `enableDAEIntegration`                   | Read supported threshold changes when Dynamic Active Effects is active.  |
| Enable pre check encumbrance tier                                                                 | `false`             | `enablePreCheckEncumbranceTier`          | Skip reapplying effects when the tier stays the same.                    |

[See the actor list](images/screenshots/actor-types.png) · [Read the GM controls](guide.md#per-actor-controls) · [Check the Custom limitation](guide.md#custom)

## Weight and movement

For the default Standard rules, the three multipliers set the weight thresholds. Speed decreases are amounts subtracted from movement. **Overburdened** stops movement. The extra Strength multiplier is off by default. Enabling it multiplies the thresholds again.

| Setting                                                           | Default | Key                         |
| ----------------------------------------------------------------- | ------- | --------------------------- |
| Unencumbered Strength Multiplier                                  | `5`     | `lightMultiplier`           |
| Unencumbered Strength Multiplier (Metric System)                  | `2.5`   | `lightMultiplierMetric`     |
| Encumbered Strength Multiplier                                    | `10`    | `mediumMultiplier`          |
| Encumbered Strength Multiplier (Metric System)                    | `5`     | `mediumMultiplierMetric`    |
| Heavily Encumbered (old Strength Multiplier)                      | `15`    | `heavyMultiplier`           |
| Heavily Encumbered (old Strength Multiplier) (Metric System)      | `7.5`   | `heavyMultiplierMetric`     |
| Variant Encumbrance Size Modifiers                                | `true`  | `sizeMultipliers`           |
| Enable or disable the strength multiplier feature                 | `false` | `useStrengthMultiplier`     |
| Strength Multiplier                                               | `15`    | `strengthMultiplier`        |
| Strength Multiplier (Metric System)                               | `7.5`   | `strengthMultiplierMetric`  |
| Lightly Encumbered Speed Decrease                                 | `10`    | `lightWeightDecrease`       |
| Lightly Encumbered Speed Decrease (Metric System)                 | `3`     | `lightWeightDecreaseMetric` |
| Encumbered Speed Decrease                                         | `20`    | `heavyWeightDecrease`       |
| Encumbered Speed Decrease (Metric System)                         | `6`     | `heavyWeightDecreaseMetric` |
| Fake the metric system calculation, but we using the imperial one | `false` | `fakeMetricSystem`          |

When D&D 5e uses metric weights, the module normally selects the metric multipliers. **Fake the metric system calculation** keeps imperial constants with metric labels. Check a known item before using it. Changing a label does not convert an inventory.

## Bulk and coins

The default Bulk speed value is a multiplier. A value of 0.5 halves movement. Currency contributes when both D&D 5e and the module count it. Coin rates apply across denominations.

| Setting                                             | Default | Key                              | What it does                                                                    |
| --------------------------------------------------- | ------- | -------------------------------- | ------------------------------------------------------------------------------- |
| Encumbered Speed Decrease (Bulk System)             | `0.5`   | `heavyWeightDecreaseBulk`        | Multiply speed at the first default Bulk threshold.                             |
| Automatic apply suggested bulk (Bulk System)        | `false` | `automaticApplySuggestedBulk`    | Prefill a suggested value on the item sheet when the item has no positive Bulk. |
| Feature: Use STR flat value instead STR MOD on Bulk | `false` | `useStrValueInsteadStrModOnBulk` | Use the Strength score in the slot calculation.                                 |
| Enable currency Per Weight Unit                     | `true`  | `enableCurrencyWeight`           | Include the carried coins.                                                      |
| Currency Per Weight Unit                            | `50`    | `currencyWeight`                 | Coins per pound.                                                                |
| Currency Per Weight Unit (Metric System)            | `110`   | `currencyWeightMetric`           | Coins per kilogram.                                                             |
| Currency Per Bulk Unit (Bulk System)                | `100`   | `currencyWeightBulk`             | Coins per slot.                                                                 |

## Sheet display

| Setting                                                  | Default | Key                                    | What it does                                                  |
| -------------------------------------------------------- | ------- | -------------------------------------- | ------------------------------------------------------------- |
| Remove label from buttons on the header character sheet  | `true`  | `removeLabelButtonsSheetHeader`        | Uncheck to display the GM controls with text.                 |
| Do not show customized weight on item sheet              | `true`  | `doNotShowCustomizedWeightOnItemSheet` | Hide the extra item-sheet information from non-GMs.           |
| Replace standard displayed weight value on Actor Sheet   | `true`  | `replaceStandardWeightValue`           | Show the modified weight on default inventory rows.           |
| Remove standard encumbrance bar from the character sheet | `false` | `hideStandardEncumbranceBar`           | Hide the native meter when showing the other systems.         |
| Remove standard weight units from the character sheet    | `false` | `hideStandardWeightUnits`              | Hide the standard weight line when displaying Bulk or Custom. |
| Weight Units                                             | `lbs.`  | `units`                                | Imperial label.                                               |
| Weight Units (Metric System)                             | `kg.`   | `unitsMetric`                          | Metric label.                                                 |
| Weight Units (Bulk System)                               | `bulk`  | `unitsBulk`                            | Slot label.                                                   |

## Item multipliers

A multiplier of 1 keeps the original weight. Use 0.5 to halve it. For example, an equipped item weighing 20 lb contributes 10 lb with an equipped multiplier of 0.5 when no other override applies. A container marked **Weightless Contents** contributes its own weight without the contents.

| Setting                                                            | Default | Key                                                   | What it does                                          |
| ------------------------------------------------------------------ | ------- | ----------------------------------------------------- | ----------------------------------------------------- |
| Unequipped Item Weight Multiplier                                  | `1`     | `unequippedMultiplier`                                | Apply to unequipped items.                            |
| Equipped Item Weight Multiplier                                    | `1`     | `equippedMultiplier`                                  | Apply to equipped items.                              |
| Proficient Equipped Item Weight Multiplier                         | `1`     | `profEquippedMultiplier`                              | Apply to equipped items the actor is proficient with. |
| Disable Equipped/Unequipped/Proficient weight management           | `false` | `disableEquippedUnequippedProficientWeightManagement` | Skip the equipment and proficiency adjustments.       |
| Feature: Do Not increase weight by quantity for no ammunition item | `false` | `doNotIncreaseWeightByQuantityForNoAmmunition`        | Count one unit of each non-ammunition stack.          |

### Armor, weapons and containers

The general armor, weapon and container overrides use `-1` to leave the usual calculation in place. Set the corresponding armor override to `0` to use the individual armor type values. Review those values first because they start at zero.

| Setting                                                          | Default | Key                                               |
| ---------------------------------------------------------------- | ------- | ------------------------------------------------- |
| Feature: Equipped Armor Weight Multiplier                        | `-1`    | `applyWeightMultiplierForEquippedArmor`           |
| Feature: Equipped Armor Weight Multiplier for 'Clothing Armor'   | `0`     | `applyWeightMultiplierForEquippedArmorClothing`   |
| Feature: Equipped Armor Weight Multiplier for 'Light Armor'      | `0`     | `applyWeightMultiplierForEquippedArmorLight`      |
| Feature: Equipped Armor Weight Multiplier for 'Medium Armor'     | `0`     | `applyWeightMultiplierForEquippedArmorMedium`     |
| Feature: Equipped Armor Weight Multiplier for 'Heavy Armor'      | `0`     | `applyWeightMultiplierForEquippedArmorHeavy`      |
| Feature: Equipped Armor Weight Multiplier for 'Natural Armor'    | `0`     | `applyWeightMultiplierForEquippedArmorNatural`    |
| Feature: Proficient Armor Weight Multiplier                      | `-1`    | `applyWeightMultiplierForProficientArmor`         |
| Feature: Proficient Armor Weight Multiplier for 'Clothing Armor' | `0`     | `applyWeightMultiplierForProficientArmorClothing` |
| Feature: Proficient Armor Weight Multiplier for 'Light Armor'    | `0`     | `applyWeightMultiplierForProficientArmorLight`    |
| Feature: Proficient Armor Weight Multiplier for 'Medium Armor'   | `0`     | `applyWeightMultiplierForProficientArmorMedium`   |
| Feature: Proficient Armor Weight Multiplier for 'Heavy Armor'    | `0`     | `applyWeightMultiplierForProficientArmorHeavy`    |
| Feature: Proficient Armor Weight Multiplier for 'Natural Armor'  | `0`     | `applyWeightMultiplierForProficientArmorNatural`  |
| Feature: Equipped Weapon Weight Multiplier                       | `-1`    | `applyWeightMultiplierForEquippedWeapon`          |
| Feature: Proficient Weapon Weight Multiplier                     | `-1`    | `applyWeightMultiplierForProficientWeapon`        |
| Feature: Equipped Container/Backpack Weight Multiplier           | `-1`    | `applyWeightMultiplierForEquippedContainer`       |

## Rules and effect editors

These six values are managed through the [threshold](guide.md#formula-variables) and [effect](guide.md#effects-and-speed) dialogs. The final row of each rules table always applies Overburdened. Custom starts with Standard as its base and can override individual formulas. It has its own effect definitions.

| Setting                    | Default           | Key               |
| -------------------------- | ----------------- | ----------------- |
| Standard system thresholds | Weight thresholds | `standardRules`   |
| Bulk system thresholds     | Slot thresholds   | `bulkRules`       |
| Custom system thresholds   | Inherit Standard  | `customRules`     |
| Standard system effects    | Default changes   | `standardEffects` |
| Bulk system effects        | Default changes   | `bulkEffects`     |
| Custom system effects      | Default changes   | `customEffects`   |

## Diagnostics and legacy data

| Setting                                              | Default | Key                                | What it does                                            |
| ---------------------------------------------------- | ------- | ---------------------------------- | ------------------------------------------------------- |
| Enable debug logging                                 | `false` | `debug`                            | Write additional diagnostics for this client.           |
| Feature: Do Not apply weight for equipped armor item | `false` | `doNotApplyWeightForEquippedArmor` | Deprecated and hidden. Use the armor multipliers above. |
