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
  let sent,
    job = 0;
  const html = readFileSync("../index.html", "utf8");
  await page.route("http://localhost:8368/", (route) =>
    route.fulfill({ body: html, contentType: "text/html" }),
  );
  await page.route("**/sdcpp/v1/img_gen", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ json: { id: "demo" + ++job } });
  });
  await page.route("**/jobs/demo*", (route) =>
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
  await page.locator("input[type=file]").setInputFiles(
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
  await click("作品详情");
  await page.locator(".source-list button").nth(1).click();
  assert.ok(
    (await page.locator(".wipe img").last().getAttribute("src")).endsWith(
      files[1],
    ),
  );
  await click("原图对比");
  await click("原图对比");
  await slider("对比分界").press("ArrowRight");
  assert.equal(await slider("对比分界").inputValue(), "51");
  await click("关闭");
  await page.locator("aside>button").last().click();
  await click("方格视图");
  await page.locator(".grid.squares").first().waitFor();
  await slider("缩略图大小").press("ArrowRight");
  await page.getByLabel("按比例筛选").selectOption("竖图");
  await page.getByLabel("搜索作品").fill("no-matching-work");
  await click("清除筛选");
  await click("方格视图");
  await click("作品操作");
  await page.getByRole("menuitem", { name: "收藏作品" }).click();
  await click("收藏");
  assert.equal(await page.locator(".grid article").count(), 1);
  await click("紧凑视图");
  await click("切换时间排序");
  await click("返回创作");
  await page.reload();
  await page.locator(".answer img").first().waitFor();
  await page.getByRole("textbox").fill("第二张");
  await page.locator("input[type=file]").setInputFiles({
    name: "color.png",
    mimeType: "image/png",
    buffer: Buffer.from(files[1], "base64"),
  });
  await page.locator(".thumb img").waitFor();
  await click("生成改图");
  await page.locator(".answer img").nth(1).waitFor();
  await click("新建对话");
  await page.getByRole("textbox").fill("保留这份草稿");
  await page.locator("aside>button").last().click();
  await page.locator(".grid article").first().locator("img").click();
  await click("追问这张图");
  await page.locator(".reply-banner").waitFor();
  await page.getByRole("textbox").fill("切换成蓝色");
  await page.waitForTimeout(250);
  await page.reload();
  await page.locator(".reply-banner").waitFor();
  await click("生成改图");
  await page.locator(".reply-chip").waitFor();
  assert.ok(sent.ref_images[0].endsWith(files[1]));
  assert.match(sent.prompt, /第二张.*切换成蓝色/);
  await page.locator(".reply-chip").click();
  await page.locator(".question").first().hover();
  await click("引用这条消息");
  assert.match(await page.getByRole("textbox").inputValue(), /几何拼贴/);
  await page.getByRole("textbox").fill("");
  await page.getByRole("button", { name: "图片操作" }).first().click();
  await page.getByRole("menuitem", { name: "追问这张图" }).click();
  await click("取消追问");
  await click("从作品库选图");
  await click("收藏");
  await page.locator(".grid.compact img").first().click();
  await click("全部");
  await page.locator(".grid article").first().locator("img").click();
  await click("用作参考 (2)");
  await page.locator(".thumb img").nth(1).waitFor();
  assert.ok(
    (await page.locator(".thumb img").first().getAttribute("src")) === preview,
  );
  assert.ok(
    (await page.locator(".thumb img").nth(1).getAttribute("src")).endsWith(
      files[1],
    ),
  );
  await page.locator(".thumb img").first().waitFor();
  await page.locator("aside>button").last().click();
  await click("选择");
  await click("全选");
  await page.getByRole("button", { name: /删除所选/ }).click();
  await click("删除");
  await page.getByText(/作品库为空/).waitFor();
  await page.reload();
  await page.locator(".thumb img").first().waitFor();
  await click("新建对话");
  await click("胶片摄影");
  assert.equal(await page.locator(".answer img").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS draft, composite, comparison, filters, follow-up, prompt quoting, favorites, ordered selection, deletion and reload",
  );
} finally {
  await browser.close();
}
