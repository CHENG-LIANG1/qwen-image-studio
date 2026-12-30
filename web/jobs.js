import { t } from "./locale";
export async function request(path, options) {
  const response = await fetch("/sdcpp/v1/" + path, {
    ...options,
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw Object.assign(
      new Error(data.error?.message || t("服务请求失败 ") + response.status),
      { status: response.status },
    );
  return data;
}
export function submit({ prompt, size, photos, model }) {
  const [width, height] = size.split("x").map(Number);
  return request("img_gen", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      prompt,
      width,
      height,
      ref_images: photos,
      preview: "proj",
      preview_interval: 1,
      seed: -1,
      sample_params:
        model?.recipe === "flux2-klein-4b"
          ? {
              sample_steps: 4,
              sample_method: "euler",
              guidance: { txt_cfg: 1, img_cfg: 1 },
            }
          : {
              sample_steps: 8,
              sample_method: "euler",
              guidance: { txt_cfg: 1, img_cfg: 1 },
              custom_sigmas: [
                1, 0.978453, 0.95418, 0.926626, 0.89508, 0.845148, 0.704534,
                0.414568, 0,
              ],
            },
    }),
  });
}
export const stages = {
  loading: "加载权重",
  tiling: "分块解码",
  queued: "排队中",
  waiting: "等待推理资源",
  preparing: "加载模型",
  conditioning: "理解提示词",
  vae_encode: "读取参考图",
  sampling: "采样中",
  vae_decode: "解码图像",
  encoding: "输出图片",
};
export function time(ms) {
  const seconds = Math.floor(ms / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
