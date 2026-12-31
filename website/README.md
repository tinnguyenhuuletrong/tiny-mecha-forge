# The website

[Docusaurus 3](https://docusaurus.io). The pages are the Markdown files in [`../docs`](../docs). This folder has only the settings, the look and the landing page ([`src/pages/index.tsx`](src/pages/index.tsx)).

From the project root:

```bash
bun run site
```

It opens http://localhost:3000 and reloads when you edit `docs/`. Search works only in the real build:

```bash
cd website && BASE_URL=/ bun run build && BASE_URL=/ bun run serve
```

```text
   docs/*.md ----------+
   docs/assets --------+--> docusaurus build --> website/build --> GitHub Pages
   the hangar and -----+                                           on every push to main
   the arena (dev.ts)
```

- A new page must be added to [`sidebars.ts`](sidebars.ts).
- The build fails on a broken link.
- The first time on GitHub: Settings, Pages, Source: "GitHub Actions".
