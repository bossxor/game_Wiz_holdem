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
  const origin = "http://127.0.0.1:" + server.address().port;
  const app = origin + "/game/";
  // A full or disabled settings store must not unmount the entire app.
  const blocked = await browser.newContext({viewport:{width:320,height:700}});
  await blocked.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException("full","QuotaExceededError"); }; });
  const bp = await blocked.newPage(), faults = [];
  bp.on("pageerror", e=>faults.push(e.message));
  await bp.goto(app);
  try { await bp.getByRole("button",{name:/설정/}).click({timeout:10000}); }
  catch (error) { assert.fail("Settings must remain usable during a storage failure: "+faults.join("; ")+"; "+error.message); }
  await bp.getByLabel("닉네임").fill("임시사용");
  await bp.getByRole("button",{name:"← 뒤로",exact:true}).click();
  await bp.getByRole("button",{name:/설정/}).click();
  assert.equal(await bp.getByLabel("닉네임").inputValue(),"임시사용");
  assert.match(await bp.getByRole("status").innerText(),/저장/);
  assert.deepEqual(faults,[]);
  await blocked.close();
  for (const width of (process.env.WIZ_TEST_WIDTHS || "320,390,1440").split(",").map(Number)) {
    const context = await browser.newContext({ viewport: { width, height: 700 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    const errors = [], outside = [];
    page.on("pageerror", error => errors.push(error.message));
    context.on("request", request => { if (!request.url().startsWith(origin + "/")) outside.push(request.url()); });
    const settings = page.getByRole("button", { name: /설정/ });
    const speed = page.getByRole("group", { name: "AI 속도", exact: true });
    const normal = speed.getByRole("radio", { name: "보통", exact: true });
    const fast = speed.getByRole("radio", { name: "빠름", exact: true });
    const back = page.getByRole("button", { name: "← 뒤로", exact: true });
    const gameMenu = page.getByRole("button", { name: /게임 시작/ });
    const custom = page.getByRole("button", { name: /커스텀 게임/ });
    const count = page.getByRole("group", { name: "인원 (나 포함)", exact: true });
    const read = key => page.evaluate(name => JSON.parse(localStorage.getItem(name)), key);
    await page.goto(app);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    assert(await page.evaluate(() => !!navigator.serviceWorker.controller));
    await settings.focus();
    await page.keyboard.press("Enter");
    assert.equal(await speed.count(), 1, "the AI speed choices need an accessible group");
    assert(await normal.isChecked(), "visual default is exposed as checked");
    await normal.focus();
    await page.keyboard.press("ArrowRight");
    assert(await fast.isChecked() && await fast.evaluate(node => document.activeElement === node));
    assert.equal((await read("wiz-settings")).speed, "fast");
    await back.focus();
    await page.keyboard.press("Enter");
    await gameMenu.focus();
    await page.keyboard.press("Enter");
    await custom.focus();
    await page.keyboard.press("Enter");
    const four = count.getByRole("radio", { name: "4명" });
    const six = count.getByRole("radio", { name: "6명" });
    assert(await four.isChecked());
    await four.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    assert(await six.isChecked());
    assert.equal((await read("wiz-custom")).players, 6);
    // Double the currently computed size on the actual choice sets and their labels.
    await page.locator(".seg legend, .seg .chip").evaluateAll(nodes => {
      const sizes = nodes.map(el => parseFloat(getComputedStyle(el).fontSize));
      nodes.forEach((el, i) => { el.style.fontSize = 2 * sizes[i] + "px"; });
    });
    assert(await page.locator(".seg .chip").evaluateAll(items => items.every(el => {
      const box = el.getBoundingClientRect(), region = el.closest(".seg").getBoundingClientRect();
      return box.left >= region.left - 1 && box.right <= region.right + 1 && el.scrollWidth <= el.clientWidth + 1;
    })), "all option text remains on-screen with 200% font sizing");
    await context.setOffline(true);
    for (const target of [app + "?ref=synthetic", app, app + "index.html?from=local"]) {
      await page.goto(target);
      await settings.click();
      assert(await fast.isChecked(), "normal setup retains checked setting across offline navigation");
      await back.click();
      await gameMenu.click();
      await custom.click();
      assert(await six.isChecked(), "custom offline practice setup retains player count");
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(outside, []);
    console.log(`${width}: named groups, current choice, arrow controls, 200% text, three offline restores of setup only`);
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
