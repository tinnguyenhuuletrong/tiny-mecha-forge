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
    group("Guides", "guides", "One page for each thing you may want to do.", [
      "guides/make-a-mech",
      "guides/make-a-weapon",
      "guides/refit",
      "guides/transform",
      "guides/use-in-a-game",
    ]),
    group("How it works", "how-it-works", "What we put around the model, why, and what the tests showed.", [
      "how-it-works/loop",
      "how-it-works/journey",
      "how-it-works/harness",
      "how-it-works/trials",
      "how-it-works/architecture",
      "how-it-works/limits",
    ]),
    group("Reference", "reference", "Every bone, shape, slot, key and design. The AI reads these pages too.", [
      "reference/blueprint",
      "reference/transform",
      "reference/genre",
      "reference/gallery",
    ]),
    "next",
  ],
};

export default sidebars;
