import { chromium } from "playwright";
import assert from "node:assert/strict";
const home = process.env.SITE_URL || "http://localhost:4173";
const browser = await chromium.launch({ channel: "msedge" });
try {
  for (const mobile of [true, false]) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1360, height: 900 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    p.on("pageerror", (e) => console.error(e.message));
    p.on("requestfailed", (r) => console.error(r.url(), r.failure()));
    await p.goto(home, { waitUntil: "domcontentloaded" });
    const verify = async () => {
      await p
        .getByText("上传截图", { exact: true })
        .waitFor({ timeout: 12000 });
      assert.equal(
        await p.getByText("电脑截屏", { exact: true }).count(),
        mobile ? 0 : 1,
      );
      assert.equal(await p.getByText("拍摄屏幕", { exact: true }).count(), 0);
      assert.equal(await p.locator("input[type=file]").count(), 1);
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    };
    await verify();
    await p.waitForLoadState("load");
    await p.evaluate(async()=>{
      const img=new Image()
      img.src='/amiya.webp'
      await img.decode()
      await document.querySelector('header img').decode()
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    });
    await p.screenshot({
      path:
        "output/playwright/" + (mobile ? "mobile" : "desktop") + "-release.png",
    });
    if (process.env.SAMPLE) {
      const t = Date.now();
      await p.locator("input[type=file]").setInputFiles(process.env.SAMPLE);
      await p.locator(".portraits button").first().waitFor({ timeout: 55000 });
      console.log(
        "analysis",
        Date.now() - t,
        await p.locator(".notice").innerText(),
      );
      if (await p.getByText("严重遮挡").count()) {
        await p.getByText("严重遮挡").click();
        await p.getByText("恢复普通识别").click();
      }
    } else await p.getByText("试算卖人补六炎").click();
    await verify();
    if (mobile) {
      await p.setViewportSize({ width: 844, height: 390 });
      await verify();
    }
    console.log(home, mobile ? "mobile" : "desktop", "ok");
    await p.close();
  }
} finally {
  await browser.close();
}
