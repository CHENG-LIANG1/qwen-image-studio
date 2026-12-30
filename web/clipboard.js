import { t } from "./locale";
export const imageTypes = ["image/jpeg", "image/png", "image/webp"];
const hint = () =>
  t("请在 Google Photos 中打开大图，右键选择「复制图片」，再回到这里粘贴。");

function imageSource(value) {
  if (!value || /\s/.test(value)) return false;
  if (/^data:image\/(png|jpeg|webp);base64,/i.test(value)) return true;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      /^(lh\d+|photos|photos-[a-z0-9-]+)\.googleusercontent\.com$/.test(
        url.hostname,
      )
    );
  } catch {
    return false;
  }
}
export function sources(html, uri, text) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const images = Array.from(
    template.content.querySelectorAll("img[src]"),
    (img) => img.getAttribute("src"),
  ).filter(imageSource);
  if (images.length) return [...new Set(images)];
  const links = (uri || text)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
  if (links.length && links.every(imageSource)) return [...new Set(links)];
  if (
    links.length === 1 &&
    /^https:\/\/(photos\.google\.com|photos\.app\.goo\.gl)\/\S+$/i.test(
      links[0],
    )
  )
    return [null];
  return [];
}
export async function resolveImage(value) {
  if (typeof value !== "string" && value !== null) return value;
  if (!value) throw Error(t("复制的是相册页面链接。") + hint());
  try {
    const response = await fetch(value, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error();
    const blob = await response.blob();
    if (!imageTypes.includes(blob.type)) throw Error();
    return blob;
  } catch {
    throw Error(t("图片地址无法直接读取。") + hint());
  }
}
export function pasteImages(data) {
  const files = Array.from(data.files).filter((f) =>
    imageTypes.includes(f.type),
  );
  if (files.length) return files;
  const items = Array.from(data.items || [])
    .filter((i) => i.kind === "file" && imageTypes.includes(i.type))
    .map((i) => i.getAsFile())
    .filter(Boolean);
  if (items.length) return items;
  const urls = sources(
    data.getData("text/html"),
    data.getData("text/uri-list"),
    data.getData("text/plain"),
  );
  return urls.length
    ? urls
    : Array.from(data.files).filter((f) => f.type.startsWith("image/"));
}
