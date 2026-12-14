import { defineConfig } from "vite";

// One self-contained ES module for clients without a bundler or npm.
export default defineConfig({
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
