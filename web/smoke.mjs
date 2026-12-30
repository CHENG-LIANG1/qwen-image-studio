import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const slider = (name) => page.getByRole("slider", { name, exact: true });
  let sent;
  const html = readFileSync("../index.html", "utf8");
  await page.route("http://localhost:8368/", (route) =>
    route.fulfill({ body: html, contentType: "text/html" }),
  );
  await page.route("**/sdcpp/v1/img_gen", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ json: { id: "demo" } });
  });
  await page.route("**/jobs/demo", (route) =>
    route.fulfill({
      json: {
        status: "completed",
        result: { images: [{ b64_json: sent.ref_images[0].split(",")[1] }] },
      },
    }),
  );
  await page.goto("http://localhost:8368/");
  await click("新建对话");
  const files = await page.evaluate(() =>
    ["#333399", "#ff8833"].map((color) => {
      const c = document.createElement("canvas");
      c.width = 320;
      c.height = 320;
      const ctx = c.getContext("2d");
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 320, 320);
      ctx.fillStyle = "#fff";
      ctx.fillRect(30, 30, 40, 40);
      return c.toDataURL().split(",")[1];
    }),
  );
  await page
    .locator("input[type=file]")
    .setInputFiles(
      files.map((data, i) => ({
        name: i + ".png",
        mimeType: "image/png",
        buffer: Buffer.from(data, "base64"),
      })),
    );
  await page.getByLabel("组合方式").selectOption("split");
  await slider("缩放").press("ArrowRight");
  await click("下图");
  await slider("垂直").press("ArrowLeft");
  await page.getByRole("textbox").fill("几何拼贴");
  await page.waitForTimeout(250);
  await page.reload();
  await slider("缩放").waitFor();
  assert.equal(await slider("缩放").inputValue(), "101");
  await click("下图");
  assert.equal(await slider("垂直").inputValue(), "99");
  assert.equal(await page.getByRole("textbox").inputValue(), "几何拼贴");
  await page.locator(".combine img").waitFor();
  const preview = await page.locator(".combine img").getAttribute("src");
  await click("生成改图");
  await page.locator(".answer img").first().click();
  assert.ok(sent.ref_images[0] === preview);
  await click("原图对比");
  await slider("对比分界").press("ArrowRight");
  assert.equal(await slider("对比分界").inputValue(), "51");
  await click("关闭");
  await page.locator("aside>button").last().click();
  await click("选择");
  await click("全选");
  await page.getByRole("button", { name: /删除所选/ }).click();
  await click("删除");
  await page.getByText(/作品库为空/).waitFor();
  await page.reload();
  await click("胶片摄影");
  assert.equal(await page.locator(".answer img").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS draft, composite, preview comparison, batch deletion and reload",
  );
} finally {
  await browser.close();
}
