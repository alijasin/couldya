import { build } from "vite";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import pkg from "../package.json" with { type: "json" };

// Pack only this build's checked artifacts. Never copy a checkout or npm settings.
const root = mkdtempSync(join(tmpdir(), "onlyfuncs-pack-"));
const api = "dist/api/v1";
const name = "onlyfuncs-mcp";
const entry = "apps/mcp/server.mjs";
const skill = "skills/onlyfuncs/SKILL.md";
try {
  await build({
    configFile: false,
    publicDir: false,
    define: { __ONLYFUNCS_PORTABLE__: "true" },
    ssr: { noExternal: true },
    build: {
      ssr: entry,
      outDir: root,
      emptyOutDir: false,
      target: "node24",
      license: { fileName: "NOTICE.md" },
      rolldownOptions: {
        external: ["@playwright/test", "/sdk.js"],
        output: {
          entryFileNames: entry,
          codeSplitting: false,
          banner: "#!/usr/bin/env node",
        },
      },
    },
  });
  const server = readFileSync(join(root, entry), "utf8");
  if (
    /\b(?:from\s*|import\s*\()["']@playwright/.test(server) ||
    server.includes("openOfflineBrowser")
  )
    throw Error("Browser runner in portable server");
  const index = JSON.parse(readFileSync(api + "/discovery.json", "utf8"));
  for (const file of [
    "LICENSE",
    "discovery.json",
    "sdk.js",
    "quality.json",
    ...index.tools.map((t) => t.manifest),
  ]) {
    const source = file === "LICENSE" ? file : join(api, file);
    const dest = join(root, source);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(source, dest);
  }
  copyFileSync(skill, join(root, "SKILL.md"));
  copyFileSync(skill, join(api, "SKILL.md"));
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify(
      {
        name,
        version: pkg.version,
        private: true,
        license: "MIT",
        type: "module",
        engines: { node: ">=24" },
        bin: { [name]: entry },
      },
      null,
      2,
    ),
  );
  const [artifact] = JSON.parse(
    execFileSync(
      process.execPath,
      [
        process.env.npm_execpath,
        "pack",
        "--json",
        "--ignore-scripts",
        "--offline",
      ],
      { cwd: root, encoding: "utf8" },
    ),
  );
  const file = join(api, name + ".tgz");
  const bytes = readFileSync(join(root, artifact.filename));
  writeFileSync(file, bytes);
  writeFileSync(
    file + ".sha256",
    createHash("sha256").update(bytes).digest("hex") + "  " + name + ".tgz\n",
  );
} finally {
  rmSync(root, { recursive: true, force: true });
}
