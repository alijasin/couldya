import { chromium } from "@playwright/test";

// Intercept both resources in memory. No server listens on localhost.
export async function openOfflineBrowser(sdk) {
  const channel =
    process.env.BROWSER_CHANNEL ||
    (process.platform === "win32" ? "msedge" : undefined);
  const browser = await chromium.launch({ channel });
  try {
    const page = await browser.newPage({
      offline: true,
      serviceWorkers: "block",
    });
    await page.route("**/*", (route) => {
      switch (route.request().url()) {
        case "http://localhost/":
          return route.fulfill({
            contentType: "text/html",
            headers: {
              "Content-Security-Policy":
                "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'",
            },
            body: "<!doctype html><title>OnlyFuncs offline</title>",
          });
        case "http://localhost/sdk.js":
          return route.fulfill({ contentType: "text/javascript", body: sdk });
        default:
          return route.abort();
      }
    });
    await page.goto("http://localhost/");
    return { browser, page, channel };
  } catch (error) {
    await browser.close();
    throw error;
  }
}
