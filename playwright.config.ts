import { defineConfig } from "@playwright/test";

const deployedURL = process.env.BUILDSTORY_TEST_URL;
const localPort = Number(process.env.BUILDSTORY_TEST_PORT) || 3100;
const baseURL = deployedURL ?? `http://127.0.0.1:${localPort}`;

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  use: { baseURL, channel: process.env.PLAYWRIGHT_CHANNEL || undefined },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: deployedURL ? undefined : {
    command: `npm run start -- --hostname 127.0.0.1 --port ${localPort}`,
    url: baseURL,
  },
});
