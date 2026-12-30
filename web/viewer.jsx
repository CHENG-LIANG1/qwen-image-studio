import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import { toast } from "sonner";
import { Button, Range } from "./controls";
import { t, language } from "./locale";
import Lightbox, { useController } from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import Fullscreen from "yet-another-react-lightbox/plugins/fullscreen";
import {
  Columns2,
  Info,
  Copy,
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
        <Button
          title={t("收起详情")}
          aria-label={t("收起详情")}
          onClick={close}
        >
          <X />
        </Button>
      </div>
      {image.prompt && (
        <>
          <h3>{t("提示词")}</h3>
          <p>{image.prompt}</p>
          <Button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(image.prompt);
                toast.success(t("已复制"));
              } catch {
                toast.info(t("请手动复制"));
              }
            }}
          >
            <Copy />
            {t("复制提示词")}
          </Button>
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
              <Button key={n} onClick={() => inspect(n)}>
                <img src={source.src} alt="" />
                {t("图")} {n + 1}
              </Button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
function ViewerControl({ action, disabled }) {
  const controls = useController();
  const [label, Icon] =
    action === "close"
      ? [t("关闭"), X]
      : action === "prev"
        ? [t("上一张"), ChevronLeft]
        : [t("下一张"), ChevronRight];
  return (
    <Button
      disabled={disabled}
      className={
        "yarl__button" +
        (action === "close" ? " viewer-close" : " yarl__navigation_" + action)
      }
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        controls[action]();
      }}
    >
      <Icon />
    </Button>
  );
}
export function Viewer({ viewer, close, edit, busy, actions }) {
  const [host, setHost] = useState(null);
  const images = viewer.images;
  const [index, setIndex] = useState(viewer.index);
  const [scale, setScale] = useState(1);
  const [maxScale, setMaxScale] = useState(Infinity);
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
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        className="preview-dialog"
        showCloseButton={false}
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogTitle className="sr-only">{t("放大预览")}</DialogTitle>
        <div ref={setHost} />
        {host && (
          <Lightbox
            portal={{
              root: host,
              container: {
                role: "region",
                "aria-modal": undefined,
                "aria-label": t("放大预览"),
              },
            }}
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
              zoom: ({ zoom: level }) => {
                setScale(level);
                setMaxScale(zoom.current?.maxZoom ?? Infinity);
              },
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
                <Button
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
                </Button>,
                before && (
                  <Button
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
                  </Button>
                ),
                !compare && (
                  <div className="scale-tools" key="zoomTools">
                    <Button
                      title={t("缩小")}
                      aria-label={t("缩小")}
                      disabled={scale <= 1}
                      onClick={() => zoom.current?.zoomOut()}
                    >
                      <Minus />
                    </Button>
                    <Button
                      aria-label={t("适应窗口")}
                      title={t("适应窗口")}
                      onClick={() => zoom.current?.changeZoom(1)}
                    >
                      {Math.round(scale * 100)}%
                    </Button>
                    <Button
                      disabled={scale >= maxScale}
                      title={t("放大")}
                      aria-label={t("放大")}
                      onClick={() => zoom.current?.zoomIn()}
                    >
                      <Plus />
                    </Button>
                  </div>
                ),
                <Button
                  className="viewer-edit"
                  key="edit"
                  title={t("继续修改")}
                  aria-label={t("继续修改")}
                  disabled={busy}
                  onClick={() => {
                    close();
                    edit(current);
                  }}
                >
                  <PencilLine />
                  <span>{t("继续修改")}</span>
                </Button>,
                <Button key="save" asChild title={t("下载")}>
                  <a
                    href={current.src}
                    download={downloadName(current, index)}
                    aria-label={t("下载")}
                  >
                    <Download />
                  </a>
                </Button>,
                "fullscreen",
                "close",
              ],
            }}
            render={{
              buttonZoom: () => null,
              buttonPrev: () =>
                single || compare ? null : (
                  <ViewerControl action="prev" disabled={index === 0} />
                ),
              buttonNext: () =>
                single || compare ? null : (
                  <ViewerControl
                    action="next"
                    disabled={index === images.length - 1}
                  />
                ),
              buttonClose: () => <ViewerControl key="close" action="close" />,
              buttonFullscreen: ({ fullscreen, disabled, enter, exit }) => {
                const label = fullscreen ? t("退出全屏") : t("全屏");
                return disabled ? null : (
                  <Button
                    className="yarl__button"
                    title={label}
                    aria-label={label}
                    onClick={fullscreen ? exit : enter}
                  >
                    {fullscreen ? <Minimize /> : <Maximize />}
                  </Button>
                );
              },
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
                      <Range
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
                        <Button
                          key={n}
                          aria-current={index === n}
                          aria-label={t("查看第 ") + (n + 1) + t(" 张")}
                          onClick={() => setIndex(n)}
                        >
                          <img loading="lazy" alt="" src={image.src} />
                        </Button>
                      ))}
                    </div>
                  )}
                </>
              ),
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
