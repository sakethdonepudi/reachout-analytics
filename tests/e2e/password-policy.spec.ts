import { readFileSync } from "node:fs";
import { hash } from "@node-rs/argon2";
import { MongoClient } from "mongodb";
import { chromium } from "playwright-core";

const BASE = process.env.E2E_BASE_URL || "http://localhost:3103";
const cookie = (file: string) => readFileSync(file, "utf8").trim().split("=").slice(1).join("=");
let pass = 0;
let fail = 0;
function ok(name: string, condition: boolean, detail = "") {
  if (condition) { pass += 1; console.log(`  ✓ ${name}`); }
  else { fail += 1; console.log(`  ✗ ${name}${detail ? ` ${detail}` : ""}`); }
}

async function run() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required");
  const mongo = new MongoClient(uri);
  await mongo.connect();
  const db = mongo.db(process.env.MONGODB_DB || "reachout");
  await db.collection("users").updateOne(
    { username: "owner" },
    { $set: { passwordHash: await hash("old123"), mustChangePassword: false, failedLogins: 0, lockedUntil: null } },
  );

  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addCookies([{ name: "ro_session", value: cookie(".context/owner-cookie.txt"), url: BASE, httpOnly: true, sameSite: "Strict" }]);
  const page = await context.newPage();
  await page.goto(`${BASE}/dashboard`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  const csrf = (await context.cookies()).find((item) => item.name === "ro_csrf")?.value ?? "";
  const headers = { origin: BASE, "x-csrf-token": csrf, "content-type": "application/json" };

  const changed = await context.request.post(`${BASE}/api/account/password`, {
    headers,
    data: { current: "old123", password: "new456", confirm: "new456", turnstileToken: `test-${Date.now()}-${Math.random()}` },
  });
  const changedBody = await changed.json().catch(() => ({}));
  ok("change password accepts a 6-character password", changed.ok() && changedBody.ok === true, JSON.stringify(changedBody));

  const username = `e2e${Date.now().toString().slice(-8)}`;
  const created = await context.request.post(`${BASE}/api/account/users`, {
    headers,
    data: { username, displayName: "E2E User", role: "client", password: "abc123", viewPolicy: "full" },
  });
  const createdBody = await created.json().catch(() => ({}));
  ok("add user accepts a 6-character password", created.ok() && createdBody.ok === true && typeof createdBody.id === "string", JSON.stringify(createdBody));

  if (createdBody.id) {
    const reset = await context.request.patch(`${BASE}/api/account/users/${createdBody.id}`, {
      headers,
      data: { action: "reset-password", password: "xyz789" },
    });
    const resetBody = await reset.json().catch(() => ({}));
    ok("reset user accepts a 6-character password", reset.ok() && resetBody.ok === true, JSON.stringify(resetBody));

    const cleanup = await context.request.delete(`${BASE}/api/account/users/${createdBody.id}`, { headers });
    ok("test user cleaned up", cleanup.ok());
  }

  const short = await context.request.post(`${BASE}/api/account/users`, {
    headers,
    data: { username: `${username}s`, displayName: "Short User", role: "client", password: "abc12", viewPolicy: "full" },
  });
  const shortBody = await short.json().catch(() => ({}));
  ok("add user rejects 5 characters with the real reason", short.status() === 400 && shortBody.error === "Use at least 6 characters.", JSON.stringify(shortBody));

  const mismatch = await context.request.post(`${BASE}/api/account/password`, {
    headers,
    data: { current: "new456", password: "new789", confirm: "other7" },
  });
  const mismatchBody = await mismatch.json().catch(() => ({}));
  ok("change password reports a mismatch", mismatch.status() === 400 && mismatchBody.error === "Passwords do not match.", JSON.stringify(mismatchBody));

  await context.close();
  await browser.close();
  await mongo.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) process.exitCode = 1;
}

void run().catch((error) => { console.error(error); process.exit(1); });
