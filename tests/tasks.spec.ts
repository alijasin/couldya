import { test, expect } from "@playwright/test";
import { spawnSync } from "node:child_process";
import proposals from "../registry/tasks.json" with { type: "json" };

const site = process.env.COULDYA_URL ?? "/";
test.use({
  viewport: { width: 360, height: 800 },
  isMobile: true,
  hasTouch: true,
});

test("task pages open offline from home and edits leave the public preset intact", async ({
  page,
  context,
}) => {
  await page.goto(site);
  const task = proposals[0];
  const link = page.getByRole("link", { name: task.title });
  await expect(link).toBeVisible();
  await context.setOffline(true);
  await link.tap();
  await expect(page).toHaveURL(/tasks\/compress-jpeg-to-175kb\/$/);
  await expect(page.locator("h1")).toHaveText(task.title);
  const limit = page.getByLabel("Max size (KB)");
  await expect(limit).toHaveValue("175");
  const instructions = page.getByLabel("Instructions to share");
  await expect(instructions).toHaveValue(
    task.title + "\n" + task.summary + "\n" + page.url(),
  );
  await limit.fill("90");
  await expect(page).toHaveURL(/#\/image\/v1\/jpeg\/90$/);
  await expect(instructions).toHaveCount(0);
  await expect(page.locator("h1")).toHaveText("Image converter");
  await page.goBack();
  await expect(limit).toHaveValue("175");
  await expect(instructions).toBeVisible();
  await page.goBack();
  await expect(link).toBeVisible();
});

test("direct task links prepare a square photo or a fresh roster without sharing inputs", async ({
  page,
  context,
}) => {
  await page.goto(site + "tasks/resize-photo-to-300x300/");
  await expect(page.getByLabel("Width (px)")).toHaveValue("300");
  await expect(page.getByLabel("Height (px)")).toHaveValue("300");
  await expect(page.getByLabel("Output format")).toHaveValue("jpeg");
  await expect(page.getByLabel("Recipe link", { exact: true })).toHaveValue(
    /#\/image\/v2\/jpeg\/any\/auto\/300x300\/crop\/50\/50$/,
  );
  await page.goto(
    site + "tasks/split-volunteers-into-teams/?ignore=private-example",
  );
  const names = page.getByLabel(/Volunteer names/);
  await expect(names).toBeVisible();
  await context.setOffline(true);
  await names.fill("private-example\nBea\nCleo");
  await page.getByLabel("Number of groups").selectOption("2");
  await page.getByRole("button", { name: "Run function", exact: true }).click();
  await expect(page.getByLabel("Output", { exact: true })).toHaveValue(
    "Group 1: private-example, Cleo\nGroup 2: Bea",
  );
  const instructions = await page
    .getByLabel("Instructions to share")
    .inputValue();
  expect(instructions).toContain("/tasks/split-volunteers-into-teams/");
  expect(instructions).not.toMatch(/private-example|Bea|Cleo|ignore=/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test("creator preflight returns an unpublished page and rejects duplicates and private values", () => {
  const check = (input: unknown) =>
    spawnSync(process.execPath, ["scripts/check-task.mjs"], {
      input: JSON.stringify(input),
      encoding: "utf8",
    });
  const proposal = {
    ...proposals[0],
    slug: "different-limit",
    title: "JPEG up to 90 KB",
    summary: "Keep the original dimensions.",
    recipeHash: "#/image/v1/jpeg/90",
  };
  const result = check(proposal);
  expect(result.status).toBe(0);
  expect(JSON.parse(result.stdout)).toMatchObject({
    published: false,
    page: { path: "tasks/different-limit/", route: proposal.recipeHash },
  });
  for (const raw of [
    proposals[0],
    { ...proposal, slug: "../bad" },
    { ...proposal, values: { names: "private-example" } },
    { ...proposal, recipeHash: "#/image/v1/jpeg/90?secret=private-example" },
    { ...proposal, toolId: "volunteer-groups" },
  ]) {
    const rejected = check(raw);
    expect(rejected.status).toBe(1);
    expect(rejected.stdout).toBe("");
    expect(rejected.stderr).not.toContain("private-example");
  }
});

test("a local creator drafts a task page offline without publishing form values", async ({
  page,
  context,
}) => {
  await page.goto(site);
  const create = page.getByRole("button", { name: /Build a function/ });
  await expect(create).toBeVisible();
  await context.setOffline(true);
  await create.tap();
  await page.getByLabel("Project name").fill("private-example");
  const original = page.url();
  await page.getByText("Request a public listing", { exact: true }).tap();
  await page.getByText("Draft a task page", { exact: true }).tap();
  await page.getByLabel("Task title").fill("Plan labels for conference badges");
  await page
    .getByLabel("What to enter")
    .fill("Enter the number of badges and labels per sheet.");
  const json = page.getByLabel("Task proposal JSON");
  await expect(json).toHaveCount(0);
  await page
    .getByLabel("How to use the result")
    .fill("Load the indicated number of sheets.");
  const raw = await json.inputValue();
  expect(JSON.parse(raw)).toMatchObject({
    slug: "label-planner",
    toolId: "label-planner",
    title: "Plan labels for conference badges",
  });
  expect(raw).not.toContain("private-example");
  expect(page.url()).toBe(original);
  await page.getByLabel("Task title").fill(" ");
  await expect(json).toHaveCount(0);
});
