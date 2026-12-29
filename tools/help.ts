// bun run help
console.log(`
  SEE
    bun run dev                               the hangar at http://localhost:5173, reloads when you save

  MAKE
    bun run new mech <name>                   a plain block on every bone, ready to reshape
    bun run new module <name> <slot> <S|M|L>  gun, blade, arm (shield), shoulder, back... of the right size
    bun run new loadout <name> <mech>         a refit of a mech

  CHECK                                       (in this order)
    bun check                                 types: wrong bone, slot, key or colour
    bun run inspect <name>                    the built thing: floats, clashes, too big, hidden
    bun run shot <name> turn head motion      pictures in out/<name>/. Then LOOK at them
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

  slots:  gun blade arm shoulder back hip shin crest drone
  shapes: box loft plate cyl lathe ball ring tube, and free: any mesh you make
`);
