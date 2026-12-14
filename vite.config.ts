import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { runnerBuild } from "./registry/runner-build.ts";
export default defineConfig({
  define: { __COULDYA_RUNNER_BUILD__: runnerBuild() },
  root: "apps/web",
  server: { port: 4177 },
  publicDir: "../../registry/generated",
  build: { outDir: "../../dist", emptyOutDir: true },
  plugins: [
    react(),
    {
      name: "production-policy",
      apply: "build",
      transformIndexHtml() {
        return [
          {
            tag: "meta",
            attrs: {
              "http-equiv": "Content-Security-Policy",
              content:
                "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' blob: data:; font-src 'self'; worker-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'",
            },
            injectTo: "head-prepend",
          },
        ];
      },
    },
  ],
  base: "./",
});
