import { chromium } from "playwright";
import assert from "node:assert/strict";
const cases = [
  [
    process.env.WINDOW_SAMPLE,
    9,
    5,
    ["谢拉格不融冰", "伺夜", "斥罪", "赫拉格", "瑕光"],
    [2, 3, 3, 3, 3],
  ],
  [
    process.env.ARCADE_SAMPLE,
    7,
    11,
    ["叙拉古正装", "华法琳", "瑰盐", "锡人", "霍尔海雅", "罗比菈塔"],
    [2, 3, 3, 3, 3, 3],
  ],
];
if (!cases.every(([file]) => file))
  throw Error("Set WINDOW_SAMPLE and ARCADE_SAMPLE to local JPG paths");
const browser = await chromium.launch({ channel: "msedge" });
try {
  for (const [file, round, gold, names, prices] of cases) {
    const p = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 412, height: 915 },
    });
    if (process.env.NO_SPRITES) await p.route("**/sprites-*.onnx", r => r.abort());
    if (process.env.BLOCK) await p.route("**/rec.onnx", (r) => r.abort());
    await p.goto(process.env.SITE_URL || "http://localhost:4173");
    await p.locator("input[type=file]").setInputFiles(file);
    await p.locator(".mask").waitFor({ state: "hidden", timeout: 60000 });
    console.log(await p.locator(".notice").innerText());
    const s = await p.evaluate(
      () => JSON.parse(localStorage["terminal.v1"])[0],
    );
    assert(s.pending + s.field.length + s.bench.length > 0);
    assert.equal(await p.locator(".gameboard img").count(), 1);
    if (process.env.BLOCK) assert.equal(s.gold, null);
    else {
      console.log(
        s.round,
        s.gold,
        s.upgrade,
        s.shop.map((p) => p.name),
      );
      assert.equal(s.round, round);
      assert.deepEqual(s.gear,[]);
      await p.locator(".gear-line").first().waitFor();
      assert.match(await p.locator(".loadout").innerText(),new RegExp(names[0]));
      assert.equal(s.gold, gold);
      assert.equal(s.upgrade, 11);
      assert.equal(s.frozen, false);
      assert.equal(s.refreshes, round===9 ? 1 : 0);
      assert.equal(s.refreshPrice, round===9 ? null : 1);
      await p.locator('.operation[data-action="buy"]').waitFor();
      assert.deepEqual(
        s.shop.map((p) => p.name),
        names,
      );
      assert.deepEqual(
        s.shop.map((p) => p.cost),
        prices,
      );
      assert(s.pending <= (round === 9 ? (process.env.NO_SPRITES ? 5 : 3) : 2));
      assert.equal(await p.getByText(/已排除 2 处疑似红灯装置/).count(), 1);
      await p.locator(".result summary").first().waitFor({ timeout: 10000 });
      assert.equal(await p.locator(".result .preview").count(), 1);
      assert(!/先卖/.test(await p.locator(".result").innerText()));
      console.log(s.field, s.bench, await p.locator(".preview p").innerText());
      await p.screenshot({
        path: "output/playwright/preview" + round + ".png",
      });
      await p.locator(".preview button").click();
      await p.locator(".result summary").first().waitFor({ timeout: 10000 });
      assert.equal(await p.locator(".pin").count(), 0);
    }
    await p.close();
  }
} finally {
  await browser.close();
}
