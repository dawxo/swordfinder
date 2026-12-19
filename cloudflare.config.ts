import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "swordfinder",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-12-15",
    previewUrls: false,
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
      GEMINI_API_KEY: bindings.secret(),
      WORDS_RATE_LIMITER: bindings.rateLimit({
        namespace: "1001",
        simple: {
          limit: 20,
          period: 60,
        },
      }),
    },
  },
});
