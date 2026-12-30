import {
  readFileSync,
  statSync,
  mkdirSync,
  statfsSync,
  writeFileSync,
  renameSync,
  linkSync,
  createReadStream,
  unlinkSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { totalmem } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("./models/", import.meta.url));
mkdirSync(root, { recursive: true });
const assets = JSON.parse(
  readFileSync(new URL("./weights.json", import.meta.url)),
);
const config = join(root, "studio-models.json");
const slots = {
  diffusion_model: "diffusion_models",
  llm: "text_encoders",
  llm_vision: "text_encoders",
  vae: "vae",
};
const catalog = [
  ...[2, 4, 8].map((n) => ({
    id: "chat" + n,
    type: "chat",
    name: "Qwen3-VL " + n + "B",
    variant: n === 8 ? "UD-Q4_K_XL" : "Q4_K_M",
    files: { llm: "q" + n, llm_vision: "v" + n },
  })),
  ...["Q3_K_S", "Q4_K_S", "Q6_K"].map((variant) => ({
    id: variant,
    type: "image",
    name: "Qwen Image 2.1 Turbo",
    variant,
    recipe: "qwen-image-21-turbo",
    files: {
      diffusion_model: variant,
      llm: "q8",
      llm_vision: "v8",
      vae: "vae",
    },
  })),
  {
    id: "klein",
    type: "image",
    name: "FLUX.2 Klein 4B",
    variant: "Q4_K_M",
    recipe: "flux2-klein-4b",
    files: { diffusion_model: "klein", llm: "q4text", vae: "fluxvae" },
  },
];
export function find(id) {
  const row = catalog.find((m) => m.id === id);
  if (!row) throw Error("unknown");
  return row;
}
const file = (key) => join(root, assets[key][0]);
const bytes = (name) => statSync(name, { throwIfNoEntry: false })?.size || 0;
const installed = (key) => bytes(file(key)) === assets[key][1];
const components = (row) => Object.values(row.files);
const complete = (row) => components(row).every(installed);
export const active = { chat: "chat8", image: "Q4_K_S" };
try {
  const saved = JSON.parse(readFileSync(config));
  for (const type of ["chat", "image"]) {
    const row = catalog.find((i) => i.id === saved[type] && i.type === type);
    if (row && complete(row)) active[type] = row.id;
  }
} catch {}
export function select(row) {
  if (!complete(row)) throw Error("incomplete");
  const next = { ...active, [row.type]: row.id };
  writeFileSync(config + ".tmp", JSON.stringify(next));
  renameSync(config + ".tmp", config);
  Object.assign(active, next);
}
export function chatFiles(id) {
  const { files } = find(id);
  return [file(files.llm), file(files.llm_vision)];
}
export async function imageConfig(id) {
  const row = find(id);
  if (row.type !== "image" || !complete(row)) throw Error("incomplete");
  const models = {};
  for (const [slot, key] of Object.entries(row.files)) {
    const dir = slots[slot];
    mkdirSync(join(root, dir), { recursive: true });
    const relative = dir + "/" + assets[key][0],
      dest = join(root, relative);
    if (!bytes(dest)) linkSync(file(key), dest);
    if (statSync(dest).ino !== statSync(file(key)).ino) throw Error("conflict");
    models[slot] = relative;
  }
  const api = "http://127.0.0.1:8368/sdcpp/v1/";
  const refresh = await fetch(api + "models/refresh", {
    method: "POST",
    signal: AbortSignal.timeout(5000),
  });
  if (!refresh.ok) throw Error("catalog");
  const data = await (
    await fetch(api + "model-files", { signal: AbortSignal.timeout(5000) })
  ).json();
  if (
    !Object.values(models).every((id) =>
      data.files.some((entry) => entry.id === id),
    )
  )
    throw Error("catalog");
  return { recipe: row.recipe, models };
}
const disk = () => {
  const d = statfsSync(root);
  return d.bavail * d.bsize;
};
let transfer = null;
const savedBytes = (k) =>
  installed(k)
    ? assets[k][1]
    : Math.min(assets[k][1], bytes(file(k) + ".part"));
