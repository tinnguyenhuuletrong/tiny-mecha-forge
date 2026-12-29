# Blueprint reference

Units are **u**: soles at 0, top of the head near 100. **+Y up, +Z forward, +X the mech's own LEFT.** Angles in degrees. Every bone rests unrotated, so `pos` is simply the distance from the joint, in the same directions on every bone.

```json
{
  "name": "kestrel", "title": "Kestrel", "concept": "One sentence.", "attack": "shoot",
  "palette": { "teal": "#1c7c86", "steel": { "color": "#8b98a3", "finish": "metal" } },
  "omitFrame": ["neck"],
  "parts": [ { "name": "cap", "bone": "head", "shape": "box", "size": [32, 28, 30], "pos": [0, 15, 0], "color": "teal" } ],
  "gear": [ { "name": "rifle", "hold": "gun", "bone": "hand.R", "parts": [ ] } ]
}
```

`attack` is a hint for the game: the clip that suits the weapon (`shoot` or `slash`). Finishes: `armor` (default, semi-gloss), `matte`, `frame`, `metal`, `glow`. The palette always has `frame`; redefine it to change the inner frame. Keep one part per line.

## Bones

World position of each joint, and the armour that usually sits there (size w × h × d, centred near the given bone-local `pos`).

| Bone | Joint | Usual armour |
|---|---|---|
| `head` | 0, 63, 0 | helmet 32-38 × 30-36 × 30-38 at 0, 15, 0; face at z +14 to +18 |
| `chest` | 0, 43, 0 | 26-32 × 16-19 × 17-23 at 0, 9, 0. Shoulders begin at x = 16 |
| `back` | 0, 54, -10 | pack 15-24 × 14 × 8-11 at 0, -3, -4 |
| `wing.L` | 7, 58, -14 | wings, binders, tanks. Spread by `boost`, `jump`, `slash` |
| `shoulder.L` | 18, 57, 0 | pauldron 13-20 × 12-18 × 16-20 at 8, 0, 0. Follows a third of the arm's swing |
| `upperArm.L` | 21, 56, 0 | usually hidden by the pauldron |
| `foreArm.L` | 22, 45, 0 | gauntlet 10-13 × 11 × 11-14 at 0, -6, 0 |
| `hand.L` | 22, 33, 0 | fist is in the frame; add a cuff or knuckle guard |
| `shield.L` | 29, 38, 0 | mount for shields. Stays upright in `guard` |
| `hips` | 0, 36, 0 | belt, crotch plate 8 × 8 × 13 |
| `skirtF.L` | 6, 38, 7 | front skirt 10-12 × 11-14 × 2.5, hanging from the joint. Lifted by the thigh |
| `skirtS.L` | 13, 38, 0 | side skirt 2.5-4.5 × 11-14 × 11-14 at 2, -4, 0 |
| `skirtB` | 0, 38, -8 | rear skirt 18-22 × 11-14 × 2.5, one piece across |
| `upperLeg.L` | 9, 35, 0 | thigh 10-14 × 10 × 11-15 at 0.5, -7, 0 |
| `lowerLeg.L` | 10, 22, 0 | shin 12-16 × 13 × 13-16 at 0, -6.5, 0; knee cap at 0, 1, 6.5 |
| `foot.L` | 10, 8, 0 | boot 14-18 × 7 × 22-27 at 0.5, -4.5, 2.5. Sole at y = **-8** |

`.R` bones exist too. Use them only for a part that must be on the right alone.

## Every part

| Key | Meaning |
|---|---|
| `name` | Unique and plain: the checker talks about parts by name |
| `bone`, `shape`, `color` | Required. `color` is a palette key |
| `pos`, `rot` | From the joint; `rot` is turned about x, then y, then z of the part's own axes |
| (on a `.L` bone) | Copied to `.R` by itself. `"side": "only"` stops that |
| `mirror: true` | Also copies across x = 0 of the same bone: eyes, cheeks, twin nozzles |
| `copies` | `{ "n": 4, "step": [x,y,z], "turn": [x,y,z], "scale": 0.94, "orbit": [0, 45, 0] }`. `turn` spins each copy in place, `orbit` carries it round the joint: battlements, bolts, vents, feathers |
| `inset` | On `box` and `plate`: a raised panel in a second colour, `{ "color": "cream", "margin": 2, "lift": 0.35, "face": "front" }`. Faces: front, back, and for boxes left, right, top. The cheapest good detail there is |
| `note` | Ignored. Write why, for the next reader |

## Shapes

All are centred on `pos` unless said otherwise.

| Shape | Keys | Use for |
|---|---|---|
| `box` | `size` [w,h,d], `chamfer`, `taper` [x,z] scale of the TOP face, `shear` [x,z] slide of the top face | Most armour. `taper` [0.8, 0.7] makes a boot, [1.1, 1] a chest |
| `loft` | `rings` [{y, w, d, x?, z?, corner?}] bottom to top, `corner` 0-0.5 | Helmets, chests, shins, beaks: anything whose section changes. y is from the joint, not centred |
| `plate` | `outline` [[x,y]...] seen from the front, `depth`, `bevel`, `bend` degrees wrapped round the body | Skirts, fins, feathers, shields, blades, emblems |
| `cyl` | `r` bottom, `r2` top, `h`, `axis` x/y/z, `sides`, `bevel` | Barrels, joints, towers, cones. `sides` 6-8 gives nuts and roofs |
| `lathe` | `profile` [[radius, along]...] from low to high, `axis`, `sides` | Nozzles, tanks, bells |
| `ball` | `size` [w,h,d], `cut` 0-1 taken off the bottom | Domes, lamps, eyes. 0.5 is a dome |
| `ring` | `r`, `thick`, `axis` it faces, `arc` degrees | Rims, handles, bands |
| `tube` | `path` [[x,y,z]...], `r`, `ribs` | Hoses, cables, antennae |

Outlines must not cross themselves. Either direction round is fine.

## Gear

Held things are drawn in their own space: **+Z is the muzzle, blade tip or shield face, +Y up, the origin is the grip.** The mount turns them.

| `hold` | `bone` | How it sits |
|---|---|---|
| `gun` | `hand.R` or `hand.L` | Barrel along the forearm. Handle at the origin, body at y = +5. Reach up to z = 38 |
| `blade` | `hand.R` or `hand.L` | Across the fist: forward when the arm hangs, upright when raised. The striking edge faces -Y. Swords, axes, hammers, lances |
| `shield` | `shield.L` or `shield.R` | Outside of the forearm. Up to about 32 wide × 48 tall, plate near z = 3, plus a strap block at z = -0.5 |

The clips `slash` and `shoot` use the right hand and `guard` the left arm, so weapon right, shield left. Gear parts have no `bone` and never mirror to the other hand.

## Limits

30,000 triangles, 260 solids, nothing but gear beyond 75u from the middle. `check` also samples every clip and reports solids that cut more than 3.5u into head, chest, legs, the other arm or the floor.

## The clips

`idle` `walk` `run` `boost` `guard` loop. `jump` `slash` `shoot` `hit` `shutdown` `victory` play once. All stay in place. In the GLB, the top node's extras hold `clips.<name>`: `loop`, `speed` in m/s (move the mech this fast in `walk` and `run` and the feet do not slide) and `hit`, the second at which `slash` or `shoot` lands. Models are 2m tall, facing +Z.
