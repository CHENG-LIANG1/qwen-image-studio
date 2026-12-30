import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import Fullscreen from "yet-another-react-lightbox/plugins/fullscreen";
import {
  Columns2,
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
export function Viewer({ viewer, close, edit, busy }) {
  const images = viewer.images;
  const [index, setIndex] = useState(viewer.index);
  const [scale, setScale] = useState(1);
  const zoom = useRef(null);
  const strip = useRef(null);
  const current = images[index];
  const [compare, toggle] = useState(false);
  const [divider, move] = useState(50);
  const before =
    current.inputs?.[0] ||
    current.original ||
    images.find((i) => i.id && i.id === current.parent);
  const single = images.length === 1;
  const slides = useMemo(
    () =>
      images.map((image) => ({
        src: image.src,
        alt: image.prompt || "参考图",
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
      className={single ? "photo-view single" : "photo-view multiple"}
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
        Close: "关闭",
        Next: "下一张",
        Previous: "上一张",
        "Enter Fullscreen": "全屏",
        "Exit Fullscreen": "退出全屏",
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
          before && (
            <button
              key="compare"
              aria-label="原图对比"
              title="原图对比"
              aria-pressed={compare}
              onClick={() => {
                zoom.current?.changeZoom(1);
                toggle(!compare);
              }}
            >
              <Columns2 />
            </button>
          ),
          !compare && (
            <div className="scale-tools" key="zoomTools">
              <button
                aria-label="缩小"
                disabled={scale <= 1}
                onClick={() => zoom.current?.zoomOut()}
              >
                <Minus />
              </button>
              <button
                aria-label="适应窗口"
                title="适应窗口"
                onClick={() => zoom.current?.changeZoom(1)}
              >
                {Math.round(scale * 100)}%
              </button>
              <button aria-label="放大" onClick={() => zoom.current?.zoomIn()}>
                <Plus />
              </button>
            </div>
          ),
          <button
            className="viewer-edit"
            key="edit"
            aria-label="继续修改"
            disabled={busy}
            onClick={() => {
              close();
              edit(current);
            }}
          >
            <PencilLine />
            <span>继续修改</span>
          </button>,
          <a
            key="save"
            href={current.src}
            download={downloadName(current, index)}
            aria-label="下载"
            title="下载"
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
        controls: () =>
          compare && before ? (
            <div
              className="wipe"
              style={{ "--cut": divider + "%" }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                if (e.key !== "Escape") e.stopPropagation();
              }}
            >
              <img src={current.src} alt="生成结果" />
              <img src={before.src} alt="图 1" />
              <span>图 1</span>
              <span>结果</span>
              <i />
              <input
                type="range"
                aria-label="对比分界"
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
                  aria-label={"查看第 " + (n + 1) + " 张"}
                  onClick={() => setIndex(n)}
                >
                  <img loading="lazy" alt="" src={image.src} />
                </button>
              ))}
            </div>
          ),
      }}
    />
  );
}