const sum = (row, get) => components(row).reduce((n, k) => n + get(k), 0);
async function download(row, task) {
  for (const key of components(row)) {
    if (installed(key)) continue;
    const [name, size, digest, url] = assets[key],
      dest = file(key),
      partial = dest + ".part";
    if (bytes(dest) > 0) throw Error("conflict");
    task.file = name;
    task.signal.throwIfAborted();
    if (bytes(partial) < size) {
      task.phase = "downloading";
      await new Promise((resolve, reject) => {
        const proc = spawn(
          "/usr/bin/curl",
          [
            "-q",
            "-fLsS",
            "--proto",
            "=https",
            "--proto-redir",
            "=https",
            "--retry",
            "3",
            "--retry-delay",
            "2",
            "--connect-timeout",
            "25",
            "--speed-limit",
            "1024",
            "--speed-time",
            "70",
            "--max-filesize",
            String(size),
            "-C",
            "-",
            "-o",
            partial,
            "https://huggingface.co/" + url + "?download=true",
          ],
          { stdio: "ignore" },
        );
        const stop = () => proc.kill("SIGTERM");
        task.signal.addEventListener("abort", stop, { once: true });
        proc.on("error", () => reject(Error("network")));
        proc.on("close", (code) => {
          task.signal.removeEventListener("abort", stop);
          code === 0 ? resolve() : reject(Error("network"));
        });
      });
    }
    task.signal.throwIfAborted();
    if (bytes(partial) !== size) throw Error("network");
    task.phase = "verifying";
    task.checked = 0;
    task.checkTotal = size;
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(partial, {
      signal: task.signal,
    })) {
      hash.update(chunk);
      task.checked += chunk.length;
    }
    if (hash.digest("hex") !== digest) {
      unlinkSync(partial);
      throw Error("checksum");
    }
    task.signal.throwIfAborted();
    linkSync(partial, dest);
    unlinkSync(partial);
  }
}
export function manageDownload(action, row) {
  if (action === "pause") {
    if (transfer?.id === row.id) transfer.controller.abort();
    return;
  }
  if (transfer?.busy) throw Error("busy");
  if (complete(row)) return;
  if (disk() < sum(row, (k) => assets[k][1] - savedBytes(k)) + 1024 ** 3)
    throw Error("disk");
  const controller = new AbortController();
  const task = {
    id: row.id,
    controller,
    signal: controller.signal,
    busy: true,
    phase: "downloading",
  };
  transfer = task;
  download(row, task)
    .then(() => (task.phase = "done"))
    .catch((err) => {
      task.phase = task.signal.aborted ? "paused" : "failed";
      task.error = err.message;
    })
    .finally(() => (task.busy = false));
}
const exec = promisify(execFile);
async function memory(chatPid) {
  const { stdout } = await exec("/bin/ps", ["-axo", "pid=,rss=,command="], {
    maxBuffer: 16 * 1024 ** 2,
  });
  let chat = 0,
    image = 0;
  for (const line of stdout.split("\n")) {
    const m = line.trim().match(/^(\d+)\s+(\d+)\s+(.+)/);
    if (!m) continue;
    if (+m[1] === chatPid) chat = Number(m[2]) * 1024;
    if (
      /^(?:\S*\/)?sd-server\s/.test(m[3]) &&
      m[3].includes("--listen-port 8368")
    )
      image = Number(m[2]) * 1024;
  }
  return { chat, image, total: totalmem() };
}
export async function status(chatPid) {
  const rss = await memory(chatPid);
  return {
    rss,
    free: disk(),
    active,
    models: catalog.map((row) => {
      const task = transfer?.id === row.id ? transfer : null;
      return {
        id: row.id,
        type: row.type,
        name: row.name,
        variant: row.variant,
        size: sum(row, (k) => assets[k][1]),
        primary: assets[components(row)[0]][1],
        partial: components(row).some(
          (k) => !installed(k) && savedBytes(k) > 0,
        ),
        saved: sum(row, savedBytes),
        installed: complete(row),
        phase: task?.phase,
        error: task?.error,
        checked: task?.checked,
        checkTotal: task?.checkTotal,
        source:
          "https://huggingface.co/" +
          assets[components(row)[0]][3].split("/resolve/")[0],
      };
    }),
  };
}
