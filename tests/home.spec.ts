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
      await page.getByRole("link", { name: "Couldya", exact: true }).tap();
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
