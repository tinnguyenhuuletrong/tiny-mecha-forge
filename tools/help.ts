// bun run help
console.log(`
  FIRST
    bun run setup                             once: makes the pictures work

  SEE
    bun run dev                               the hangar at http://localhost:5173, reloads when you save

  MAKE
    bun run new mech <name>                   a plain block on every bone, ready to reshape
    bun run new module <name> <slot> <S|M|L>  gun, blade, arm (shield), shoulder, back... of the right size
    bun run new loadout <name> <mech>         a refit of a mech

  CHECK                                       (in this order)
    bun check                                 types: wrong bone, slot, key or colour
    bun run inspect <name>                    the built thing: floats, clashes, too big, hidden
    bun run shot <name>                       one sheet to judge it by, in out/<name>/review.png. Then LOOK at it
    bun run verify                            everything, for every design. Run it before a commit

  USE
    bun run export <name> --one               game GLB: one mesh, low poly, 3 levels of detail
    bun run export <name> --parts             game GLB: the same, but the parts still break off
    bun run export <name>                     the full model, for Blender
    bun run build                             the hangar as one file, dist/index.html

  DOCS
    bun run site                              this project's website at http://localhost:3000
    bun run docs                              the gallery page and its pictures
    bun run film [name]                       the short films (needs ffmpeg)
    bun run log <agent.jsonl>                 what an agent did: time, tokens, and which messages came back

  sheets: review turn clay silhouette head motion mode break sockets game close:<bone> strip:<clip>
          on:<mech> paints a module in a mech's colours; without:<slot> leaves a slot empty
  slots:  gun blade staff (all three go in the hand) arm shoulder back hip shin crest drone
          for a ship: ship-gun ship-side-gun ship-wing ship-engine   for a tank: tank-gun tank-wheel tank-top-gun tank-plate
  shapes: box loft plate cyl lathe ball ring tube, and free: any mesh you make
`);
