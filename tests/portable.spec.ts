import { test, expect } from "@playwright/test";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

test("the advertised MCP archive installs without a checkout and works offline", async ({
  request,
}) => {
  const index = await request.get("/api/v1/discovery.json");
  const { links } = await index.json();
  const archive = await (
    await request.get(new URL(links.mcp, index.url()).href)
  ).body();
  const checksum = await (
    await request.get(new URL(links.mcp + ".sha256", index.url()).href)
  ).text();
  expect(checksum.split(" ")[0]).toBe(
    createHash("sha256").update(archive).digest("hex"),
  );
  const skill = await (
    await request.get(new URL(links.skill, index.url()).href)
  ).text();
  expect(skill).toContain("name: onlyfuncs");
  const prefix = mkdtempSync(join(tmpdir(), "onlyfuncs clean "));
  try {
    const pkg = resolve("dist/api/v1/onlyfuncs-mcp.tgz");
    expect(readFileSync(pkg).equals(archive)).toBe(true);
    execFileSync(
      process.execPath,
      [
        process.env.npm_execpath!,
        "install",
        "--offline",
        "--global",
        "--prefix",
        prefix,
        "--cache",
        join(prefix, "cache"),
        "--ignore-scripts",
        "--no-audit",
        "--no-fund",
        pkg,
      ],
      { cwd: prefix, timeout: 12000 },
    );
    const win = process.platform === "win32";
    const root = join(
      prefix,
      win ? "" : "lib",
      "node_modules",
      "onlyfuncs-mcp",
    );
    expect(readFileSync(join(root, "SKILL.md"), "utf8")).toBe(skill);
    const shim = join(prefix, win ? "onlyfuncs-mcp.cmd" : "bin/onlyfuncs-mcp");
    expect(existsSync(shim)).toBe(true);
    const config = JSON.parse(
      execFileSync(
        win ? process.execPath : shim,
        [...(win ? [join(root, "apps/mcp/server.mjs")] : []), "--config"],
        { cwd: prefix, encoding: "utf8" },
      ),
    ).mcpServers.onlyfuncs;
    expect(config.args).toEqual([join(root, "apps/mcp/server.mjs")]);
    expect(
      spawnSync(config.command, [...config.args, "--allow-run"], {
        cwd: prefix,
        timeout: 3000,
      }).status,
    ).toBe(1);
    const client = new Client({ name: "fresh", version: "1.0.0" });
    const transport = new StdioClientTransport({
      ...config,
      cwd: prefix,
      args: [
        "--import",
        pathToFileURL(resolve("tests/no-network.mjs")).href,
        ...config.args,
      ],
      stderr: "pipe",
    });
    let logs = "";
    transport.stderr?.on("data", (chunk) => (logs += chunk));
    try {
      await client.connect(transport);
      expect(
        (await client.listTools()).tools.map((t) => t.name).sort(),
      ).toEqual([
        "add_choice",
        "create_function",
        "create_image_link",
        "inspect",
        "search",
      ]);
      const found = await client.callTool({
        name: "search",
        arguments: { mode: "task", query: "make a picture 300x300" },
      });
      expect(found.structuredContent).toMatchObject({
        images: [{ id: "image-converter" }],
        runEnabled: false,
      });
      const info = await client.callTool({
        name: "inspect",
        arguments: { id: "image-converter" },
      });
      expect(info.structuredContent).toMatchObject({
        quality: { status: "passed" },
        runEnabled: false,
      });
      const result = await client.callTool({
        name: "create_image_link",
        arguments: { format: "jpeg", limitKB: 175 },
      });
      expect(result.structuredContent).toMatchObject({
        url: "https://onlyfuncs.com/#/image/v1/jpeg/175",
      });
    } finally {
      await client.close();
      expect(logs).not.toContain("Unexpected network access");
    }
  } finally {
    rmSync(prefix, { recursive: true, force: true });
  }
});
