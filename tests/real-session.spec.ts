import { expect, test } from "@playwright/test";

test("imports and replays a real primary Codex log locally", async ({ page }) => {
  const path = process.env.BUILDSTORY_PRIMARY_SESSION;
  test.skip(!path, "Set a local primary Codex JSONL path to exercise real-session import.");
  if (!path) return;

  await page.goto("/");
  const outboundWrites: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET" && request.method() !== "HEAD") {
      outboundWrites.push(request.method());
    }
  });
  await page.locator("input[type=file]").setInputFiles(path);
  await expect(page.getByRole("heading", { name: "Edit your story" })).toBeVisible();
  await expect(page.getByText(/the following is the codex agent history whose request action/i)).toHaveCount(0);

  const events = page.getByRole("list", { name: "" }).getByRole("button", { pressed: true });
  await expect(events).toHaveCount(1);
  const activeEvent = page.getByLabel("Event title");
  expect((await activeEvent.inputValue()) === "User prompt").toBe(false);
  await page.getByLabel("Project title").fill("Local session review");
  await activeEvent.fill("Reviewed chapter");
  await page.getByLabel("Event text").fill("A local-only redacted excerpt.");
  const eventButtons = page.getByRole("list").getByRole("button", { pressed: false });
  await expect(eventButtons.first()).toBeVisible();
  const before = await eventButtons.count();
  await eventButtons.last().click();
  await page.getByRole("button", { name: "Remove event" }).click();
  await expect(eventButtons).toHaveCount(before - 1);

  await page.getByRole("button", { name: "Preview story" }).click();
  const replay = page.getByRole("region", { name: "Story replay" });
  await expect(replay.getByText("A local-only redacted excerpt.")).toBeVisible();
  await replay.getByRole("button", { name: "Play", exact: true }).click();
  await replay.getByRole("button", { name: "Pause", exact: true }).click();
  const map = replay.getByRole("region", { name: "Activity map" });
  const timeline = replay.getByRole("navigation", { name: "Event timeline" });
  await expect(map.getByRole("button", { name: "Event 1: Reviewed chapter" })).toBeVisible();
  const second = map.getByRole("button", { name: /^Event 2:/ });
  await second.click();
  await expect(second).toHaveAttribute("aria-current", "step");
  await expect(timeline.getByRole("button").nth(1)).toHaveAttribute("aria-current", "step");
  const inspectorTitle = await replay.getByRole("region", { name: "Event inspector" }).getByRole("heading", { level: 3 }).textContent();
  const secondLabel = await second.getAttribute("aria-label");
  expect(Boolean(inspectorTitle && secondLabel?.endsWith(inspectorTitle))).toBe(true);
  await expect(replay.getByRole("slider")).toHaveAttribute("aria-valuetext", /chapter 2/);
  await replay.getByRole("slider").press("End");
  await expect(replay.getByText("Replay complete")).toBeVisible();
  await replay.getByRole("button", { name: "Restart" }).click();
  await expect(replay.getByText("A local-only redacted excerpt.")).toBeVisible();
  expect(outboundWrites).toEqual([]);
});
