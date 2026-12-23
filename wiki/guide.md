# Running encumbrance at the table

[Installation and sheet gallery](../README.md) · [Settings reference](settings.md) · [Formula variables](#formula-variables)

As GM, open **Configure Settings → Variant Encumbrance**. The default **Standard** system applies to characters and vehicles. To include NPCs, enter `character,npc,vehicle` in **Use Variant Encumbrance with specific type of actor**. Save and reopen the actor sheet.

![Standard enabled and the actor list expanded to include NPCs](images/screenshots/actor-types.png)

## Standard

Open **Inventory** and change the quantity of a weighted item. A tier starts when the load **exceeds** its threshold. At exactly 50 lb, a Medium character with Strength 10 can still walk at full speed.

Mira carries a satchel, bedroll and rope weighing 20 lb in total. Each crate adds another 30 lb. These are the default results for a walking speed of 30 feet.

| Crates |  Total | Tier               | Speed |
| -----: | -----: | ------------------ | ----: |
|      1 |  50 lb | Unencumbered       | 30 ft |
|      2 |  80 lb | Encumbered         | 20 ft |
|      3 | 110 lb | Heavily Encumbered | 10 ft |
|      4 | 140 lb | Heavily Encumbered | 10 ft |
|      5 | 170 lb | Overburdened       |  0 ft |

[Watch on the default sheet](images/demos/dnd5e-character.webm) · [Watch on Tidy](images/demos/tidy5e-character.webm)

For most creatures, the default thresholds are Strength × 5, × 10 and × 15 in pounds. Size, Powerful Build and your multiplier settings can change these values. **Edit standard thresholds** opens the rules shown below. The default metric multipliers are 2.5, 5 and 7.5.

[![Standard rules with all three formulas, speed reductions and effects](images/screenshots/rules-standard.png)](images/screenshots/rules-standard.png)

### NPCs and vehicles

On the default sheets, look below the item list for the meter. On Tidy, look above the items in **Inventory** or **Cargo**. On the default sheet, Standard goes from green to orange to red, then shows yellow and black stripes above capacity. Tidy uses its own colors. At 110 lb the scout’s meter is red on the default sheet and orange on Tidy. Both sheets show 10 ft of walking speed.

A vehicle uses its cargo capacity. Our Large wagon has a capacity of 150 lb and a size multiplier of 2. The Standard meter uses 300 lb as its maximum. The first two thresholds are 33% and 66% of that value, or 99 and 198 lb. The wagon carries 52 lb of supplies before adding crates.

| Crates |  Cargo | Tier               |
| -----: | -----: | ------------------ |
|      1 |  82 lb | Unencumbered       |
|      2 | 112 lb | Encumbered         |
|      5 | 202 lb | Heavily Encumbered |
|      9 | 322 lb | Overburdened       |

[Default NPC](images/demos/dnd5e-npc.gif) · [Tidy NPC](images/demos/tidy5e-npc.gif) · [Default vehicle](images/demos/dnd5e-vehicle.gif) · [Tidy vehicle](images/demos/tidy5e-vehicle.gif)

## Bulk

Bulk measures how much room items take up. Turn on **Enable Bulk system**. To use only Bulk, turn off Standard and Custom. To match the example, also turn on **Remove standard encumbrance bar from the character sheet** and **Remove standard weight units from the character sheet**.

On the default item sheet, enter edit mode and set **Bulk Weight** per item. These examples assign 2 slots to the satchel, 2 to the bedroll, 3 to the rope and 5 to each crate. At three crates, the load is 22 slots. The screenshot of the crate also shows the Custom field because both systems were enabled for that image.

| Item in edit mode                                                                                                                | Inventory with all three systems                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| [![A supply crate weighs 30 lb and takes five Bulk slots](images/screenshots/item-sheet.png)](images/screenshots/item-sheet.png) | [![Two crates account for 60 lb and 10 Bulk in the inventory](images/screenshots/inventory-values.png)](images/screenshots/inventory-values.png) |

### Reading the slot meter

Mira’s Medium size gives her 18 slots plus her Strength modifier of zero. The minimum for Medium is 20, so the first threshold is 20. The second is 20 + floor(20 / 2) = 30. The meter shows the **second** threshold as its maximum. At 22 slots her speed drops to 15 ft. At 32 slots she cannot move.

[![Bulk alone at 22 of 30 slots, with speed reduced to 15 ft](images/screenshots/bulk-character.png)](images/demos/bulk-character.webm)

[Watch the GIF](images/demos/bulk-character.gif) · [Open the WebM](images/demos/bulk-character.webm)

| Size       | Creature slots before the minimum | Minimum | Vehicle slots |
| ---------- | --------------------------------: | ------: | ------------: |
| Tiny       |                       6 + STR mod |       5 |            20 |
| Small      |                      14 + STR mod |      10 |            60 |
| Medium     |                      18 + STR mod |      20 |           180 |
| Large      |                  22 + 2 × STR mod |      40 |           540 |
| Huge       |                  30 + 4 × STR mod |      80 |         1,620 |
| Gargantuan |                  46 + 8 × STR mod |     160 |         4,860 |

These are the default slot rules. **Edit bulk thresholds** changes when the penalties begin. The first row applies **Heavily Encumbered** with a speed multiplier of 0.5. The final row applies **Overburdened**.

[![Bulk formulas using the slot count and half that count rounded down](images/screenshots/rules-bulk.png)](images/screenshots/rules-bulk.png)

## Custom

Use Custom to compare a house rule with Standard or Bulk. It measures the load using the chosen base. Each row inherits the formula with the same threshold ID unless you select **Custom formula**.

1. Enable **Custom** alongside **Standard** and open **Edit custom thresholds**.
2. Select **Standard system** as the base. On the first row, check **Custom formula** and enter `@str * 9`.
3. Leave the other formulas inherited and select **Save**. Reopen the character’s inventory.

[![Custom rules with the first threshold set to Strength times nine and the remaining rows inherited](images/screenshots/rules-custom.png)](images/screenshots/rules-custom.png)

At Strength 10 the first threshold is now 90 lb. With two crates, Mira’s 80 lb exceeds Standard’s threshold of 50 lb and stays below Custom’s threshold of 90 lb. The two meters show the same weight in different tiers.

To use this rule alone, leave Custom enabled and turn off Standard and Bulk. With the sheet open, add a third crate. The load jumps from 80 to 110 lb, crossing both 90 and 100 lb. Mira goes straight to **Heavily Encumbered** and walks 10 ft. A fifth crate stops her at 170 lb. Reduce the quantity to two to restore her full 30 ft.

[![Custom alone at 110 lb with a walking speed of 10 ft](images/screenshots/custom-character.png)](images/screenshots/custom-character.png)

[Watch the GIF](images/demos/custom-character.gif) · [Open the WebM](images/demos/custom-character.webm)

> [!NOTE]
> Version 14.0.3 fixes automatic movement penalties when only Custom is active. If you upgrade from 14.0.2, change an item quantity with the sheet open to refresh the effect. [See the verification results](verification.md#custom-inventory-updates).

## Comparing the three systems

The default D&D 5e sheet labels the stacked meters **S** for Standard, **B** for Bulk and **C** for Custom. The item weights follow the same order. Only one module effect applies. The most severe result wins, and the GM’s **Dominant encumbrance system** setting breaks ties.

[![Watch the Standard, Bulk and Custom meters change together as Mira adds crates](images/demos/systems-character.gif)](images/demos/systems-character.webm)

[Watch the WebM](images/demos/systems-character.webm) · [Inspect the character sheet](images/screenshots/systems-character.png)

The scout carries two crates in this example. The wagon carries five. Compare the first and last bars on the scout. Standard has already applied a penalty at 80 lb, while Custom still shows green.

| NPC with two crates                                                                                                                                         | Vehicle with five crates                                                                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [![The scout carries 80 lb or 17 Bulk. Standard reduces walking speed to 20 feet.](images/screenshots/systems-npc.png)](images/screenshots/systems-npc.png) | [![The wagon carries 202 lb or 42 Bulk. Standard and Custom show red, while Bulk stays green.](images/screenshots/systems-vehicle.png)](images/screenshots/systems-vehicle.png) |

### Per-actor controls

As GM, open the **⋮** menu on the actor sheet. To see the labels below, uncheck **Remove label from buttons on the header character sheet**. Select a system repeatedly to cycle through its three states. Bulk and Custom have separate controls.

| Standard label | State for this actor             |
| -------------- | -------------------------------- |
| Enabled VE+WE  | Calculate load and apply effects |
| Enabled WE     | Calculate load only              |
| Disabled VE+WE | Disable both for this system     |

| Default sheet menu                                                                             | Tidy sheet with the three GM controls and one meter                                                                                                 |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![The three enabled entries in the default sheet menu](images/screenshots/header-controls.png) | [![Tidy inventory showing one meter and all three system controls](images/screenshots/tidy5e-controls.png)](images/screenshots/tidy5e-controls.png) |

## Formula variables

Use the variable names exactly as shown. Give each threshold a unique ID and keep the calculated values in ascending order. The last row always applies **Overburdened**. Use **Restore defaults** in the relevant editor to discard a house rule.

| Variable                                  | Meaning                                                                                                                     |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `@str`, `@strMod`                         | Strength score and modifier                                                                                                 |
| `@sizeMult`                               | Capacity multiplier for size, including Powerful Build when applicable                                                      |
| `@strMult`                                | Optional extra Strength multiplier, normally 1                                                                              |
| `@level`, `@prof`                         | Actor level and proficiency bonus                                                                                           |
| `@lightMult`, `@mediumMult`, `@heavyMult` | Standard threshold multipliers, zero in Bulk formulas                                                                       |
| `@slots`, `@bulkMin`                      | Available slots and minimum Bulk, zero in Standard formulas                                                                 |
| `@cargo`                                  | Listed in the editor. In 14.0.3 the formula context supplies zero. The Standard vehicle calculation reads cargo separately. |

### Two formulas from the editors

- **Standard** uses `@str * @strMult * @sizeMult * @lightMult` for the first threshold. For Mira that gives 10 × 1 × 1 × 5 = 50 lb. The example override `@str * 9` omits both multipliers for Strength and size. To keep them, use `@str * @strMult * @sizeMult * 9`.
- **Bulk** uses `@slots + Math.floor(@slots / 2)` for the final threshold. With 13 slots, half rounds down to 6, so an actor can carry 19 Bulk before becoming Overburdened.

## Effects and speed

Use **Edit standard effects**, **Edit bulk effects** or **Edit custom effects** to change the effect rows for each system. Each row specifies a key, a change type and a value. The module handles movement separately. Adding another speed change here can double the penalty. When D&D 5e’s own variant rule handles Standard speed penalties, the module leaves those changes to the system.

In the default definitions, Encumbered only changes movement. The two heavier effects also include nine Midi-QOL disadvantage flags for Strength, Dexterity and Constitution attacks, checks and saves. A compatible module must process those custom changes to automate disadvantage.

[![The Standard effect editor showing the three tiers and all default changes](images/screenshots/effects-standard.png)](images/screenshots/effects-standard.png)
