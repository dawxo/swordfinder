import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "swordfinder",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-12-15",
    observability: {
      enabled: true,
    },
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
    env: {
      GEMINI_MODEL: bindings.text("gemini-3.5-flash-lite"),
      GEMINI_THINKING_LEVEL: bindings.text("minimal"),
    },
  },
});
