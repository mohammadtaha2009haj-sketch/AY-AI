import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "ay-ai-platform",
    entrypoint,
    compatibilityDate: "2026-12-19",
    assets: {
      runWorkerFirst: ["/api/*"],
      notFoundHandling: "single-page-application",
    },
    observability: { enabled: true },
    env: {
      ASSETS: bindings.assets(),
      AI: bindings.ai({ dev: { remote: true } }),
      DB: bindings.d1({ id: "59566236-21fe-46e3-95fd-da7e841da79b", name: "ay-ai-db" }),
    },
  },
});
