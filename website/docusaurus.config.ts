import type * as Preset from "@docusaurus/preset-classic";
import type { Config } from "@docusaurus/types";
import { themes as prismThemes } from "prism-react-renderer";

// Taken from the environment, so the site builds for any fork on GitHub Pages.
// GitHub Actions sets GITHUB_REPOSITORY ("owner/name"). On your machine: bun run site
const repo = process.env.GITHUB_REPOSITORY ?? "tinnguyenhuuletrong/tiny-mecha-forge";
const [owner = "", name = ""] = repo.split("/");
const repoUrl = `https://github.com/${repo}`;
const baseUrl = process.env.BASE_URL ?? `/${name}/`;

const groups = [
  { label: "Get started", to: "/docs/category/get-started" },
  { label: "Make", to: "/docs/category/make" },
  { label: "Moves and games", to: "/docs/category/moves-and-games" },
  { label: "The harness", to: "/docs/category/the-harness" },
  { label: "Reference", to: "/docs/category/reference" },
];

const config: Config = {
  title: "Tiny mecha forge",
  tagline: "An AI agent writes TypeScript. You get a small robot that walks, fights, breaks apart and turns into a ship.",
  favicon: "img/favicon.svg",

  url: `https://${owner}.github.io`,
  baseUrl,
  organizationName: owner,
  projectName: name,
  trailingSlash: false,

  onBrokenLinks: "throw",
  onBrokenAnchors: "throw",
  markdown: { format: "detect", hooks: { onBrokenMarkdownLinks: "throw", onBrokenMarkdownImages: "throw" } },
  // The films and pictures live with the docs; the landing page takes them from the site root.
  staticDirectories: ["static", "../docs/assets"],
  themes: [["@easyops-cn/docusaurus-search-local", { hashed: true, docsDir: "../docs", docsRouteBasePath: "/docs", indexBlog: false }]],

  presets: [
    [
      "classic",
      {
        docs: {
          path: "../docs",
          routeBasePath: "/docs",
          sidebarPath: "./sidebars.ts",
          editUrl: ({ docPath }) => `${repoUrl}/tree/main/docs/${docPath}`,
          showLastUpdateTime: true,
        },
        blog: false,
        theme: { customCss: "./src/css/custom.css" },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    image: "lineup.jpg",
    colorMode: { respectPrefersColorScheme: true },
    navbar: {
      title: "Tiny mecha forge",
      logo: { alt: "", src: "img/logo.svg" },
      items: [
        ...groups.map((g) => ({ ...g, position: "left" as const })),
        { href: `pathname://${baseUrl}arena/index.html`, label: "Arena", position: "right", target: "_self" },
        { href: `pathname://${baseUrl}play/index.html`, label: "Play", position: "right", target: "_self" },
        { href: repoUrl, position: "right", className: "navbar-github", "aria-label": "GitHub repository" },
      ],
    },
    footer: {
      style: "light",
      links: [
        { title: "Docs", items: groups },
        {
          title: "Project",
          items: [
            { label: "GitHub", href: repoUrl },
            { label: "Contributing", href: `${repoUrl}/blob/main/CONTRIBUTING.md` },
          ],
        },
      ],
      copyright: "A fan's learning project, not for sale. All robots are original designs. Made with Claude Code. MIT.",
    },
    prism: { theme: prismThemes.github, darkTheme: prismThemes.vsDark, additionalLanguages: ["bash", "json"] },
  } satisfies Preset.ThemeConfig,
};

export default config;
