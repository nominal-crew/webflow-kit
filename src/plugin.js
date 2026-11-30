import { resolveOptions } from "./config.js";
import { createStagingSyncPlugin } from "./staging-sync.js";

function createConfigPlugin(options) {
  const isProduction = options.mode === "production";
  const isStagingSync = process.env.WEBFLOW_STAGING_SYNC === "1";

  return {
    name: "webflow-kit-config",
    config(_config, { command }) {
      if (command !== "build") {
        return { server: options.server };
      }

      // Regular (non-library) build: library mode inlines every asset referenced from CSS
      // (fonts, images) as base64, whatever its size. Here assets above `assets.inlineLimit`
      // are emitted next to the bundle with a hashed name, and `base: "./"` keeps their URLs
      // relative to bundle.css, so they resolve under any CDN prefix (staging / production).
      return {
        base: "./",
        build: {
          outDir: options.outDir,
          emptyOutDir: true,
          sourcemap: isStagingSync ? false : !isProduction,
          minify: isProduction ? "oxc" : false,
          assetsInlineLimit: options.assets.inlineLimit,
          // No modulepreload polyfill / preload helper in bundle.js: it is a single script.
          modulePreload: false,
          rollupOptions: {
            input: options.entry,
            preserveEntrySignatures: "exports-only",
            output: {
              format: "es",
              entryFileNames: options.assets.js,
              chunkFileNames: options.assets.chunks,
              assetFileNames: (assetInfo) => {
                const name = assetInfo.names?.[0] ?? assetInfo.name ?? "";

                if (name.endsWith(".css")) {
                  return options.assets.css;
                }

                return options.assets.files;
              },
            },
          },
        },
        server: options.server,
      };
    },
    configureServer() {
      if (options.server.open) {
        return;
      }

      if ((process.env.WEBFLOW_STAGING_URL || "").trim()) {
        return;
      }

      console.warn(
        "[webflow-kit] Set WEBFLOW_STAGING_URL to open Webflow staging on `pnpm dev`.",
      );
    },
  };
}

export function webflowKit(rawOptions = {}) {
  const options = resolveOptions(rawOptions);

  return [createConfigPlugin(options), createStagingSyncPlugin(options)];
}
