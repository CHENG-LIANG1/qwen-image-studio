import http from "node:http";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
const host = "127.0.0.1",
  origin = "http://" + host + ":8368",
  backend = "http://" + host + ":8370";
const token = randomUUID(),
  headers = {
    Authorization: "Bearer " + token,
    "Content-Type": "application/json",
  };
let child,
  idle,
  running = false;
async function release() {
  clearTimeout(idle);
  const proc = child;
  if (!proc) return;
  const done = once(proc, "exit").catch(() => {});
  proc.kill("SIGTERM");
  const timer = setTimeout(() => proc.kill("SIGKILL"), 5000);
  await done;
  clearTimeout(timer);
}
async function ready(signal) {
  if (!child) {
    const proc = spawn(
      "bin/llama/llama-server",
      [
        "--host",
        host,
        "--port",
        "8370",
        "-m",
        "models/Qwen3-VL-8B-Instruct-UD-Q4_K_XL.gguf",
        "--mmproj",
        "models/mmproj-F16.gguf",
        "-c",
        "8192",
        "-np",
        "1",
        "--no-warmup",
        "--no-webui",
        "--log-disable",
      ],
      {
        cwd: fileURLToPath(new URL(".", import.meta.url)),
        env: { ...process.env, LLAMA_API_KEY: token },
        stdio: "ignore",
      },
    );
    child = proc;
    const clear = () => {
      if (proc === child) child = null;
    };
    proc.once("exit", clear);
    proc.once("error", clear);
  }
  for (let i = 0; i < 180; i++) {
    signal.throwIfAborted();
    if (!child) throw Error("问答模型启动失败，请检查 llama-server 和模型文件");
    const result = await fetch(backend + "/v1/models", {
      headers,
      signal,
    }).catch(() => null);
    if (result?.ok) {
      await result.body.cancel();
      return;
    }
    await result?.body?.cancel();
    await wait(500);
  }
  throw Error("问答模型加载超时");
}
const server = http.createServer(async (req, res) => {
  if (req.headers.host !== "127.0.0.1:8369" || req.headers.origin !== origin) {
    res.writeHead(403).end();
    return;
  }
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Headers", "content-type");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") {
    res.writeHead(204).end();
    return;
  }
  if (req.method !== "POST" || !["/chat", "/release"].includes(req.url)) {
    res.writeHead(404).end();
    return;
  }
  if (running) {
    res.writeHead(409).end("另一窗口正在使用问答模型");
    return;
  }
  running = true;
  clearTimeout(idle);
  const controller = new AbortController();
  res.on("close", () => controller.abort());
  const signal = AbortSignal.any([
    controller.signal,
    AbortSignal.timeout(240000),
  ]);
  try {
    if (req.url === "/release") {
      await release();
      res.writeHead(204).end();
      return;
    }
    let size = 0,
      parts = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 8000000) throw Error("参考图过大");
      parts.push(chunk);
    }
    const { messages } = JSON.parse(Buffer.concat(parts));
    for (const message of messages) {
      if (Array.isArray(message.content))
        for (const part of message.content) {
          if (
            part.type !== "text" &&
            !(
              part.type === "image_url" &&
              /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(
                part.image_url?.url,
              )
            )
          )
            throw Error("图片格式不支持");
        }
    }
    await ready(signal);
    const upstream = await fetch(backend + "/v1/chat/completions", {
      method: "POST",
      headers,
      signal,
      body: JSON.stringify({
        messages,
        stream: true,
        max_tokens: 1400,
        temperature: 0.35,
      }),
    });
    if (!upstream.ok) {
      await upstream.body.cancel();
      throw Error("模型请求失败，请尝试减少图片或缩短输入");
    }
    res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8" });
    for await (const chunk of upstream.body) res.write(chunk);
    res.end();
  } catch (e) {
    if (!res.headersSent) res.writeHead(503).end(e.message);
    else res.destroy();
  } finally {
    running = false;
    if (child)
      idle = setTimeout(async () => {
        running = true;
        try {
          await release();
        } finally {
          running = false;
        }
      }, 90000);
  }
});
server.listen(8369, host);
for (const name of ["SIGINT", "SIGTERM"])
  process.once(name, async () => {
    server.close();
    await release();
    process.exit();
  });
