---
title: Mix parts (refit)
description: Take one mech, borrow armour from others, plug in other weapons.
---

```bash
bun run new loadout beach-party kestrel
```

```ts
export default defineLoadout({
  name: "beach-party",
  title: "Beach Party",
  concept: "Kestrel on holiday, with the diver's round shoulders.",
  base: "kestrel",
  regions: { pauldron: "fathom", pack: "none" },
  slots: { "hand.R": "tide-scythe", crest: "dish" },
});
```

```text
   base: kestrel          regions                    slots
   +-----------+     +-------------------+     +---------------------+
   | all of it |  +  | shoulders: fathom |  +  | hand.R: tide-scythe |
   +-----------+     | pack: none        |     | crest: dish         |
                     +-------------------+     +---------------------+
```

- No side means both: `pauldron` is left and right. `pauldron.L` is only the left.
- `"none"` takes something away. A region without armour shows the bare frame.
- Borrowed armour keeps its own colours.
- Weapons sit on whatever armour is there. You do not move them.

Then check it. Two good robots do not make a good mix by themselves:

```bash
bun run inspect beach-party
```

You can also try mixes by hand in the hangar (`bun run dev`), in the **Crazy mix** tab, before you write one down. **Copy as file** there gives you the loadout. Nobody tested it: `inspect` is your test.

A refit that is in `loadouts/` and is clean is not a crazy mix any more. It is a set, and we check it like a mech.
