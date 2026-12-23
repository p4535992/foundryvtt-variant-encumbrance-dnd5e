# Module API

Macros and other modules can access the API at `game.modules.get("variant-encumbrance-dnd5e").api` after Foundry's `init` hook. In a running world, try this in the browser console.

```js
const api = game.modules.get("variant-encumbrance-dnd5e").api;
await api.whenReady;
console.log(api.getStatus());
await api.openSettings();
```

## Editor support

From a checkout, run `npm ci` and `npm run types`. A JavaScript macro source at the checkout root can use the generated public interface through a JSDoc import.

```js
/** @param {typeof import("./.generated/types/src/scripts/api.js").moduleApi} api */
export async function inspectModule(api) {
    return (await api.whenReady).getStatus();
}
```

## Readiness and status

- `id`, `title`, and `version` identify the running module.
- `status` starts as `"initializing"` and becomes `"ready"` or `"failed"`. The boolean `ready` is true once initialization succeeds.
- `whenReady` resolves to the API instance on success. If initialization fails, it rejects with the same `Error` exposed by `error`. Before a failure, `error` is `null`.
- `getStatus()` returns a snapshot with `id`, `title`, `version`, `ready`, `status`, `socketActive`, and `socketProvider`. The provider is `"foundry"` while the service is active and `null` otherwise.
- `openSettings()` and its alias `open()` wait for readiness and return a promise for the rendered settings application.

An integration that starts before the module can register a listener for the module-specific ready hook. Foundry passes the initialized API to the callback.

```js
Hooks.once("variant-encumbrance-dnd5e.ready", (api) => {
    console.log(api.getStatus());
});
```

## Remote calls

After `await api.whenReady`, use `api.socket` for named calls to other clients. The active service is also available at `game.modules.get(MODULE_ID).socket`. The built-in `getStatus` action returns the receiving client's status snapshot.

```js
const gmStatus = await api.socket.executeAsGM("getStatus", {}, { timeout: 5000 });
console.log(gmStatus);
```

- `executeAsGM(action, payload?, options?)` and `executeAsUser(action, userId, payload?, options?)` return a promise for one recipient's result. The GM call requires an active GM.
- `executeForUsers(action, userIds, payload?, options?)`, `executeForEveryone(action, payload?, options?)`, and `executeForOthers(action, payload?, options?)` return a promise for a map keyed by Foundry user, with a fulfilled or rejected result for each recipient.
- The payload defaults to `{}` and accepts a JSON object or array. Set `options.timeout` in milliseconds to limit how long the caller waits. Remote calls require Foundry's `QUERY_USER` permission and the action's authorization.

See the [runtime guide](../runtime.md) for action registration and authorization, and the [socketlib migration guide](../socketlib-migration.md) for the optional `api.socket.compat` interface.

## Encumbrance, bulk and custom methods

Use the same API instance for all three systems. The [development guide](../developing.md#variant-encumbrance-flags) explains the result fields, actor and item flags, [weight hook](../developing.md#item-weight-hook) and [DAE integration](../developing.md#dynamic-active-effects).

| Method                            | Arguments                                 | Result                                                                               |
| --------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------ |
| `calculateWeightOnActorFromId`    | `actorIdOrName`                           | Variant encumbrance data for the actor, or `undefined` when the actor is not found.  |
| `calculateWeightOnActorFromIdArr` | `...inAttributes`                         | Promise for the same result, with the actor identifier as the first argument.        |
| `calculateWeightOnTokenFromId`    | `tokenIdOrName`                           | Variant encumbrance data for the actor of the token selected on the canvas.          |
| `calculateWeightOnTokenFromIdArr` | `...inAttributes`                         | Promise for the same result, with the token identifier as the first argument.        |
| `calculateWeightOnActor`          | `actor`                                   | Variant encumbrance data for the actor and its physical inventory items.             |
| `calculateWeightOnActorArr`       | `...inAttributes`                         | Promise for the same result, with the actor or its identifier as the first argument. |
| `calculateWeightOnActorWithItems` | `actor`, `items`, `ignoreCurrency = true` | Variant encumbrance data calculated with an explicit item collection.                |
| `calculateBulkOnActorFromId`      | `actorIdOrName`                           | Bulk encumbrance data for the actor.                                                 |
| `calculateBulkOnTokenFromId`      | `tokenIdOrName`                           | Bulk encumbrance data for the actor of the token selected on the canvas.             |
| `calculateBulkOnActor`            | `actor`                                   | Bulk encumbrance data for the actor and its physical inventory items.                |
| `calculateBulkOnActorWithItems`   | `actor`, `items`, `ignoreCurrency = true` | Bulk encumbrance data calculated with an explicit item collection.                   |
| `calculateCustomOnActorFromId`    | `actorIdOrName`                           | Custom encumbrance data for the actor.                                               |
| `calculateCustomOnTokenFromId`    | `tokenIdOrName`                           | Custom encumbrance data for the actor of the token selected on the canvas.           |
| `calculateCustomOnActor`          | `actor`                                   | Custom encumbrance data for the actor and its physical inventory items.              |
| `calculateCustomOnActorWithItems` | `actor`, `items`, `ignoreCurrency = true` | Custom encumbrance data calculated with an explicit item collection.                 |
| `calculateWeightOnItem`           | `item`                                    | The weight contribution of a single item.                                            |
| `calculateBulkOnItem`             | `item`                                    | The bulk contribution of a single item.                                              |
| `convertLbToBulk`                 | `weight`, `item`                          | The bulk category for a weight in pounds.                                            |

The `...Arr` variants accept the same arguments as a positional array and are used by the remote actions: `calculateBulkOnActorFromIdArr`, `calculateBulkOnTokenFromIdArr`, `calculateBulkOnActorArr`, `calculateCustomOnActorFromIdArr`, `calculateCustomOnTokenFromIdArr` and `calculateCustomOnActorArr` mirror the weight ones.

```js
const api = game.modules.get("variant-encumbrance-dnd5e").api;
await api.whenReady;

const encumbrance = api.calculateWeightOnActorFromId("Mira Ashford");
console.log(encumbrance);

const actor = game.actors.getName("Mira Ashford");
if (actor) {
    const weight = api.calculateWeightOnActor(actor);
    const bulk = api.calculateBulkOnActor(actor);
    const custom = api.calculateCustomOnActor(actor);
    console.log(weight?.encumbranceTier, bulk?.inventorySlot, custom?.thresholds, custom?.base);
}
```

The custom methods measure the load with the Standard or Bulk base chosen in the Custom system rules and evaluate the custom thresholds, so their result carries `thresholds`, the full list of threshold values, and `base`, the system the custom rules extend, in addition to the weight fields.

The physical item types counted by these methods are `weapon`, `equipment`, `consumable`, `tool`, `backpack`, `loot` and `container`.

## Extending this page

Keep this page as the public API reference of the module. When a method or remote action is exposed, document its name, arguments, result, readiness and permission requirements, and a working example.
