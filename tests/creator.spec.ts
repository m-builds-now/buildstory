import { expect, test } from "@playwright/test";

const recordedAt = "2026-04-08T14:02:11.000Z";
const approvalOpening = "The following is the Codex agent history whose request action you are assessing";
const sampleSession = [
  {
    timestamp: recordedAt, type: "response_item",
    payload: { type: "message", role: "user", content: [{ type: "input_text", text: approvalOpening }] },
  },
  {
    timestamp: recordedAt, type: "session_meta",
    payload: { cwd: "PRIVATE-RAW-METADATA-SENTINEL" },
  },
  {
    timestamp: recordedAt, type: "event_msg",
    payload: { type: "user_message", message: "Build an article reading list." },
  },
  {
    timestamp: recordedAt, type: "event_msg",
    payload: { type: "user_message", message: "A sensitive path is C:\\Users\\Sample\\notes.txt" },
  },
  {
    timestamp: recordedAt, type: "event_msg",
    payload: { type: "task_complete", last_agent_message: "The reading list is ready." },
  },
].map((record) => JSON.stringify(record)).join("\n") + "\n{broken";

test("imports locally, flags private text, and previews the reviewed story", async ({ page }, testInfo) => {
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") sent.push(request.postData() ?? request.url());
  });

  await page.goto("/");
  await page.locator("input[type=file]").setInputFiles({
    name: "synthetic-codex.jsonl",
    mimeType: "application/jsonl",
    buffer: Buffer.from(sampleSession),
  });
  await expect(page.getByRole("heading", { name: "Edit your story" })).toBeFocused();
  await expect(page.getByText("Skipped 1 malformed line.")).toBeVisible();
  await expect(page.getByText("Review flagged text")).toBeVisible();
  await expect(page.getByText(approvalOpening)).toHaveCount(0);
  await page.getByLabel("Project title").fill("Reading list");
  await page.getByLabel("Description").fill("A place to save articles.");
  await page.getByLabel("Event title").fill("Prompt for the list");
  await page.getByLabel("Event text").fill("Build a reading list for later.");

  await page.getByRole("button", { name: "Preview story" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Edit or remove the flagged text");
  await expect(page.getByRole("button", { name: "Publish story" })).toBeDisabled();
  await page.getByRole("button", { name: "Back to editing" }).click();

  await page.getByRole("button", { name: /Review flagged text/ }).click();
  await expect(page.getByRole("status")).toContainText("Possible local path");
  await page.getByRole("button", { name: "Remove event" }).click();
  await page.getByRole("button", { name: "Prompt Prompt for the list" }).click();
  await expect(page.getByText("Review flagged text")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("editor.png"), fullPage: true });

  await page.getByRole("button", { name: "Preview story" }).click();
  await expect(page.getByRole("heading", { name: "Preview story" })).toBeFocused();
  await expect(page.getByRole("heading", { name: "Reading list", exact: true })).toBeVisible();
  await expect(page.getByText("Build a reading list for later.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Publish story" })).toBeDisabled();
  await page.getByRole("checkbox", { name: /anyone with the link/ }).check();
  await expect(page.getByRole("button", { name: "Publish story" })).toBeEnabled();
  await expect(page.getByText("PRIVATE-RAW-METADATA-SENTINEL")).toHaveCount(0);
  expect(sent).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath("preview.png"), fullPage: true });
});

test("handles a malformed or empty import and lets the creator retry", async ({ page }) => {
  await page.goto("/");
  const input = page.locator("input[type=file]");
  await input.setInputFiles({ name: "bad.jsonl", mimeType: "application/jsonl", buffer: Buffer.from("no JSON") });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("invalid JSONL");
  await input.setInputFiles({ name: "empty.jsonl", mimeType: "application/jsonl", buffer: Buffer.from("") });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("No supported Codex events");
  await input.setInputFiles({ name: "retry.jsonl", mimeType: "application/jsonl", buffer: Buffer.from(sampleSession) });
  await expect(page.getByRole("heading", { name: "Edit your story" })).toBeVisible();
});

