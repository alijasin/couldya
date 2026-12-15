import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

// Both Vite builds embed this source fingerprint. The report also identifies
// the exact bytes of the standalone SDK that ran the fixtures.
export function runnerBuild() {
  return JSON.stringify(runnerDigest());
}

export function runnerDigest() {
  const hash = createHash("sha256");
  const files = ["package-lock.json", "vite.sdk.ts", "vite.config.ts"];
  for (const dir of ["packages/engine", "packages/protocol", "packages/sdk"]) {
    for (const file of readdirSync(dir).sort()) {
      if (file.endsWith(".ts")) files.push(dir + "/" + file);
    }
  }
  for (const file of files) {
    hash.update(JSON.stringify([file, readFileSync(file, "utf8")]));
  }
  return hash.digest("hex");
}
