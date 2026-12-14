import { defineConfig } from "vite";
import { runnerBuild } from "./registry/runner-build.ts";

// One self-contained ES module for clients without a bundler or npm.
export default defineConfig({
  define: { __COULDYA_RUNNER_BUILD__: runnerBuild() },
  publicDir: false,
  build: {
    outDir: "registry/generated/api/v1",
    lib: {
      entry: "packages/sdk/index.ts",
      formats: ["es"],
      fileName: () => "sdk.js",
    },
  },
});
