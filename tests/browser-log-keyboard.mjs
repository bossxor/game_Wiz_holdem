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
  await context.route("**/*", route => route.request().url().startsWith(url + "/")
    ? route.continue() : route.abort());
  await page.goto(url + "/game/");
  const settings = page.getByRole("button", { name: /설정/ });
  await settings.focus();
  await page.keyboard.press("Enter");
  const nickname = page.getByRole("textbox", { name: "닉네임", exact: true });
  await nickname.waitFor();
  await page.getByText("닉네임", { exact: true }).click();
  assert(await nickname.evaluate(el => document.activeElement === el), "visible name label focuses the input");
  await page.keyboard.press("Control+a");
  await page.keyboard.type("Fixture");
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("wiz-settings")).name === "Fixture");
  await page.reload();
  await settings.click();
  assert.equal(await nickname.inputValue(), "Fixture", "fictional nickname persists after reload");
  await page.getByText("← 뒤로", { exact: true }).click();
  await page.getByText("게임 시작", { exact: true }).click();
  await page.getByText("빠른 시작", { exact: true }).click();
  const trigger = page.getByRole("button", { name: "게임 기록", exact: true });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await page.getByText("게임 로그", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await page.getByText("게임 로그", { exact: true }).isVisible(), false, "Escape must close the ordinary in-game history");
  assert(await trigger.evaluate(el => document.activeElement === el), "history trigger regains focus");
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "게임 로그" });
  await dialog.waitFor();
  const close = dialog.getByRole("button", { name: "게임 기록 닫기" });
  assert(await close.evaluate(el => document.activeElement === el), "dialog initial focus is an operable close button");
  // A native modal cycles through its close action and browser chrome, never to game controls.
  for (const key of ["Tab", "Tab", "Shift+Tab", "Shift+Tab"]) {
    await page.keyboard.press(key);
    assert(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest('dialog[open]')),
      "tabbing in history must not focus background game controls");
  }
  await close.focus();
  await page.keyboard.press("Enter");
  assert.equal(await dialog.isVisible(), false);
  assert(await trigger.evaluate(el => document.activeElement === el), "visible close returns keyboard focus");
  await page.keyboard.press("Enter");
  await dialog.waitFor();
  await page.mouse.click(8, 8);
  assert.equal(await dialog.isVisible(), false, "tapping the overlay backdrop still closes it");
  assert(await trigger.evaluate(el => document.activeElement === el));
  console.log("PASS: fictional practice history opens by keyboard, keeps focus out of background, and closes with Escape/Enter/tap");
} finally {
  await browser.close();
  server.close();
}
