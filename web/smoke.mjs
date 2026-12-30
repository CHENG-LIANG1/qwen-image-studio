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
  async function checkControls() {
    const missing = await page
      .locator(
        "button:visible:not([data-slot]),input:visible:not([data-slot]):not([aria-hidden=true]),textarea:visible:not([data-slot]),select:visible:not([aria-hidden=true])",
      )
      .evaluateAll((nodes) =>
        nodes.map((n) => [
          n.tagName,
          n.className,
          n.getAttribute("aria-label"),
        ]),
      );
    assert.deepEqual(missing, []);
  }
  const slider = (name) => page.getByRole("slider", { name, exact: true });
  let sent,
    job = 0;
  const html = readFileSync("../index.html", "utf8");
  await page.route("http://localhost:8368/", (route) =>
    route.fulfill({ body: html, contentType: "text/html" }),
  );
  const pick = async (name, value) => {
    await page.getByRole("combobox", { name, exact: true }).click();
    await page.getByRole("option", { name: value, exact: true }).click();
  };
  const conversations = [],
    requests = [];
  let releaseChat, releaseImage;
  const chatWait = new Promise((resolve) => (releaseChat = resolve));
  const imageWait = new Promise((resolve) => (releaseImage = resolve));
  async function checkWaiting() {
    const loader = page.locator(
      '.feed .thinking [data-slot="typing-indicator"]',
    );
    await loader.waitFor();
    assert.equal(await loader.locator("span").count(), 3);
    const checkDots = async (count) =>
      page.waitForFunction(
        (expected) => {
          const el = document.querySelector(
            '.feed [data-slot="typing-indicator"]',
          );
          return (
            el &&
            getComputedStyle(el).fontSize === "12px" &&
            el.getAnimations({ subtree: true }).length === expected
          );
        },
        count,
        { timeout: 3000 },
      );
    await checkDots(3);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await checkDots(0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    assert.equal(
      await page
        .locator(".dock .thinking, .conversation [role=progressbar]")
        .count(),
      0,
    );
    const stop = page.getByRole("button", { name: "中断", exact: true });
    const centered = await stop.evaluate((button) => {
      const rect = button.getBoundingClientRect(),
        icon = button.querySelector("svg").getBoundingClientRect();
      return (
        Math.abs(rect.left + rect.width / 2 - icon.left - icon.width / 2) < 1
      );
    });
    assert.ok(centered, "Stop icon must be centered");
  }
  await page.route("http://127.0.0.1:8369/**", async (r) => {
    if (r.request().url().endsWith("/models"))
      return r.fulfill({
        json: {
          active: { chat: "test-chat" },
          loading: true,
          models: [
            {
              id: "test-chat",
              type: "chat",
              name: "Test chat",
              installed: true,
              size: 1024,
              primary: 1024,
              saved: 1024,
            },
            {
              id: "test-image",
              type: "image",
              name: "Test image",
              phase: "downloading",
              size: 4096,
              primary: 4096,
              saved: 1024,
            },
            {
              id: "test-error",
              type: "image",
              name: "Test error",
              phase: "failed",
              error: "checksum",
              size: 1024,
              primary: 1024,
              saved: 0,
            },
          ],
          rss: { chat: 0, image: 0 },
          free: 0,
        },
      });
    if (r.request().url().endsWith("/release"))
      return r.fulfill({ status: 204 });
    const messages = r.request().postDataJSON().messages;
    if (!conversations.length) await chatWait;
    conversations.push(messages);
    requests.push(r.request().postDataJSON());
    const status = (studio) => "data: " + JSON.stringify({ studio }) + "\n\n";
    const info =
      conversations.length === 2
        ? status({ stage: "summarized", summary: "青松", count: 1 })
        : "";
    const event = (content) =>
      "data: " + JSON.stringify({ choices: [{ delta: { content } }] }) + "\n\n";
    return r.fulfill({
      contentType: "text/event-stream",
      body:
        info +
        status({ stage: "context", used: 240 }) +
        event("CHAT\n") +
        event("**青松**\n\n```js\nlet a=1\n```") +
        "data: [DONE]\n\n",
    });
  });
  await page.route("**/sdcpp/v1/img_gen", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ json: { id: "demo" + ++job } });
  });
  await page.route("**/jobs/demo*", async (route) => {
    await imageWait;
    return route.fulfill({
      json: {
        status: "completed",
        result: { images: [{ b64_json: sent.ref_images[0].split(",")[1] }] },
      },
    });
  });
  await page.goto("http://localhost:8368/");
  await click("新建对话");
  await page.getByRole("textbox").fill("记住名字青松");
  await page.getByRole("textbox").press("Enter");
  await checkWaiting();
  releaseChat();
  await page.locator(".text-reply strong").waitFor();
  async function checkType(size) {
    for (const selector of [
      ".question p",
      ".text-reply .prose",
      ".aui-composer-input",
    ]) {
      assert.equal(
        await page
          .locator(selector)
          .first()
          .evaluate((el) => getComputedStyle(el).fontSize),
        size,
      );
    }
  }
  await checkType("14px");
  assert.equal(
    await page.locator(".aui-thread-viewport-footer .bottom").isVisible(),
    false,
  );
  assert.equal(
    await page
      .locator(".text-reply .more")
      .first()
      .evaluate((el) => el.offsetWidth),
    28,
  );

  await page.reload();
  await page.locator(".text-reply strong").waitFor();
  await page.getByRole("textbox").fill("再说一遍");
  await page.getByRole("textbox").press("Enter");
  await page.locator(".text-reply strong").nth(1).waitFor();
  assert.equal(conversations[1][1].content, "记住名字青松");
  assert.match(conversations[1][2].content, /青松/);
  await page.reload();
  await checkControls();
  await click("查看摘要");
  await click("模型管理");
  assert.equal(
    await page
      .locator(".settings-nav span")
      .first()
      .evaluate((e) => getComputedStyle(e).opacity),
    "1",
  );
  const modelProgress = page.locator(".weight").getByRole("progressbar");
  assert.equal(await modelProgress.getAttribute("data-state"), "indeterminate");
  assert.equal(await modelProgress.getAttribute("aria-valuenow"), null);
  await click("生图模型");
  assert.equal(await modelProgress.getAttribute("aria-valuenow"), "25");
  assert.match(await page.getByRole("alert").innerText(), /校验失败/);
  await click("对话记忆");
  await checkControls();
  assert.match(await page.locator(".prefs-memory").innerText(), /青松/);
  await click("通用");
  await pick("对话字号", "小 · 13");
  await checkType("13px");
  await pick("对话字号", "标准 · 14");
  await pick("界面语言", "English");
  await click("Close");
  await page.reload();
  const more = page.locator(".text-reply .more").last();
  await more.hover();
  await page.getByRole("tooltip").waitFor();
  await more.click();
  const entries = page.getByRole("menuitem");
  await entries.first().waitFor();
  await page
    .locator('[role="menu"]')
    .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  await entries.nth(1).hover();
  await entries.nth(1).and(page.locator(":focus")).waitFor();
  assert.equal(
    await page.locator('[role="menuitem"][data-highlighted]').count(),
    1,
  );
  assert.equal(
    await entries.nth(1).evaluate((e) => getComputedStyle(e).boxShadow),
    "none",
  );
  await page.keyboard.press("ArrowDown");
  await entries.nth(2).and(page.locator(":focus")).waitFor();
  await page.keyboard.press("Escape");
  await more.click();
  await page.getByRole("menuitem", { name: "Try again" }).click();
  await page.locator(".text-reply .more").nth(2).waitFor();
  assert.equal(requests[2].prior, "青松");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await click("Copy code");
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /let a=1/,
  );
  await page.locator(".question").first().hover();
  await click("Edit prompt");
  assert.equal(await page.getByRole("textbox").inputValue(), "记住名字青松");
  await page.getByRole("textbox").fill("");
  await click("Settings");
  await click("Memory");
  await click("Clear summary");
  await click("General");
  await pick("Language", "简体中文");
  await click("关闭");
  await click("回答操作");
  await page.getByRole("menuitem", { name: "引用回答" }).click();
  assert.match(await page.getByRole("textbox").inputValue(), /青松/);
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
  await pick("组合方式", "上下组合");
  await slider("缩放").press("ArrowRight");
  await checkControls();
  await click("下图");
  await slider("垂直").press("ArrowLeft");
  await page.getByRole("textbox").fill("几何拼贴");
  await page.waitForTimeout(250);
  await page.reload();
  await slider("缩放").waitFor();
  assert.equal(await slider("缩放").getAttribute("aria-valuenow"), "101");
  await click("下图");
  assert.equal(await slider("垂直").getAttribute("aria-valuenow"), "99");
  assert.equal(await page.getByRole("textbox").inputValue(), "几何拼贴");
  await page.locator(".combine img").waitFor();
  const preview = await page.locator(".combine img").getAttribute("src");
  await click("生成改图");
  await checkWaiting();
  releaseImage();
  await page.locator(".answer img").first().click();
  assert.ok(sent.ref_images[0] === preview);
  await checkControls();
  await page.getByRole("dialog", { name: "放大预览" }).waitFor();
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
  assert.equal(await slider("对比分界").getAttribute("aria-valuenow"), "51");
  await click("关闭");
  await page.locator("aside>button").last().click();
  await checkControls();
  assert.equal(
    await page
      .locator(".day .grid")
      .first()
      .evaluate((e) => getComputedStyle(e).display),
    "block",
  );
  await click("方格视图");
  await page.locator(".grid.squares").first().waitFor();
  const squareTile = await page
    .locator(".grid.squares img")
    .first()
    .boundingBox();
  assert.ok(Math.abs(squareTile.width - squareTile.height) < 1);
  assert.equal(
    await page
      .getByRole("button", { name: "方格视图" })
      .getAttribute("aria-pressed"),
    "true",
  );
  await slider("缩略图大小").press("ArrowRight");
  await pick("按比例筛选", "竖图");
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
  await page.getByRole("textbox").fill("把背景换成橙色");
  await page.locator("input[type=file]").setInputFiles({
    name: "color.png",
    mimeType: "image/png",
    buffer: Buffer.from(files[1], "base64"),
  });
  await page.locator(".thumb img").waitFor();
  await click("生成改图");
  await page.locator(".answer img").nth(1).waitFor();
  const firstImageMenu = page
    .getByRole("button", { name: "图片操作", exact: true })
    .first();
  await firstImageMenu.click();
  await page.getByRole("menuitem", { name: "对比", exact: true }).click();
  await page.locator(".comparing .answer img").nth(1).waitFor();
  await firstImageMenu.click();
  await page.getByRole("menuitem", { name: "单图", exact: true }).click();
  assert.equal(await page.locator(".comparing").count(), 0);
  await click("新建对话");
  await page.getByRole("textbox").fill("保留这份草稿");
  await page.locator("aside>button").last().click();
  await page.locator(".grid article").first().locator("img").click();
  await checkControls();
  await click("下一张");
  await click("上一张");
  await click("追问这张图");
  await page.locator(".reply-banner").waitFor();
  await page.getByRole("textbox").fill("切换成蓝色");
  await page.waitForTimeout(250);
  await page.reload();
  await page.locator(".reply-banner").waitFor();
  await click("生成改图");
  await page.locator(".reply-chip").waitFor();
  await page.locator(".answer img").nth(2).waitFor();
  assert.ok(sent.ref_images[0].endsWith(files[1]));
  assert.match(sent.prompt, /把背景换成橙色.*切换成蓝色/);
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
  await page.getByRole("alertdialog").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /删除所选/ }).click();
  await click("删除");
  await page
    .locator('[data-sonner-toast][data-type="success"]')
    .first()
    .waitFor();
  await page.getByText(/作品库为空/).waitFor();
  await page.reload();
  await page.locator(".thumb img").first().waitFor();
  await click("新建对话");
  await click("胶片摄影");
  assert.match(await page.getByRole("textbox").inputValue(), /东京/);

  assert.equal(await page.locator(".answer img").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS draft, composite, comparison, filters, follow-up, prompt quoting, favorites, ordered selection, deletion and reload",
  );
} finally {
  await browser.close();
}
