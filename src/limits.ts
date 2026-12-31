// How far a design may go before a check speaks.
// The comments become the table in docs/how-it-works/loop.md, by `bun run docs`.
export const LIMITS = {
  triangles: 30000, // triangles in a mech, with its gear
  refit: 42000, // triangles in a mech with parts of other mechs
  module: 8000, // triangles in a weapon, a pack or another module
  solids: 260, // solids in a mech
  mesh: 4000, // triangles in one free shape
  headShare: [0.28, 0.45], // share of the height that is head: this is what makes it chibi
  reach: 75, // u from the middle, for armour. Past it, it leaves the camera
  slack: 1, // u that a part may stick out of its room before anybody complains
  clip: 4.5, // u that two parts may cut into each other in a move. Real model robots rub a little too
  pass: 7, // u that two parts may pass through each other in the middle of a fold
  sunk: 0.2, // share of a part that must show outside the body in a form, such as the gun of a tank
  neck: 4, // u of air between the head and the body when the robot stands still. More, and the head floats
  turn: 1.5, // u that the hull of a tank may be higher than the underside of its turret. More, and they cut each other when the turret turns
  loose: 1.5, // u that armour may be away from everything else in a fold. More looks thrown, not hinged
  flat: 3.5, // u that a side of a folded creature may be off its mould, in or out
  fit: 80, // percent of each side of a folded creature that must be as flat as that
  packed: 0.12, // share of a bone of a folded creature that shows: with less it is packed inside, and none of it should show
  tip: 8, // u that a thin thing may stand out of the outline of the mould
  outline: 0.05, // share of a side of a folded creature that may be a hole or a lump in its outline
  mould: 5, // solids in a mould: it is the plain drawing of a thing, not a copy of the creature
  mouldMesh: 2000, // triangles in a mould
  fold: 6, // u that the joints of a creature move in a fold, in the middle. With less it has not become another thing
  thrown: 4, // u that a part of a creature may be away from everything else in a fold
  stuck: 0.05, // share of a shield that may sit inside other parts when the robot stands still
  mask: 0.35, // share of the eyes that a weapon may hide
};
