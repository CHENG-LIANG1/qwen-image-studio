import { Button, Choice, Option, Range } from "./controls";
import { t } from "./locale";
import { useEffect, useState } from "react";
import { renderSize } from "./library";
import { Expand } from "lucide-react";
export async function combine(images, size, split) {
  const [width, height] = renderSize(size).split("x").map(Number);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const layers = await Promise.all(
    images.map(async (photo) => {
      const image = new Image();
      image.src = photo.src;
      await image.decode();
      return image;
    }),
  );
  const cut = Math.round((height * split) / 100);
  layers.forEach((image, index) => {
    const {
      x = 50,
      y = index ? 100 : 0,
      zoom = 100,
    } = images[index].crop || {};
    const scale =
      (Math.max(width / image.width, height / image.height) * zoom) / 100;
    const w = image.width * scale,
      h = image.height * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, index ? cut : 0, width, index ? height - cut : cut);
    ctx.clip();
    ctx.drawImage(
      image,
      ((width - w) * x) / 100,
      (index ? cut : 0) + (((index ? height - cut : cut) - h) * y) / 100,
      w,
      h,
    );
    ctx.restore();
  });
  return canvas.toDataURL("image/png");
}
export function Combination({ images, size, split, change, update, preview }) {
  const [layer, pick] = useState(0);
  const [source, setSource] = useState("");
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (split)
        combine(images, size, split)
          .then((src) => {
            if (active) setSource(src);
          })
          .catch(() => {
            if (active) setSource("");
          });
    }, 70);
    return () => {
      clearTimeout(timer);
      active = false;
    };
  }, [images, size, split]);
  return (
    <div className="combine">
      <label>
        {t("组合方式")}
        <Choice
          aria-label={t("组合方式")}
          value={split ? "split" : "auto"}
          onChange={(e) => change(e.target.value === "split" ? 50 : 0)}
        >
          <Option value="auto">{t("多图参考")}</Option>
          <Option value="split">{t("上下组合")}</Option>
        </Choice>
      </label>
      {split > 0 && (
        <>
          <label>
            {t("图 1 上方")} {split}%
            <Range
              aria-label={t("上下分界")}

              min={10}
              max={90}
              value={split}
              onChange={(e) => change(Number(e.target.value))}
            />
            {t("图 2 下方")} {100 - split}%
          </label>
          <div className="positioning">
            <div className="crop-fields">
              <div className="row">
                {[t("上图"), t("下图")].map((name, i) => (
                  <Button
                    key={i}
                    type="button"
                    aria-pressed={i === layer}
                    onClick={() => pick(i)}
                  >
                    {name}
                  </Button>
                ))}
                <Button
                  type="button"
                  onClick={() =>
                    update(
                      images.map((photo, i) =>
                        i === layer ? { ...photo, crop: undefined } : photo,
                      ),
                    )
                  }
                >
                  {t("重置")}
                </Button>
              </div>
              {[
                ["zoom", t("缩放"), 100, 250, 100],
                ["x", t("水平"), 0, 100, 50],
                ["y", t("垂直"), 0, 100, layer ? 100 : 0],
              ].map(([key, title, min, max, def]) => {
                const value = images[layer].crop?.[key] ?? def;
                return (
                  <label key={key}>
                    {title}
                    <Range
                      aria-label={title}

                      min={min}
                      max={max}
                      value={value}
                      onChange={(e) =>
                        update(
                          images.map((photo, i) =>
                            i === layer
                              ? {
                                  ...photo,
                                  crop: {
                                    ...photo.crop,
                                    [key]: Number(e.target.value),
                                  },
                                }
                              : photo,
                          ),
                        )
                      }
                    />
                    <small>{value}%</small>
                  </label>
                );
              })}
            </div>
            {source && (
              <Button
                type="button"
                onClick={() =>
                  preview([{ src: source, size: renderSize(size) }])
                }
              >
                <img src={source} alt={t("拼合底图")} />
                <Expand />
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