test("publishes a reviewed story, shares it with a signed-out viewer, and deletes it", async ({ browser, page }, testInfo) => {
  test.skip(process.env.BUILDSTORY_TEST_PUBLISHING !== "1" || testInfo.project.name !== "desktop",
    "Enable against a configured test backend.");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const viewer = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  let publishedPath: string | null = null;
  try {
    await page.goto("/");
    await page.locator("input[type=file]").setInputFiles({
      name: "synthetic-codex.jsonl",
      mimeType: "application/jsonl",
      buffer: Buffer.from(sampleSession),
    });
    await page.getByLabel("Project title").fill("Buildstory sharing check");
    await page.getByRole("button", { name: /Review flagged text/ }).click();
    await page.getByRole("button", { name: "Remove event" }).click();
    await page.getByRole("button", { name: "Preview story" }).click();
    await page.getByRole("checkbox", { name: /anyone with the link/ }).check();

    const [response] = await Promise.all([
      page.waitForResponse((candidate) => new URL(candidate.url()).pathname === "/api/stories"),
      page.getByRole("button", { name: "Publish story" }).click(),
    ]);
    expect(response.status()).toBe(201);
    const { id } = await response.json();
    publishedPath = `/s/${id}`;
    expect(response.request().postData()).not.toContain("PRIVATE-RAW-METADATA-SENTINEL");
    expect(response.request().postData()).not.toContain("notes.txt");
    expect(response.request().postData()).not.toContain(approvalOpening);
    await expect(page.getByRole("heading", { name: "Story published" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open public story" })).toHaveAttribute("href", publishedPath);
    await page.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByText("Story link copied.")).toBeAttached();
    const shareLink = await page.evaluate(() => navigator.clipboard.readText());
    const [opened] = await Promise.all([page.waitForEvent("popup"), page.getByRole("link", { name: "Open public story" }).click()]);
    await expect(opened.getByRole("heading", { name: "Buildstory sharing check" })).toBeVisible();
    await opened.close();
    expect(new URL(shareLink).pathname).toBe(publishedPath);

    const publicPage = await viewer.newPage();
    await publicPage.goto(shareLink);
    await expect(publicPage.getByRole("heading", { name: "Buildstory sharing check" })).toBeVisible();
    await expect(publicPage.getByRole("button", { name: "Delete story" })).toHaveCount(0);
    const publicMap = publicPage.getByRole("region", { name: "Activity map" });
    await expect(publicMap.getByRole("button", { name: /Event 1: Build an article reading list/ })).toBeVisible();
    await publicMap.getByRole("button", { name: /^Event 2:/ }).click();
    await expect(publicPage.getByRole("slider", { name: "Seek replay" })).toHaveAttribute("aria-valuetext", /chapter 2/);
    await publicPage.getByRole("button", { name: "Restart" }).click();
    await publicPage.screenshot({ path: testInfo.outputPath("public-desktop.png") });
    await publicPage.setViewportSize({ width: 390, height: 844 });
    await publicPage.screenshot({ path: testInfo.outputPath("public-mobile.png") });

    const unauthorized = await viewer.request.delete(new URL(`/api/stories/${id}`, shareLink).href);
    expect(unauthorized.status()).toBe(401);
    await page.getByRole("button", { name: "Delete story" }).click();
    await page.getByRole("button", { name: "Confirm deletion" }).click();
    await expect(page.getByText("The public link was removed.")).toBeVisible();
    publishedPath = null;
    await publicPage.reload();
    await expect(publicPage.getByRole("heading", { name: "Story not found" })).toBeVisible();
  } finally {
    try {
      if (publishedPath) {
        await page.goto(publishedPath);
        const remove = page.getByRole("button", { name: "Delete story" });
        if (await remove.isVisible()) {
          await remove.click();
          await page.getByRole("button", { name: "Confirm deletion" }).click();
          await expect(page.getByRole("heading", { name: "Story not found" })).toBeVisible();
        }
      }
    } finally {
      await viewer.close();
    }
  }
});

test("accepts a drop on the homepage and resolves a flagged event from preview", async ({ page }) => {
  await page.goto("/");
  const drop = await page.evaluateHandle((text) => {
    const data = new DataTransfer();
    data.items.add(new File([text], "workflow.jsonl", { type: "application/jsonl" }));
    return data;
  }, sampleSession);
  await page.getByRole("heading", { level: 1 }).dispatchEvent("dragover", { dataTransfer: drop });
  await page.getByRole("heading", { level: 1 }).dispatchEvent("drop", { dataTransfer: drop });
  await expect(page.getByRole("heading", { name: "Edit your story" })).toBeVisible();
  await page.getByLabel("Project title").fill("Release workflow");
  await page.getByRole("button", { name: "Preview story" }).click();
  const publish = page.getByRole("button", { name: "Publish story" });
  await expect(publish).toBeDisabled();
  await page.getByRole("button", { name: "Review event 2 · Prompt" }).click();
  await expect(page.getByLabel("Event text")).toHaveValue(/Users/);
  await page.getByLabel("Event text").fill('Use C:/Users/Sample/notes.txt\npassword="example pass phrase"');
  await page.getByRole("button", { name: "Preview story" }).click();
  await page.getByRole("button", { name: "Redact flagged text" }).click();
  await expect(page.getByText("Flagged text was redacted.", { exact: false })).toBeVisible();
  await page.getByRole("checkbox", { name: /anyone with the link/ }).check();
  await expect(publish).toBeEnabled();
  await page.getByRole("button", { name: "Back to editing" }).click();
  await expect(page.getByLabel("Event text")).toHaveValue(/\[local path redacted\]\n\[credential redacted\]/);
  await expect(page.getByLabel("Event text")).not.toHaveValue(/pass phrase/);
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("link", { name: "Buildstory", exact: true }).click();
  await expect(page.getByLabel("Project title")).toHaveValue("Release workflow");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("link", { name: "Buildstory", exact: true }).click();
  await expect(page.getByRole("heading", { name: /GitHub shows/ })).toBeVisible();
});
