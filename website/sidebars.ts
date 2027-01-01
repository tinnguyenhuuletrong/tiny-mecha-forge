import type { SidebarsConfig } from "@docusaurus/plugin-content-docs";

// The one place that orders and names the pages. Every page in ../docs must be here.
const group = (label: string, slug: string, description: string, items: string[]) => ({
  type: "category" as const,
  label,
  collapsed: false,
  link: { type: "generated-index" as const, slug: `/category/${slug}`, description },
  items,
});

const sidebars: SidebarsConfig = {
  docs: [
    group("Get started", "get-started", "Tell your AI what to build. Or see it and break it first.", [
      "intro",
      "guides/make-with-ai",
      "getting-started/quickstart",
      "getting-started/concepts",
    ]),
    group("Make", "make", "A robot, a creature, a weapon, its fire and smoke, a mix of both, or a robot that becomes a ship or a tank.", [
      "guides/make-a-mech",
      "guides/make-a-creature",
      "guides/make-a-weapon",
      "guides/make-an-effect",
      "guides/refit",
      "guides/transform",
    ]),
    group("Moves and games", "moves-and-games", "Every animation, and how a game or a video uses them.", ["guides/moves", "guides/use-in-a-game"]),
    group("The harness", "the-harness", "What we put around the model: the tools, the reasons, and what the tests showed.", [
      "how-it-works/loop",
      "how-it-works/tools",
      "how-it-works/harness",
      "how-it-works/journey",
      "how-it-works/trials",
      "how-it-works/limits",
      "how-it-works/architecture",
    ]),
    group("Reference", "reference", "Every bone, shape, slot, key and design. The AI reads these pages too.", [
      "reference/blueprint",
      "reference/transform",
      "reference/effect",
      "reference/effect-engine",
      "reference/render-order",
      "reference/effect-experiments",
      "reference/genre",
      "reference/gallery",
    ]),
    "next",
  ],
};

export default sidebars;
