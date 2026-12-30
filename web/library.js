import { t } from "./locale";
const db = new Promise((resolve, reject) => {
  const req = indexedDB.open("qwen-studio", 1);
  req.onupgradeneeded = () =>
    req.result.createObjectStore("images", { keyPath: "id" });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
export async function library(method, value) {
  const tx = (await db).transaction(
    "images",
    method === "getAll" ? "readonly" : "readwrite",
  );
  const req = tx
    .objectStore("images")
    [method](...(value === undefined ? [] : [value]));
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}
export function asData(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
export const initial = window.localImages || [];
export function renderSize(size) {
  const [width, height] = size.split("x").map(Number);
  const ratio = Math.min(
    1,
    1024 / Math.sqrt(width * height),
    1536 / Math.max(width, height),
  );
  return [width, height]
    .map((n) => Math.max(128, Math.round((n * ratio) / 16) * 16))
    .join("x");
}
export async function exactImage(src, size) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const [width, height] = size.split("x").map(Number);
  if (img.naturalWidth === width && img.naturalHeight === height) return src;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, width, height);
  const result = canvas.toDataURL("image/png");
  if (result === "data:,") throw Error(t("图片尺寸超出浏览器限制"));
  return result;
}

export async function removeConversation(rows) {
  const tx = (await db).transaction("images", "readwrite");
  const store = tx.objectStore("images");
  for (const { id, thread } of rows) {
    store.delete("memory:" + (thread || id));
    if (initial.some((image) => image.id === id))
      store.put({ id, removed: true });
    else store.delete(id);
  }
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
}
