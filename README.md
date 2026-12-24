# Variant Encumbrance

> [!NOTE]
> Please [report any issues or feature requests here](https://github.com/p4535992/foundryvtt-variant-encumbrance-dnd5e/issues)!

[![GitHub issues](https://img.shields.io/github/issues-raw/p4535992/foundryvtt-variant-encumbrance-dnd5e?style=for-the-badge)](https://github.com/p4535992/foundryvtt-variant-encumbrance-dnd5e/issues)
[![Latest stable release](https://img.shields.io/github/v/release/p4535992/foundryvtt-variant-encumbrance-dnd5e?label=Latest%20Release&style=for-the-badge)](https://github.com/p4535992/foundryvtt-variant-encumbrance-dnd5e/releases/latest)
![Latest Release Download Count](https://img.shields.io/github/downloads/p4535992/foundryvtt-variant-encumbrance-dnd5e/latest/module.zip?color=2b82fc&label=DOWNLOADS&style=for-the-badge)
![Foundry VTT compatibility](https://img.shields.io/badge/Foundry%20VTT-14.371-green?style=for-the-badge)
![D&D 5th Edition compatibility](https://img.shields.io/badge/dnd5e-6.1.2-green?style=for-the-badge)
[![Forge Installs](https://img.shields.io/badge/dynamic/json?label=Forge%20Installs&query=package.installs&suffix=%25&url=https%3A%2F%2Fforge-vtt.com%2Fapi%2Fbazaar%2Fpackage%2Fvariant-encumbrance-dnd5e&colorB=006400&style=for-the-badge)](https://forge-vtt.com/bazaar#package=variant-encumbrance-dnd5e)
[![Foundry Hub Endorsements](https://img.shields.io/endpoint?logoColor=white&url=https%3A%2F%2Fwww.foundryvtt-hub.com%2Fwp-json%2Fhubapi%2Fv1%2Fpackage%2Fvariant-encumbrance-dnd5e%2Fshield%2Fendorsements&style=for-the-badge)](https://www.foundryvtt-hub.com/package/variant-encumbrance-dnd5e/)
![GitHub all releases](https://img.shields.io/github/downloads/p4535992/foundryvtt-variant-encumbrance-dnd5e/total?style=for-the-badge)

### If you want to buy me a coffee [![Patreon](https://img.shields.io/badge/-Patreon-%23ff424d?style=for-the-badge)](https://www.patreon.com/p4535992)

## Variant Encumbrance 14.0.3 for Foundry VTT v14

How much can you carry before you slow down? Variant Encumbrance tracks equipment, supplies and coins on your D&D 5e sheet. With the default Standard rules, changing an item’s quantity updates your load and movement speed.

Mira has Strength 10 and carries 20 lb of gear. One 30 lb crate puts her exactly at the first threshold. A second crate slows her from 30 to 20 feet. With three crates she can move 10 feet. With five she needs to put something down.

[![Mira adds supply crates. The meter moves from 50 to 170 lb and her speed falls from 30 feet to zero.](wiki/images/demos/dnd5e-character.gif)](wiki/images/demos/dnd5e-character.webm)

[Watch the WebM](wiki/images/demos/dnd5e-character.webm) · [See the still image](wiki/images/screenshots/dnd5e-character.png) · [Compare the same inventory in Tidy 5e](wiki/images/demos/tidy5e-character.gif)

## Installation

You need **Foundry VTT 14** and **D&D Fifth Edition 6.1.2 or later**. No additional module is required.

1. In Foundry Setup, open **Add-on Modules → Install Module**.
2. Search for **Variant Encumbrance** or paste the [stable manifest URL](https://github.com/p4535992/foundryvtt-variant-encumbrance-dnd5e/releases/latest/download/module.json) into **Manifest URL**. Click **Install**.
3. Launch your D&D 5e world, open **Manage Modules**, enable **Variant Encumbrance** and save.
4. Open a character’s **Inventory** and change the quantity of a weighted item. Standard weight is on by default.

> [!TIP]
> **To include NPCs**, open **Configure Settings → Variant Encumbrance** as GM. Change **Use Variant Encumbrance with specific type of actor** from `character,vehicle` to `character,npc,vehicle` and save. Use lowercase letters without spaces. [See the setting](wiki/images/screenshots/actor-types.png).

## D&D 5e and Tidy 5e Sheets

These examples use Standard weight in Foundry 14.371 with D&D 5e 6.1.2. The default sheet puts the meter above the character’s inventory and below the NPC and vehicle inventories. Tidy puts its meter above the items. Open **Cargo** on a Tidy vehicle.

Select any screenshot to enlarge it. The GIF and WebM links show the quantity changing on that sheet.

| Actor         | D&D 5e default                                                                                                                                                                                                                                                     | Tidy 5e Sheets 15.2.0                                                                                                                                                                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Character** | [![D&D 5e character sheet. Mira carries 80 of 150 lb and walks 20 ft.](wiki/images/screenshots/dnd5e-character.png)](wiki/images/screenshots/dnd5e-character.png)<br>[GIF](wiki/images/demos/dnd5e-character.gif) · [WebM](wiki/images/demos/dnd5e-character.webm) | [![Tidy 5e character sheet. Mira carries 80 of 150 lb and walks 20 ft.](wiki/images/screenshots/tidy5e-character.png)](wiki/images/screenshots/tidy5e-character.png)<br>[GIF](wiki/images/demos/tidy5e-character.gif) · [WebM](wiki/images/demos/tidy5e-character.webm) |
| **NPC**       | [![D&D 5e NPC sheet. The scout carries 110 of 150 lb and walks 10 ft.](wiki/images/screenshots/dnd5e-npc.png)](wiki/images/screenshots/dnd5e-npc.png)<br>[GIF](wiki/images/demos/dnd5e-npc.gif) · [WebM](wiki/images/demos/dnd5e-npc.webm)                         | [![Tidy 5e NPC sheet. The scout carries 110 of 150 lb and walks 10 ft.](wiki/images/screenshots/tidy5e-npc.png)](wiki/images/screenshots/tidy5e-npc.png)<br>[GIF](wiki/images/demos/tidy5e-npc.gif) · [WebM](wiki/images/demos/tidy5e-npc.webm)                         |
| **Vehicle**   | [![D&D 5e vehicle sheet. The Large wagon carries 202 of 300 lb.](wiki/images/screenshots/dnd5e-vehicle.png)](wiki/images/screenshots/dnd5e-vehicle.png)<br>[GIF](wiki/images/demos/dnd5e-vehicle.gif) · [WebM](wiki/images/demos/dnd5e-vehicle.webm)               | [![Tidy 5e vehicle sheet. The Large wagon carries 202 of 300 lb.](wiki/images/screenshots/tidy5e-vehicle.png)](wiki/images/screenshots/tidy5e-vehicle.png)<br>[GIF](wiki/images/demos/tidy5e-vehicle.gif) · [WebM](wiki/images/demos/tidy5e-vehicle.webm)               |

The scout has the same Strength as Mira and carries one more crate. The wagon has a cargo capacity of 150 lb. Its Large size doubles the displayed maximum to 300 lb.

## Weight, Bulk and house rules

In **Configure Settings → Variant Encumbrance**, keep **Standard** for weight, enable **Bulk** to count inventory slots, or use **Custom** to change the thresholds of either system. Turn off all three to use the native D&D 5e rules.

[![The default character sheet shows Standard at 80 lb, Bulk at 17 slots and Custom at 80 lb with a higher first threshold.](wiki/images/screenshots/three-systems.png)](wiki/images/screenshots/systems-character.png)

Here Mira carries 80 lb or 17 Bulk. Standard slows her above 50 lb. The Custom rule in this example raises that threshold to 90 lb. When several systems are active, the most severe result determines the module’s single Active Effect. **Dominant encumbrance system** breaks ties. Tidy keeps its own meter and layout.

[Illustrated guide](wiki/guide.md) · [Settings reference](wiki/settings.md) · [All three meters in motion](wiki/images/demos/systems-character.gif) · [WebM](wiki/images/demos/systems-character.webm)

<details>
<summary>Watch the same inventory with Bulk or Custom alone</summary>

| Bulk                                                                                                                         | Custom                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [![Mira uses 22 of 30 Bulk and walks 15 feet.](wiki/images/demos/bulk-character.gif)](wiki/images/demos/bulk-character.webm) | [![Custom keeps Mira at 30 feet with two crates, slows her to 10 with three and stops her with five.](wiki/images/demos/custom-character.gif)](wiki/images/demos/custom-character.webm) |
| [Still image](wiki/images/screenshots/bulk-character.png) · [WebM](wiki/images/demos/bulk-character.webm)                    | [Still image](wiki/images/screenshots/custom-character.png) · [WebM](wiki/images/demos/custom-character.webm)                                                                           |

</details>

In 14.0.3, [Custom](wiki/guide.md#custom) updates speed when you add, change or remove items on an open sheet, even when Standard and Bulk are off.

## Optional modules and compatibility

[libWrapper](https://github.com/ruipin/fvtt-lib-wrapper) is recommended. The module includes a fallback. [Dynamic Active Effects](https://github.com/tposney/dae) lets effects adjust weight thresholds, and [DFreds Convenient Effects](https://github.com/DFreds/dfreds-convenient-effects) can manage the effects. The default disadvantage flags need compatible roll automation. Speed penalties work without it.

Large inventories can take longer to refresh. The module manifest flags a potential conflict with **DF Quality of Life** over vehicle cargo units.

## Issues

[Report an issue or request a feature](https://github.com/p4535992/foundryvtt-variant-encumbrance-dnd5e/issues). Include your Foundry, D&D 5e and module versions, the sheet and actor type, and the item weights and quantities that reproduce the problem.

## License

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)

## Acknowledgements

Based on [Variant Encumbrance](https://github.com/IHaveThatPower/variant-encumbrance-dnd5e) by IHaveThatPower, with contributions from Vanir and 47Y. Thanks to [Eruestani](https://github.com/Eruestani) for size and Powerful Build, [Giffyglyph](https://www.giffyglyph.com/darkerdungeons/grimoire/4.0.0/en/active_inventory.html) for Active Inventory, and the [Pin Cushion](https://github.com/p4535992/foundryvtt-pin-cushion) and [Foundry module template](https://github.com/p4535992/foundryvtt-module-template) projects for their conventions.

[Development and API](wiki/developing.md) · [Changelog](CHANGELOG.md)
