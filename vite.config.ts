// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// GitHub Pages only serves static files, so the GitHub workflow sets GITHUB_PAGES=true to
// build a single-page app. Every other build (Lovable, local) is unchanged.
const pages = process.env["GITHUB_PAGES"] === "true";

export default defineConfig(
  pages
    ? {
        nitro: false,
        vite: { base: process.env["BASE_PATH"] ?? "/" },
        tanstackStart: { spa: { enabled: true }, server: { entry: "server" } },
      }
    : {
        tanstackStart: {
          // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
          server: { entry: "server" },
        },
      },
);
