import { Notice } from "./controls";
import { useEffect, useState } from "react";
import { Button } from "./controls";
import { Progress } from "./ui/progress";
import { language } from "./locale";
import {
  Download,
  Pause,
  Check,
  ExternalLink,
  Cpu,
  HardDrive,
  MessageCircle,
  Image as Photo,
} from "lucide-react";
const endpoint = "http://127.0.0.1:8369/models";
const bytes = (v) =>
  v < 1048576
    ? Math.round(v / 1024) + " KiB"
    : v >= 1073741824
      ? (v / 1073741824).toFixed(2) + " GiB"
      : Math.round(v / 1048576) + " MiB";
async function api(action = "") {
  const response = await fetch(endpoint + action, {
    method: "POST",
    signal: AbortSignal.timeout(action ? 100000 : 6000),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error);
  return data;
}
export function useModels(open) {
  const [info, set] = useState();
  const [error, warn] = useState("");
  const [waiting, setWaiting] = useState("");
  useEffect(() => {
    let live = true,
      timer;
    async function poll() {
      try {
        const data = await api();
        if (live) set(data);
      } catch {
        if (live) set(null);
      }
      if (live && open) timer = setTimeout(poll, 1100);
    }
    poll();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [open, waiting]);
  async function act(action, id) {
    setWaiting(id);
    warn("");
    try {
      await api("/" + action + "/" + id);
    } catch (e) {
      warn(e.message);
    } finally {
      setWaiting("");
    }
  }
  const current = (type) =>
    info?.models.find((m) => m.id === info.active[type]);
  return { info, error, waiting, act, current };
}
export function Models({ state, job }) {
  const { info, error, waiting, act } = state;
  const en = language === "en";
  const [type, choose] = useState("chat");
  if (info === null)
    return (
      <Notice>
        {en
          ? "Model service unavailable. Retrying… Check the local launcher."
          : "模型管理服务未连接，正在重试。请检查本机启动脚本是否正在运行。"}
      </Notice>
    );
  if (!info)
    return (
      <Notice>
        {en ? "Connecting to the model manager…" : "正在连接模型管理服务…"}
      </Notice>
    );
  const { rss, free, models, active, loaded, switching } = info;
  const failures = {
    disk: en ? "Not enough disk space" : "可用空间不足，请至少预留 1 GiB",
    network: en
      ? "Download interrupted. Resume to retry."
      : "下载中断，点击继续重试",
    checksum: en
      ? "Checksum mismatch. Please download again."
      : "文件校验失败，请重新下载",
    conflict: en
      ? "File conflict. Existing file kept."
      : "文件冲突，已保留已有文件",
    catalog: en ? "Image model unavailable" : "绘图服务未识别模型",
    incomplete: en ? "Download the model first." : "请先下载完整的模型文件",
    busy: en ? "Another download is active" : "已有下载在进行中",
  };
  const downloading = models.find((m) =>
    ["downloading", "verifying"].includes(m.phase),
  );
  const disabled = !!(waiting || info.running || job);
  const p = job?.progress;
  return (
    <>
      <div className="resources">
        <div>
          <HardDrive />
          {en ? "Free disk" : "磁盘可用"} <b>{bytes(free)}</b>
        </div>
        <div>
          <Cpu />
          {en ? "Process RSS" : "进程常驻内存"} <b>{bytes(rss[type])}</b>
        </div>
      </div>
      <div className="model-tabs">
        {["chat", "image"].map((key) => (
          <Button
            key={key}
            aria-pressed={type === key}
            onClick={() => choose(key)}
          >
            {key === "chat" ? <MessageCircle /> : <Photo />}
            {key === "chat"
              ? en
                ? "Chat"
                : "聊天模型"
              : en
                ? "Images"
                : "生图模型"}
          </Button>
        ))}
      </div>
      {error && (
        <Notice error>
          {failures[error] ||
            (en
              ? "Switch failed. Check the runtime and model files."
              : "操作失败，请检查本机推理服务与模型文件。")}
        </Notice>
      )}
      {models
        .filter((m) => m.type === type)
        .map((m) => {
          const selected = active[type] === m.id,
            chat = type === "chat";
          const switchingHere = switching === m.id;
          const loading =
            switchingHere ||
            (selected &&
              (chat ? info.loading && !switching : job && !job.chat));
          const transfer = downloading?.id === m.id,
            verify = m.phase === "verifying";
          const percent = transfer
            ? Math.min(
                100,
                Math.floor(
                  100 * (verify ? m.checked / m.checkTotal : m.saved / m.size),
                ),
              )
            : loading && !chat && p?.total > 0
              ? Math.round((100 * p.completed) / p.total)
              : null;
          const title = transfer
            ? verify
              ? en
                ? "Verifying"
                : "校验文件"
              : en
                ? "Downloading"
                : "下载中"
            : loading
              ? chat
                ? en
                  ? "Loading"
                  : "正在加载"
                : p?.stage === "sampling"
                  ? en
                    ? "Sampling"
                    : "采样中"
                  : en
                    ? "Image pipeline"
                    : "绘图中"
              : selected
                ? chat && loaded
                  ? en
                    ? "Loaded"
                    : "已加载"
                  : en
                    ? "Selected · on demand"
                    : "已选 · 按需加载"
                : m.installed
                  ? en
                    ? "Installed"
                    : "已下载"
                  : (en ? "To download " : "需下载 ") + bytes(m.size - m.saved);
          return (
            <div
              key={m.id}
              className={"weight" + (selected ? " chosen" : "")}
              data-model={m.id}
            >
              <div className="weight-row">
                <div className="weight-name">
                  <strong>{m.name}</strong>
                  <small>{m.variant}</small>
                  <Button asChild title={en ? "Model source" : "模型来源"}>
                    <a
                      aria-label={en ? "Model source" : "模型来源"}
                      target="_blank"
                      rel="noreferrer"
                      href={m.source}
                    >
                      <ExternalLink />
                    </a>
                  </Button>
                </div>
                {transfer ? (
                  <Button
                    disabled={!!waiting}
                    onClick={() => act("pause", m.id)}
                  >
                    <Pause />
                    {en ? "Pause" : "暂停"}
                  </Button>
                ) : m.installed ? (
                  selected && (!chat || loaded) ? (
                    <span className="selected">
                      <Check />
                      {en ? "Selected" : "已选择"}
                    </span>
                  ) : (
                    <Button
                      disabled={disabled}
                      onClick={() => act("activate", m.id)}
                    >
                      {selected
                        ? en
                          ? "Load"
                          : "加载"
                        : en
                          ? "Switch"
                          : "切换"}
                    </Button>
                  )
                ) : (
                  <Button
                    disabled={!!waiting || !!downloading}
                    onClick={() => act("download", m.id)}
                  >
                    <Download />
                    {m.partial
                      ? en
                        ? "Resume"
                        : "继续"
                      : en
                        ? "Download"
                        : "下载"}
                  </Button>
                )}
              </div>
              <div className="weight-meta">
                <span>
                  {bytes(m.size)} · {en ? "main" : "主文件"} {bytes(m.primary)}
                </span>
                <span>
                  {title} {transfer && !verify ? bytes(m.saved) + " · " : ""}
                  {percent !== null ? percent + "%" : ""}
                </span>
              </div>
              {(transfer || loading) && (
                <Progress
                  aria-label={title}

                  value={percent}
                />
              )}
              {m.phase === "failed" && (
                <Notice error>{failures[m.error] || failures.network}</Notice>
              )}
            </div>
          );
        })}
      <p className="model-help">
        {en
          ? "Sizes include shared files. RSS includes the runtime and may exclude GPU allocations. Image weights load on the next generation."
          : "总大小包含共享组件。常驻内存包含推理程序，可能不含全部 GPU 占用。生图模型在下次生成时加载。"}
      </p>
    </>
  );
}
