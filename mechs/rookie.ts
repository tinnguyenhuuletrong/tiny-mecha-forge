import { defineMech, polygon } from "../src/forge.ts";

// The first tank of a player in a game seen from above. It is plain on purpose: richer ones come later.
// Only some plates are `paint`, the colour of a side: the cap, the shoulder plates, the pack, the rings of the gun, the panels of the wings.
// A game changes that one colour and the armour stays, so two sides are easy to tell and he still has a look of his own.
// As a tank its turret (head, gun and pack) turns all the way round, so the hull is flat and lies lower than the turret.
export default defineMech({
  name: "rookie",
  title: "Rookie",
  concept:
    "A little battle tank that stands up: the turret with the star is his head, the hull is his chest, and the striped gun goes into his hand.",
  palette: {
    paint: "#0f74e6",
    armor: { color: "#66738a", finish: "matte" },
    slate: { color: "#434c5c", finish: "matte" },
    brass: { color: "#d8b272", finish: "matte" },
    white: { color: "#efeade", finish: "matte" },
    dark: { color: "#20242e", finish: "matte" },
    lamp: { color: "#ffe9a8", finish: "glow" },
    frame: { color: "#2c313c", finish: "frame" },
  },
  theme: { main: "armor", accent: "paint" },
  omitFrame: ["neck", "wingmount", "knee", "ankle", "footcore"],
  slots: {
    "hand.R": "striped-gun",
    "tank-gun": "striped-gun",
    "tank-wheel": "plain-track",
    "ship-gun": "nose-gun",
    "ship-wing": "star-wing",
    "ship-engine": "twin-tail",
  },
  mounts: {
    crest: false,
    "ship-wing": { pos: [0, 0, 11] },
    "ship-engine": { pos: [0, 16, 0] },
    "tank-gun": { pos: [0, 0, 22] },
    "tank-wheel": { pos: [0, 0, -14] },
  },
  modes: {
    // The starfighter of the game: the head sinks into the hull as its cockpit, the boots lie between the engines.
    ship: {
      nose: "head",
      bones: {
        head: { pos: [0, -4, 11], via: { pos: [0, 14, 0] } },
        back: { pos: [0, -6, 4], via: { pos: [0, 0, -8] } },
        "shoulder.L": { pos: [-8, -14, -4], rot: [0, 0, -90] },
        "upperArm.L": { pos: [-4, 2, 0] },
        "upperLeg.L": { pos: [-1, 10, 0] },
        "foot.L": { pos: [0, 6, 0], rot: [84, 0, 0] },
      },
    },
    tank: {
      bones: {
        hips: { pos: [0, -20, 8] },
        head: { pos: [0, -12, 15], via: { pos: [0, 0, 8] } },
        back: { pos: [0, 12, 31], via: { pos: [0, 18, 0] } },
        "shoulder.L": { pos: [-5, -8, 2], rot: [90, 0, 0] },
        "upperArm.L": { pos: [3, 0, 0] },
        "upperLeg.L": { pos: [-1, 14, 0] },
      },
    },
  },
  skill: { move: "call", title: "Air support" },
  effects: [
    { play: "air-support", on: ["call"], bone: "root", at: [0, 74, -14], toward: [0, 1, 0] },
    { play: "dust", on: "land" },
    { play: "roll-out", on: ["to-ship@leap", "from-ship@leap", "to-tank@leap", "from-tank@leap"], toward: [0, 1, 0] },
    { play: "lock-in", on: ["to-ship@land", "from-ship@land", "to-tank@land", "from-tank@land"], bone: "chest" },
    { play: "jet", on: ["boost"], bone: "lowerLeg.L", at: [0.5, -11, -9], toward: [0, -1, -0.5], mirror: true },
    { play: "tank-exhaust", on: ["tank", "tank-drive", "tank-turn", "tank-fire"], bone: "back", at: [0, 0, -12], toward: [0, 0.6, -1], size: 0.6 },
  ],
  parts: [
    // The head is a turret: eight sides, a dark slot for the eyes, a star on the lid.
    {
      name: "turret",
      bone: "head",
      shape: "loft",
      color: "armor",
      corner: 0.28,
      rings: [
        { y: 0, w: 32, d: 32 },
        { y: 6, w: 38, d: 38 },
        { y: 17, w: 35.6, d: 35.6 },
      ],
    },
    // The cap has the colour of his side: it is what one sees of him from above.
    {
      name: "cap",
      bone: "head",
      shape: "loft",
      color: "paint",
      corner: 0.28,
      rings: [
        { y: 17, w: 37, d: 37 },
        { y: 20.4, w: 36, d: 36 },
        { y: 28, w: 26, d: 26, z: -1 },
      ],
    },
    // The neck: as a tank it is the ring on which the turret turns, as a robot it is in his chest.
    { name: "neck", bone: "head", shape: "cyl", color: "dark", r: 9.4, h: 6.5, sides: 16, pos: [0, -2.4, 0] },
    // As a tank he carries the gun on his chin, clear of the hull.
    { name: "chin", bone: "head", shape: "box", color: "dark", size: [10, 3, 9], chamfer: 0.8, pos: [0, 1.6, 20] },
    { name: "eyeslot", bone: "head", shape: "box", color: "dark", size: [25, 8, 4], chamfer: 1.4, pos: [0, 14, 17.4] },
    { name: "eye", bone: "head", shape: "box", color: "lamp", size: [6, 4.4, 2], chamfer: 1, pos: [6.4, 14, 19.4], mirror: true },
    { name: "lid", bone: "head", shape: "cyl", color: "brass", r: 11, h: 2, sides: 16, pos: [0, 28.4, -1] },
    { name: "lidtop", bone: "head", shape: "cyl", color: "dark", r: 9.4, h: 2, sides: 16, pos: [0, 29.2, -1] },
    {
      name: "star",
      bone: "head",
      shape: "plate",
      color: "white",
      outline: polygon(5, 8.4, 0.45),
      depth: 1.6,
      bevel: 0.2,
      pos: [0, 30.4, -1],
      rot: [-90, 180, 0],
    },
    { name: "antenna", bone: "head", shape: "cyl", color: "dark", r: 0.7, h: 18, sides: 6, pos: [12, 29, -10], rot: [-8, 0, 0], side: "only" },
    { name: "antennatip", bone: "head", shape: "ball", color: "white", size: [3, 3, 3], pos: [12, 38, -11.3], side: "only" },

    // The chest is the hull: one white bar and two headlights.
    {
      name: "hull",
      bone: "chest",
      shape: "loft",
      color: "armor",
      corner: 0.2,
      rings: [
        { y: 0, w: 25, d: 17 },
        { y: 8, w: 33, d: 22 },
        { y: 18, w: 31, d: 20 },
      ],
    },
    { name: "bar", bone: "chest", shape: "box", color: "brass", size: [13, 3.4, 2.4], chamfer: 0.6, pos: [0, 9, 10.8] },
    { name: "headlight", bone: "chest", shape: "box", color: "dark", size: [6, 6, 3], chamfer: 1, pos: [11, 9, 10], mirror: true },
    { name: "headlamp", bone: "chest", shape: "box", color: "lamp", size: [4, 4, 1.4], chamfer: 0.6, pos: [11, 9, 11.6], mirror: true },

    { name: "fender", bone: "shoulder.L", shape: "box", color: "armor", size: [17, 15, 23], taper: [0.86, 0.9], chamfer: 2.4, pos: [9.5, 0, 0] },
    { name: "fenderband", bone: "shoulder.L", shape: "box", color: "brass", size: [17.8, 3, 23.8], chamfer: 1, pos: [9.5, -5, 0] },
    // On each shoulder a plate of the side, framed by the armour.
    { name: "badge", bone: "shoulder.L", shape: "box", color: "paint", size: [5, 11, 15], taper: [0.8, 0.86], chamfer: 0, pos: [15.8, 0.4, 0] },
    { name: "epaulet", bone: "shoulder.L", shape: "box", color: "paint", size: [9.6, 3, 14], chamfer: 0, pos: [9.5, 7.2, 0] },
    { name: "gauntlet", bone: "foreArm.L", shape: "box", color: "armor", size: [13, 13, 14], taper: [0.86, 0.86], chamfer: 2, pos: [0, -6.4, 0] },

    // Hips and legs are darker: from above they are the hull under a bright turret.
    { name: "belt", bone: "hips", shape: "box", color: "dark", size: [20, 7, 15], chamfer: 1.6, pos: [0, 1, 0] },
    { name: "codplate", bone: "hips", shape: "box", color: "brass", size: [8, 10, 14], taper: [1.4, 1], chamfer: 1.4, pos: [0, -3, 1] },
    { name: "apron", bone: "skirtF.L", shape: "box", color: "armor", size: [11, 12, 3], chamfer: 0.9, pos: [0.5, -4, 1.4] },
    { name: "rump", bone: "skirtB", shape: "box", color: "slate", size: [20, 12, 3], chamfer: 0.9, pos: [0, -4, -1.4] },
    { name: "thigh", bone: "upperLeg.L", shape: "box", color: "dark", size: [12, 10, 13], chamfer: 2, pos: [0.5, -7, 0] },
    { name: "shin", bone: "lowerLeg.L", shape: "box", color: "slate", size: [16.6, 15, 17], taper: [0.84, 0.84], chamfer: 2.2, pos: [0.5, -6.6, 0] },
    { name: "boot", bone: "foot.L", shape: "box", color: "armor", size: [17.4, 8.4, 25], taper: [0.86, 0.7], chamfer: 1.8, pos: [0.5, -3.8, 2.4] },
    { name: "toecap", bone: "foot.L", shape: "box", color: "brass", size: [13, 2.4, 3], chamfer: 0, pos: [0.5, -1.2, 12.4], rot: [20, 0, 0] },

    { name: "engine", bone: "back", shape: "box", color: "paint", size: [26, 15, 12], chamfer: 2, pos: [0, 0, -5] },
    {
      name: "louvre",
      bone: "back",
      shape: "box",
      color: "dark",
      size: [16, 2, 2],
      chamfer: 0.4,
      pos: [0, -3.6, -11],
      copies: { n: 3, step: [0, 3.6, 0] },
    },
  ],
});
