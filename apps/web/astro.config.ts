import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import nimbus, {
  defineConfig as defineNimbusConfig,
} from "@cloudflare/nimbus-docs";
import { tableScroll } from "@cloudflare/nimbus-docs/markdown";

const nimbusConfig = defineNimbusConfig({
  // CHANGE_ME: your site's canonical origin (no trailing slash). Drives
  // canonical URLs, absolute OG image URLs, robots.txt, sitemap, and the
  // links in /llms.txt — leaving the placeholder breaks all of them.
  site: "https://docs.nosebridge.dev",
  // CHANGE_ME: your project's name — used for <title>, the home H1, and OG.
  title: "Nosebridge",
  // CHANGE_ME: a one-line description of your docs — used for meta + OG.
  description:
    "Expo and React Native bridge for the Meta Wearables Device Access Toolkit",
  locale: "en",
  // CHANGE_ME: your repository — shown as the GitHub link in the header.
  github: "https://github.com/Docutiv-Inc/nosebridge",
  // "Edit this page" links. `{path}` is the page's path in this app.
  editPattern: "https://github.com/Docutiv-Inc/nosebridge/edit/main/apps/web/{path}",
  socialImageAlt: "Nosebridge documentation",
  // One group per folder of src/content/docs, in reading order. Pages inside a
  // group are sorted by their `sidebar.order` frontmatter.
  sidebar: {
    items: [
      "index",
      "why-nosebridge",
      { label: "Get started", autogenerate: { directory: "get-started" }, icon: "ph:rocket-launch" },
      { label: "Guides", autogenerate: { directory: "guides" }, icon: "ph:book-open" },
      { label: "Experimental", autogenerate: { directory: "experimental" }, icon: "ph:flask" },
      { label: "Reference", autogenerate: { directory: "reference" }, icon: "ph:code" },
      "example-app",
    ],
  },
});

export default defineConfig({
  // nimbus:adapter
  output: "static",
  // Tailwind v4 via its Vite plugin (the integration Astro recommends for
  // Tailwind v4 — replaces the PostCSS plugin, which doesn't build under
  // Astro 7's Vite 8 bundler).
  vite: {
    plugins: [tailwindcss()],
  },
  // Hover-prefetch link targets so full-page navigations feel instant without
  // a client-side router.
  prefetch: {
    prefetchAll: true,
    defaultStrategy: "hover",
  },
  integrations: [
    nimbus(nimbusConfig, {
      // Authoring rules are opt-in by design — your repo, your taste. The
      // two below are the load-bearing pair: frontmatter has to validate
      // against the content schema for the page to render properly, and
      // broken internal links are 404s for your readers. Add the others
      // (heading hierarchy, code-block language, style, etc.) when you're
      // ready to enforce them — see `nimbus-docs lint --help`.
      rules: {
        "nimbus/frontmatter-shape": "error",
        "nimbus/internal-link": "error",
      },
      markdown: {
        // Wrap wide tables so they scroll instead of overflowing the page
        // (styled by `.nb-table-scroll` in src/styles/prose.css).
        hastPlugins: [tableScroll()],
        // `## Install {#install}` gives a heading a fixed id. A heading that
        // ends in other `{…}` text, such as `{account_id}` in a .md file, is
        // read as attributes too; remove this to keep it as text.
        features: { headingAttributes: true },
      },
    }),
  ],
});
