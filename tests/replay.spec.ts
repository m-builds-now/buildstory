import { expect, test } from "@playwright/test";

test("navigates chapters and seeks with the keyboard", async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#example");
  const replay = page.getByRole("region", { name: "Story replay" });
  const next = replay.getByRole("button", { name: "Next chapter" });
  const previous = replay.getByRole("button", { name: "Previous chapter" });
  const seek = replay.getByRole("slider", { name: "Seek replay" });

  await expect(replay.getByRole("heading", { name: "Build a reading list" })).toBeVisible();
  await expect(previous).toBeDisabled();

  await next.press("Enter");
  const change = replay.getByRole("heading", { name: "Add the save action" });
  await expect(change).toBeVisible();
  await expect(change.locator("..")).toHaveCSS("animation-name", "none");
  await expect(seek).toHaveAttribute("aria-valuetext", /chapter 2 of \d+/);
  await expect(replay.locator("pre")).toContainText("+   return <button");
  expect(await replay.locator("pre").evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await replay.screenshot({ path: testInfo.outputPath("example-change.png") });

  await next.click();
  await expect(replay.locator("pre")).toContainText("npm test -- reading-list");
  await next.click();
  await expect(replay.getByText("Observed failure")).toBeVisible();
  await expect(replay.locator("pre")).toContainText("Received length: 2");
  await next.click();
  await expect(replay.getByRole("region", { name: "Event inspector" }).getByText("Verification", { exact: true })).toBeVisible();
  await expect(replay.locator("pre")).toContainText("Tests: 3 passed");

  await previous.click();
  await expect(replay.getByText("Observed failure")).toBeVisible();
  await seek.press("End");
  await expect(seek).toHaveCSS("outline-style", "solid");
  await expect(replay.getByText("Replay complete")).toBeVisible();
  await expect(next).toBeDisabled();
  await seek.press("Home");
  await expect(replay.getByRole("heading", { name: "Build a reading list" })).toBeVisible();
  await expect(replay.getByText("Replay complete")).toBeHidden();
});

test("plays, pauses, completes, and restarts the illustrative story", async ({ page }) => {
  await page.clock.install();
  await page.goto("/#example");
  const replay = page.getByRole("region", { name: "Story replay" });
  const play = replay.getByRole("button", { name: "Play", exact: true });
  const pause = replay.getByRole("button", { name: "Pause" });
  const initial = replay.getByRole("heading", { name: "Build a reading list" });

  await play.click();
  await expect(pause).toBeVisible();
  await pause.click();
  await page.clock.fastForward(31_000);
  await expect(initial).toBeVisible();
  await expect(replay.getByText("Replay complete")).toBeHidden();

  await play.click();
  await expect(pause).toBeVisible();
  await page.clock.fastForward(31_000);
  await expect(replay.getByText("Replay complete")).toBeVisible();
  await replay.getByRole("button", { name: "Play again" }).click();
  await expect(initial).toBeVisible();
  await expect(pause).toBeVisible();

  await replay.getByRole("button", { name: "Restart" }).click();
  await expect(initial).toBeVisible();
  await expect(play).toBeVisible();
  await expect(replay.getByRole("slider")).toHaveValue("0");
});

test("synchronizes the activity graph, event timeline, and detail panel", async ({ page }) => {
  await page.goto("/");
  const replay = page.getByRole("region", { name: "Story replay" });
  const graph = replay.getByRole("region", { name: "Activity map" });
  const timeline = replay.getByRole("navigation", { name: "Event timeline" });
  const change = graph.getByRole("button", { name: "Event 2: Add the save action" });
  await expect(graph.getByRole("button", { name: /Event 1:/ })).toHaveAttribute("aria-current", "step");
  await change.press("Enter");
  await expect(change).toHaveAttribute("aria-current", "step");
  await expect(timeline.getByRole("button", { name: "2. Add the save action" })).toHaveAttribute("aria-current", "step");
  await expect(replay.getByRole("heading", { name: "Add the save action" })).toBeVisible();
  await timeline.getByRole("button", { name: /^4\./ }).click();
  await expect(graph.getByRole("button", { name: /^Event 4:/ })).toHaveAttribute("aria-current", "step");
  await expect(replay.getByText("Observed failure")).toBeVisible();
});
