import { test, expect } from "@playwright/test";
const site = process.env.COULDYA_URL ?? "/";

test("homepage keyboard search finds one tool without sending or storing the query", async ({
  page,
  context,
}) => {
  await page.goto(site);
  const input = page.getByRole("searchbox");
  await expect(input).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  if (process.env.CAPTURE)
    await page.screenshot({ path: "test-results/night2-desktop.png" });
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.url().startsWith("http")) sent.push(r.url());
  });
  await context.setOffline(true);
  await input.fill("no-match-synthetic");
  await expect(page.getByRole("status")).toHaveText("No matching utilities");
  await input.press("Enter");
  await expect(input).toBeFocused();
  await input.press("Escape");
  await expect(input).toHaveValue("");
  await input.fill("make a picture 300x300");
  await expect(page.getByRole("note")).toContainText("300 × 300");
  await input.press("Enter");
  await expect(page.getByLabel("Width (px)")).toHaveValue("");
  await expect(page).toHaveURL(/#\/catalog\/image-converter$/);
  await page.goBack();
  await expect(input).toHaveValue("make a picture 300x300");
  expect(
    await page.evaluate(() => [
      location.search,
      JSON.stringify(localStorage),
      JSON.stringify(sessionStorage),
    ]),
  ).toEqual(["", "{}", "{}"]);
  expect(sent).toEqual([]);
});

test.describe("phone home", () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 360, height: 800 },
  });
  test("offline JSON task phrases explain the match before keyboard or touch selection", async ({
    page,
    context,
  }) => {
    await page.goto(site);
    const search = page.getByRole("searchbox");
    await expect(search).toBeVisible();
    await context.setOffline(true);
    await search.fill("make JSON readable");
    await expect(page.getByRole("note")).toContainText("format · json");
    await search.fill("pretty-print JSON with comments");
    await expect(page.getByRole("status")).toHaveText("No matching utilities");
    await search.press("Enter");
    await expect(search).toBeFocused();
    await search.fill("pretty-print JSON");
    await search.press("Enter");
    await expect(
      page.getByRole("heading", { level: 1, name: "JSON formatter" }),
    ).toBeVisible();
    await page.goBack();
    await search.fill("compact JSON");
    await expect(page.getByRole("note")).toContainText("minify · json");
    await page.getByRole("link", { name: /JSON minifier/ }).tap();
    await expect(
      page.getByRole("heading", { level: 1, name: "JSON minifier" }),
    ).toBeVisible();
  });
  test("offline conversion direction prevents opening the wrong tool with Enter", async ({
    page,
    context,
  }) => {
    await page.goto(site);
    const search = page.getByRole("searchbox");
    await expect(search).toBeVisible();
    await context.setOffline(true);
    const home = page.url();
    await search.fill("CSV to JSON");
    await expect(page.getByRole("link", { name: /CSV to JSON/ })).toBeVisible();
    for (const query of ["JSON to CSV", "convert my JSON to CSV"]) {
      await search.fill(query);
      await expect(page.getByRole("status")).toHaveText(
        "No matching utilities",
      );
      await search.press("Enter");
      await expect(search).toBeFocused();
      expect(page.url()).toBe(home);
    }
    await search.fill("convert my CSV into JSON");
    await page.getByRole("link", { name: /CSV to JSON/ }).tap();
    await expect(page).toHaveURL(/#\/catalog\/csv-to-json$/);
  });
  test("task examples, photo shortcut and publisher are reachable offline", async ({
    page,
    context,
  }) => {
    await page.goto(site);
    const search = page.getByRole("searchbox");
    await expect(search).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    if (process.env.CAPTURE)
      await page.screenshot({ path: "test-results/night2-phone.png" });
    await expect(
      page.getByRole("link", { name: /Resize or compress a photo/ }),
    ).toBeInViewport({ ratio: 1 });
    await context.setOffline(true);
    for (const [task, name] of [
      ["Split into teams", "Volunteer groups"],
      ["Compare lists", "Compare lists"],
      ["Minify JSON", "JSON minifier"],
      ["Count words", "Word counter"],
    ]) {
      await page.getByRole("link", { name: task, exact: true }).tap();
      await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
      await page.getByRole("link", { name: "OnlyFuncs", exact: true }).tap();
      await expect(search).toHaveValue("");
    }
    await page.getByRole("link", { name: "Publisher" }).tap();
    await expect(page.getByText("Drop a package here")).toBeVisible();
    await page.getByRole("button", { name: /Build a function/ }).tap();
    await expect(
      page.getByRole("heading", { level: 1, name: "Label sheet planner" }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(360);
  });
});
