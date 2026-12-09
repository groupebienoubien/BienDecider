import { defineConfig } from "@playwright/test";
import { developerTestEnv } from "./tests/fixtures/developer-dossier";

const databaseUrl = process.env.E2E_DATABASE_URL;
if (!databaseUrl || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(databaseUrl).hostname)) {
  throw new Error("E2E_DATABASE_URL doit désigner une base PostgreSQL locale jetable et migrée.");
}
const port = 3187;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    channel: process.env.E2E_BROWSER_CHANNEL || "msedge",
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1366, height: 900 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: `node node_modules/next/dist/bin/next build && node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...developerTestEnv,
      DEVELOPER_ONBOARDING_ENABLED: process.env.E2E_DEVELOPER_ONBOARDING_ENABLED ?? developerTestEnv.DEVELOPER_ONBOARDING_ENABLED,
      DATABASE_URL: databaseUrl,
      DATABASE_POOL_MAX: "1",
      NEXT_DIST_DIR: ".next-e2e",
      COMPANION_ENGINE: "rules",
      ANTHROPIC_API_KEY: "",
      VERCEL_ENV: "",
      WHATSAPP_SIMULATOR_ENABLED: "1",
      CHANNEL_IDENTITY_HASH_KEY: "local-e2e-channel-key-at-least-32-characters",
    },
  },
});
