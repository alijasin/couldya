import { lstatSync, readFileSync } from "node:fs";
import { maxPackage, parsePackage } from "@couldya/protocol";
import { openOfflineBrowser } from "./offline-browser.mjs";

// Run from a trusted checkout. Read just the candidate JSON as inert data.
async function check(file) {
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.size > maxPackage) throw Error();
  const tool = parsePackage(
    new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(file)),
  );
  if (tool.recipe.kind !== "function") throw Error();
  const { browser, page } = await openOfflineBrowser(
    readFileSync(new URL("../dist/api/v1/sdk.js", import.meta.url)),
  );
  try {
    const report = await page.evaluate(async (tool) => {
      if (navigator.onLine) throw Error();
      const sdk = await import("/sdk.js");
      return sdk.checkFunction(tool);
    }, tool);
    const passed = report.checks.map((c) => c.passed);
    console.log(
      JSON.stringify({
        id: tool.id,
        manifestSha256: report.manifestSha256,
        authorChecks: passed,
      }),
    );
    if (!passed.every(Boolean)) process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

if (process.argv.length !== 3) {
  console.error("Usage: npm run check:contribution -- <package.couldya.json>");
  process.exitCode = 1;
} else {
  try {
    await check(process.argv[2]);
  } catch {
    console.error(
      "Check failed. Verify the 16 KB function package, local build and offline browser.",
    );
    process.exitCode = 1;
  }
}
