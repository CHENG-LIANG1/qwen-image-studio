import { t, language } from "./locale";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import Fullscreen from "yet-another-react-lightbox/plugins/fullscreen";
import {
  Columns2,
  Info,
  Copy,
  Check,
  PencilLine,
  ChevronLeft,
  ChevronRight,
  X,
  Minus,
  Plus,
  Download,
  Maximize,
  Minimize,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

function downloadName(image, index) {
  const extension = image.src.startsWith("data:image/jpeg")
    ? "jpg"
    : image.src.startsWith("data:image/webp")
      ? "webp"
      : "png";
  return (
    "Qwen-" +
    String(image.id || index + 1).replace(/\.png$/i, "") +
    "." +
    extension
  );
}
function Details({ image, inputs, inspect, close, actions }) {
  const [status, setStatus] = useState("");
  return (
    <section
      className="photo-details"
      aria-label={t("作品详情")}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="row">
        <strong>{t("作品详情")}</strong>
        <button aria-label={t("收起详情")} onClick={close}>
          <X />
        </button>
      </div>
      {image.prompt && (
        <>
          <h3>{t("提示词")}</h3>
          <p>{image.prompt}</p>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(image.prompt);
                setStatus(t("已复制"));
              } catch {
                setStatus(t("请手动复制"));
              }
            }}
          >
            {status === t("已复制") ? <Check /> : <Copy />}
            {status || t("复制提示词")}
          </button>
        </>
      )}
      {actions}
      <dl>
        {image.size && (
          <>
            <dt>{t("尺寸")}</dt>
            <dd>{image.size.replace("x", " × ")}</dd>
          </>
        )}
        {image.created > 0 && (
          <>
            <dt>{t("创建时间")}</dt>
            <dd>
              {new Date(image.created).toLocaleString(
                language === "en" ? "en-US" : "zh-CN",
                {
                  hour12: false,
                },
              )}
            </dd>
          </>
        )}
        {image.duration > 0 && (
          <>
            <dt>{t("生成耗时")}</dt>
            <dd>
              {(image.duration / 1000).toFixed(1)} {t("秒")}
            </dd>
          </>
        )}
        {image.split > 0 && (
          <>
            <dt>{t("上下组合")}</dt>
            <dd>
              {image.split}% / {100 - image.split}%
            </dd>
          </>
        )}
      </dl>
      {inputs.length > 0 && (
        <>
          <h3>{t("与参考图对比")}</h3>
          <div className="source-list">
            {inputs.map((source, n) => (
              <button key={n} onClick={() => inspect(n)}>
                <img src={source.src} alt="" />
                {t("图")} {n + 1}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
export function Viewer({ viewer, close, edit, busy, actions }) {
  const images = viewer.images;
  const [index, setIndex] = useState(viewer.index);
  const [scale, setScale] = useState(1);
  const zoom = useRef(null);
  const strip = useRef(null);
  const current = images[index];
  const [compare, toggle] = useState(false);
  const [divider, move] = useState(50);
  const [details, showDetails] = useState(
    () => viewer.gallery && window.innerWidth > 900,
  );
  const [source, pick] = useState(0);
  const inputs = current.inputs?.length
    ? current.inputs
    : [
        current.original || images.find((i) => i.id && i.id === current.parent),
      ].filter(Boolean);
  const before = inputs[source] || inputs[0];
  function inspect(n) {
    pick(n);
    move(50);
    showDetails(false);
    zoom.current?.changeZoom(1);
    toggle(true);
  }
  useEffect(() => {
    pick(0);
    toggle(false);
    move(50);
  }, [index]);
  const single = images.length === 1;
  const slides = useMemo(
    () =>
      images.map((image) => ({
        src: image.src,
        alt: image.prompt || t("参考图"),
      })),
    [images],
  );
  useEffect(() => {
    strip.current?.children[index]?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }, [index]);
  return (
    <Lightbox
      open
      close={close}
      index={index}
      slides={slides}
      plugins={[Zoom, Fullscreen]}
      className={
        "photo-view " +
        (single ? "single" : "multiple") +
        (details ? " has-details" : "")
      }
      on={{
        view: ({ index: n }) => {
          if (n !== index) {
            toggle(false);
            setIndex(n);
          }
        },
        zoom: ({ zoom }) => setScale(zoom),
      }}
      carousel={{ finite: true, padding: 0, preload: 1 }}
      animation={{ fade: 145, swipe: 210, zoom: 180 }}
      controller={{ closeOnBackdropClick: true }}
      zoom={{
        ref: zoom,
        scrollToZoom: true,
        maxZoomPixelRatio: 5,
        zoomInMultiplier: 1.5,
      }}
      labels={{
        Close: t("关闭"),
        Next: t("下一张"),
        Previous: t("上一张"),
        "Enter Fullscreen": t("全屏"),
        "Exit Fullscreen": t("退出全屏"),
      }}
      toolbar={{
        buttons: [
          <div key="meta" className="photo-info">
            {!single && (
              <span>
                {index + 1} / {images.length}
              </span>
            )}
            <span>{current.size?.replace("x", " × ")}</span>
          </div>,
          <button
            key="detail"
            title={t("作品详情")}
            aria-label={t("作品详情")}
            aria-pressed={details}
            onClick={() => {
              toggle(false);
              showDetails(!details);
            }}
          >
            <Info />
          </button>,
          before && (
            <button
              key="compare"
              aria-label={t("原图对比")}
              title={t("原图对比")}
              aria-pressed={compare}
              onClick={() => {
                if (compare) toggle(false);
                else inspect(0);
              }}
            >
              <Columns2 />
            </button>
          ),
          !compare && (
            <div className="scale-tools" key="zoomTools">
              <button
                aria-label={t("缩小")}
                disabled={scale <= 1}
                onClick={() => zoom.current?.zoomOut()}
              >
                <Minus />
              </button>
              <button
                aria-label={t("适应窗口")}
                title={t("适应窗口")}
                onClick={() => zoom.current?.changeZoom(1)}
              >
                {Math.round(scale * 100)}%
              </button>
              <button
                aria-label={t("放大")}
                onClick={() => zoom.current?.zoomIn()}
              >
                <Plus />
              </button>
            </div>
          ),
          <button
            className="viewer-edit"
            key="edit"
            aria-label={t("继续修改")}
            disabled={busy}
            onClick={() => {
              close();
              edit(current);
            }}
          >
            <PencilLine />
            <span>{t("继续修改")}</span>
          </button>,
          <a
            key="save"
            href={current.src}
            download={downloadName(current, index)}
            aria-label={t("下载")}
            title={t("下载")}
          >
            <Download />
          </a>,
          "fullscreen",
          "close",
        ],
      }}
      render={{
        buttonZoom: () => null,
        ...(single || compare
          ? { buttonPrev: () => null, buttonNext: () => null }
          : {}),
        iconPrev: () => <ChevronLeft />,
        iconNext: () => <ChevronRight />,
        iconClose: () => <X />,
        iconEnterFullscreen: () => <Maximize />,
        iconExitFullscreen: () => <Minimize />,
        controls: () => (
          <>
            {details && (
              <Details
                key={index}
                image={current}
                actions={actions(current)}
                inputs={inputs}
                inspect={inspect}
                close={() => showDetails(false)}
              />
            )}
            {compare && before ? (
              <div
                className="wipe"
                style={{ "--cut": divider + "%" }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key !== "Escape") e.stopPropagation();
                }}
              >
                <img src={current.src} alt={t("生成结果")} />
                <img src={before.src} alt={t("图 ") + (source + 1)} />
                <span>
                  {t("图")} {source + 1}
                </span>
                <span>{t("结果")}</span>
                <i />
                <input
                  type="range"
                  aria-label={t("对比分界")}
                  value={divider}
                  min="0"
                  max="100"
                  onChange={(e) => move(e.target.value)}
                />
              </div>
            ) : single ? null : (
              <div
                className="filmstrip"
                ref={strip}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                {images.map((image, n) => (
                  <button
                    key={n}
                    aria-current={index === n}
                    aria-label={t("查看第 ") + (n + 1) + t(" 张")}
                    onClick={() => setIndex(n)}
                  >
                    <img loading="lazy" alt="" src={image.src} />
                  </button>
                ))}
              </div>
            )}
          </>
        ),
      }}
    />
  );
}
