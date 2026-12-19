import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const web = new URL("../www/", import.meta.url);
const types = { html: "text/html", js: "text/javascript", json: "application/json", png: "image/png", woff2: "font/woff2" };
const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://127.0.0.1");
  if (!pathname.startsWith("/game/")) return res.writeHead(404).end();
  const key = pathname.slice(6) || "index.html";
  if (!/^(?:[\w.-]+\/)*[\w.-]+$/.test(key) || key.split("/").some(part => part === ".."))
    return res.writeHead(400).end();
  try {
    const bytes = await readFile(key === "sw.js" && process.env.WIZ_TEST_SW
      ? process.env.WIZ_TEST_SW : fileURLToPath(new URL(key, web)));
    res.writeHead(200, { "Content-Type": types[key.split(".").pop()] || "application/octet-stream", "Cache-Control": "no-store" }).end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
const browser = await chromium.launch(process.env.CHROMIUM_BIN
  ? { executablePath: process.env.CHROMIUM_BIN, args: ["--no-sandbox", "--disable-dev-shm-usage"] }
  : {});
try {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const url = "http://127.0.0.1:" + server.address().port;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(url + "/game/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller));
  await context.setOffline(true);
  await page.goto(url + "/game/");
  await page.getByText("게임 시작", { exact: true }).waitFor();
  console.log("PASS: canonical app path reloads offline after first installation");
  await page.goto(url + "/game/?ref=dashboard");
  await page.getByText("게임 시작", { exact: true }).waitFor();
  console.log("PASS: published app link with query reloads offline");
  await page.getByText("게임 시작", { exact: true }).click();
  await page.getByText("빠른 시작", { exact: true }).click();
  await page.getByRole("button", { name: "게임 기록" }).waitFor();
  console.log("PASS: ordinary practice game reaches table offline");
  // Chromium can surface a network failure or the local fixture server's 404.
  // Neither outcome may present the cached game for an unrelated route.
  const missing = await page.goto(url + "/game/not-a-page").catch(error => {
    assert.match(String(error), /ERR_(FAILED|INTERNET_DISCONNECTED|ABORTED)/);
    return null;
  });
  if (missing) {
    assert.equal(missing.status(), 404);
    assert.equal(await page.getByText("게임 시작", { exact: true }).count(), 0);
  }
  console.log("PASS: unknown paths are not treated as the game shell");
} finally {
  await browser.close();
  server.close();
}
