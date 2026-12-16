// Builds the three desktop windows (bar, review, overlay) as classic scripts,
// because Electron loads them from file:// where ES modules are blocked.
// scripts/build-desktop.mjs runs this config once per window.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const desktopDir = here("./desktop");
const outDir = here("../desktop/app/ui");
const openskyI18n = here("../desktop/app/i18n.js");

// desktop/app/i18n.js is a plain script that the engine also uses. Expose its
// functions as ES exports here so the dictionary is imported, never retyped.
function openskyDictionary(): Plugin {
  return {
    name: "spotter-opensky-dictionary",
    enforce: "pre",
    load(id) {
      if (id !== openskyI18n) return null;
      // The guard for CommonJS is dead code in the window; drop it so Rolldown
      // does not treat the file as a CommonJS module.
      const source = readFileSync(id, "utf8").replace(/if \(typeof module !== "undefined"\)\s*module\.exports = \{[^}]*\};?/, "");
      return (
        source +
        "\nexport { language, translate, translateDocument };\n"
      );
    },
  };
}

// Windows load the built HTML from file://, so the entry must be a classic
// deferred script with no crossorigin attribute.
function classicWindowHtml(): Plugin {
  return {
    name: "spotter-classic-html",
    apply: "build",
    enforce: "post",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        return html
          .replace(/<script type="module" crossorigin src=/g, "<script defer src=")
          .replace(/<script type="module" src=/g, "<script defer src=")
          .replace(/ crossorigin(?=[ >])/g, "");
      },
    },
  };
}

export default defineConfig(() => {
  const name = process.env.SPOTTER_WINDOW ?? "bar";
  return {
    root: desktopDir,
    base: "./",
    plugins: [react(), tailwindcss(), openskyDictionary(), classicWindowHtml()],
    resolve: {
      alias: { "@": here("./src") },
    },
    server: { port: 5410, strictPort: true, host: "127.0.0.1" },
    build: {
      outDir,
      emptyOutDir: false,
      modulePreload: false,
      // Inlined data: URLs break the CSP (no data: scripts), so every asset is a file.
      assetsInlineLimit: 0,
      cssCodeSplit: false,
      rollupOptions: {
        input: resolve(desktopDir, `${name}.html`),
        output: {
          format: "iife",
          assetFileNames: "assets/[name]-[hash][extname]",
          entryFileNames: "assets/[name]-[hash].js",
        },
      },
    },
  };
});
