import { expect, test } from "@playwright/test";

test("renders the Buildstory shell and local design system", async ({ page }, testInfo) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page).toHaveTitle("Buildstory");
  await expect(page.getByRole("banner")).toContainText("Buildstory");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "GitHub shows what you built. This shows how.",
  );
  const body = page.locator("body");
  await expect(body).toHaveCSS("background-color", "rgb(248, 247, 242)");
  await expect(body).toHaveCSS("color", "rgb(32, 36, 27)");

  const layout = await page.evaluate(async () => {
    await document.fonts.ready;
    const fonts = [...document.fonts];
    return {
      hasGeist: fonts.some((font) => font.family.includes("Geist") && font.status === "loaded"),
      hasHorizontalOverflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  expect(layout).toEqual({ hasGeist: true, hasHorizontalOverflow: false });
  await page.screenshot({ path: testInfo.outputPath("homepage.png") });
});
