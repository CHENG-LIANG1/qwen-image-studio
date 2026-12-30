import { TypingIndicator } from "./ui/typing-indicator";
import { TooltipProvider } from "./ui/tooltip";
import { Toaster } from "./ui/sonner";
import { toast } from "sonner";
import { Notice } from "./controls";
import { useModels } from "./models";
import { Button, Choice, Option, Range, Input, Textarea } from "./controls";
import { t, language, setLanguage } from "./locale";
import { SettingsDialog } from "./settings";
import { Settings2, Brain } from "lucide-react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { route, latest, converse, unload } from "./chat";
import { Decision, More } from "./menu";
import {
  Layers,
  SquarePen,
  Reply,
  Quote,
  SquareDashed,
  CalendarDays,
  Heart,
  LayoutGrid,
  Grid3X3,
  ArrowUpDown,
} from "lucide-react";
import { combine, Combination } from "./combine";
import { Viewer } from "./viewer";
import { removeConversation } from "./library";
import { useMemo, useSyncExternalStore } from "react";
import { Search, RefreshCw, ArrowDown, Expand } from "lucide-react";
import { imageTypes, pasteImages, resolveImage } from "./clipboard";
import { exactImage, renderSize } from "./library";
import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  AssistantRuntimeProvider,
  AuiIf,
  SuggestionPrimitive,
  useAuiState,
  ComposerPrimitive,
  useExternalStoreRuntime,
  ThreadPrimitive,
  ThreadListPrimitive,
  ThreadListItemPrimitive,
  MessagePrimitive,
  ActionBarPrimitive,
  AttachmentPrimitive,
} from "@assistant-ui/react";
import {
  Plus,
  Images,
  PanelLeft,
  MessageSquare,
  Download,
  ImagePlus,
  ArrowUp,
  Square,
  PencilLine,
  X,
  ArrowLeft,
  Copy,
  Scan,
  Columns2,
  ChevronDown,
  ChevronRight,
  Undo2,
  Trash2,
} from "lucide-react";

import { submit, request, time, stages } from "./jobs";
import { library, initial, asData } from "./library";

const dateLabel = () =>
  new Intl.DateTimeFormat(language === "en" ? "en-US" : "zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

const sizes = [
  "768x768",
  "576x768",
  "768x576",
  "640x832",
  "832x640",
  "832x512",
  "512x512",
  "1024x1024",
];
function CodeBlock({ children }) {
  const [copied, copy] = useState(false);
  const ref = useRef(null);
  return (
    <div className="codebox">
      <Button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(ref.current.innerText);
            copy(true);
            setTimeout(() => copy(false), 2000);
          } catch {
            toast.info(t("请手动复制"));
          }
        }}
      >
        <Copy />
        {copied ? t("已复制") : language === "en" ? "Copy code" : "复制代码"}
      </Button>
      <pre ref={ref}>{children}</pre>
    </div>
  );
}
// Compact adaptation of Assistant UI Thread (MIT, see ui/LICENSE.assistant-ui).
function AssistantImage({ image }) {
  const running = useAuiState(
    (state) => state.message.status?.type === "running",
  );
  return <img src={image} alt={running ? t("生成预览") : t("生成结果")} />;
}
function AssistantText({ text }) {
  return (
    <div data-slot="aui_assistant-message-content" className="prose">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre: CodeBlock,
          img: ({ alt }) => <span>{alt}</span>,
          a: ({ href, children }) =>
            /^https?:\/\//.test(href || "") ? (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}
function SuggestionItem() {
  const title = useAuiState((s) => s.suggestion.title);
  return (
    <SuggestionPrimitive.Trigger
      send={false}
      render={<Button />}
      className="aui-thread-welcome-suggestion"
      aria-label={title}
      onClick={() =>
        requestAnimationFrame(() =>
          document.querySelector(".composer textarea")?.focus(),
        )
      }
    >
      <ChevronRight aria-hidden="true" />
      <SuggestionPrimitive.Title />
      <SuggestionPrimitive.Description className="suggestion-hint" />
    </SuggestionPrimitive.Trigger>
  );
}
function StopButton({ job }) {
  return (
    <ComposerPrimitive.Cancel
      render={<Button />}
      className="stop"
      aria-label={t("中断")}
      title={t("中断")}
      disabled={!job.chat && (!job.id || job.stopping || job.cancel_requested)}
    >
      <Square fill="currentColor" />
    </ComposerPrimitive.Cancel>
  );
}
function Thinking({ job, inGallery = false }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const duration = Math.max(0, Date.now() - job.localStart);
  const phase = job.phase || {};
  const p = job.progress || {};
  const chatStage =
    {
      loading: phase.model
        ? (language === "en" ? "Loading " : "正在加载 ") + phase.model
        : t("正在加载模型"),
      summary: t("正在整理对话"),
      summarized: t("摘要已保存"),
    }[phase.stage] || t("正在思考");
  const stopping = job.stopping || job.cancel_requested;
  const label = job.chat
    ? job.answer
      ? t("正在回答")
      : chatStage
    : stopping
      ? t("正在停止")
      : p.stage === "sampling"
        ? t("正在绘制")
        : t(stages[p.stage]) || job.phase || t("提交绘图任务");
  const progress =
    !job.chat &&
    !stopping &&
    p.total > 0 &&
    ["steps", "images", "tensors"].includes(p.unit);
  const count = progress ? Math.min(p.total, p.completed || 0) : 0;
  const status = (
    <>
      {!stopping && <TypingIndicator label={label} />}
      {(!job.chat || label !== t("正在思考")) && (
        <span
          className="stage-text"
          aria-hidden={!stopping}
          role={stopping ? "status" : undefined}
        >
          {label}
        </span>
      )}
      {progress && (
        <small>
          {p.unit === "steps" ? count + " / " + p.total + " · " : ""}
          {Math.round((100 * count) / p.total)}%
        </small>
      )}
      {job.chat && phase.stage === "summary" && phase.total > 1 && (
        <small>
          {phase.completed + 1} / {phase.total}
        </small>
      )}
      {job.queue_position > 0 && (
        <small>
          {t("队列位置")} {job.queue_position}
        </small>
      )}
      {duration >= 3000 && <time>{time(duration)}</time>}
    </>
  );
  return (
    <div className="thinking">
      {job.chat ? (
        <div className="stage-line">{status}</div>
      ) : (
        <details>
          <summary className="stage-line" aria-label={t("Thinking · 处理记录")}>
            {status}
            <ChevronRight />
          </summary>
          <div className="trace">
            {job.trace?.map(t).join("  →  ") || t("正在连接本机模型")}
          </div>
        </details>
      )}
      {inGallery && <StopButton job={job} />}
    </div>
  );
}
function Studio() {
  const [prefs, configure] = useState(() =>
    JSON.parse(localStorage.getItem("studioPrefs") || "{}"),
  );
  const [settings, showSettings] = useState(false);
  const models = useModels(!!settings);
  const [memories, setMemories] = useState({});
  function updatePrefs(changes) {
    const next = { ...prefs, ...changes };
    localStorage.setItem("studioPrefs", JSON.stringify(next));
    setLanguage(next.language);
    configure(next);
    if (changes.defaultMode) setMode(changes.defaultMode);
  }
  const [mode, setMode] = useState(
    () => sessionStorage.getItem("studioMode") || prefs.defaultMode || "自动",
  );
  useEffect(() => {
    sessionStorage.setItem("studioMode", mode);
  }, [mode]);
  const abortChat = useRef(null);
  const [split, setSplit] = useState(0);
  const [query, search] = useState("");
  const [titles, setTitles] = useState(() =>
    JSON.parse(localStorage.getItem("qwenTitles") || "{}"),
  );
  const [viewer, setViewer] = useState(null);
  const [items, setItems] = useState([]),
    [current, select] = useState(
      () =>
        sessionStorage.getItem("thread") ||
        initial[0]?.id ||
        crypto.randomUUID(),
    ),
    [gallery, showGallery] = useState(false);
  const [refs, setRefs] = useState([]),
    [size, setSize] = useState("768x768"),
    [compare, setCompare] = useState(false);
  const [job, setJob] = useState(() =>
    JSON.parse(sessionStorage.getItem("active") || "null"),
  );
  const [notice, note] = useState(""),
    [drag, setDrag] = useState(false);
  const imports = useRef(Promise.resolve());
  const [reading, setReading] = useState(false);
  const input = useRef(),
    busy = !!job;
  const ref = refs[0];
  const outputSize = size === "original" ? ref?.size || "768x768" : size;
  const [collapsed, collapse] = useState(() => window.innerWidth < 760);

  const [ready, setReady] = useState(false);
  const [selection, choose] = useState(null);
  const drafts = useRef(new Map());
  const history = items.filter((i) => !i.temporary);
  const list = history.filter((i) => !i.chat);
  const [librarySearch, setLibrarySearch] = useState("");
  const [category, setCategory] = useState("全部");
  const [compact, setCompact] = useState(
    () => localStorage.getItem("compact") === "1",
  );
  const [square, setSquare] = useState(
    () => localStorage.getItem("square") === "1",
  );
  const [tile, setTile] = useState(
    () => Number(localStorage.getItem("tile")) || 260,
  );
  const [visibleDate, setVisibleDate] = useState("");
  function trackDate(e) {
    const el = e.currentTarget;
    const line =
      el.querySelector(".library-tools").getBoundingClientRect().bottom + 28;
    let date = "";
    for (const section of el.querySelectorAll(".day")) {
      if (section.getBoundingClientRect().top > line) break;
      date = section.dataset.date;
    }
    if (
      el.scrollTop > 0 &&
      el.scrollTop + el.clientHeight >= el.scrollHeight - 2
    )
      date = el.querySelector(".day:last-child")?.dataset.date || date;
    setVisibleDate(date);
  }
  const [shape, changeShape] = useState("全部比例");
  const [oldest, setOldest] = useState(false);
  useEffect(
    () => setVisibleDate(""),
    [gallery, category, shape, librarySearch, oldest],
  );
  const [hearts, setHearts] = useState(() =>
    JSON.parse(localStorage.getItem("galleryHearts") || "[]"),
  );
  useEffect(() => {
    function sync(event) {
      if (event.key === "galleryHearts")
        setHearts(JSON.parse(event.newValue || "[]"));
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function favorite(id) {
    const ids = JSON.parse(localStorage.getItem("galleryHearts") || "[]");
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    localStorage.setItem("galleryHearts", JSON.stringify(next));
    setHearts(next);
  }
  function heartButton(id) {
    return (
      <Button data-favorite={hearts.includes(id)} onClick={() => favorite(id)}>
        <Heart fill={hearts.includes(id) ? "currentColor" : "none"} />
        {hearts.includes(id) ? t("取消收藏") : t("收藏作品")}
      </Button>
    );
  }
  useEffect(() => {
    if (!gallery) choose(null);
  }, [gallery]);
  const lookup = new Map(list.map((i) => [i.id, i]));
  const picked = selection?.map((id) => lookup.get(id)).filter(Boolean) || [];
  function addReferences(images) {
    if (!images.length) return;
    if (!refs.length) setSize("original");
    setRefs((old) => [...old, ...images]);
    setCompare(false);
    showGallery(false);
    requestAnimationFrame(() =>
      document.querySelector(".composer textarea")?.focus(),
    );
  }
  const displayed = list.filter((image) => {
    const kind =
      image.parent || image.original || image.inputs?.length ? "改图" : "生图";
    const [w, h] = image.size.split("x").map(Number);
    if (
      shape !== "全部比例" &&
      shape !== (w === h ? "方形" : w > h ? "横图" : "竖图")
    )
      return false;
    const text = [image.prompt, titles[image.thread || image.id], image.size]
      .join(" ")
      .toLowerCase();
    return (
      (category === "全部" ||
        kind === category ||
        (category === "收藏" && hearts.includes(image.id))) &&
      text.includes(librarySearch.trim().toLowerCase())
    );
  });
  if (oldest) displayed.reverse();
  const days = new Map();
  displayed.forEach((image, index) => {
    const label = image.created
      ? dateLabel().format(image.created)
      : t("历史作品");
    if (!days.has(label)) days.set(label, []);
    days.get(label).push({ image, index });
  });
  const threads = new Map();
  for (const image of history) {
    const key = image.thread || image.id;
    if (!threads.has(key)) threads.set(key, []);
    threads.get(key).push(image);
  }
  const turns = [...(threads.get(current) || [])].reverse();
  const cached = memories[current];
  const memory = cached?.ids.every((id, i) => turns[i]?.id === id)
    ? cached
    : null;
  async function clearMemory() {
    await library("delete", "memory:" + current);
    setMemories((old) => ({ ...old, [current]: null }));
  }
  async function stage(phase) {
    setJob((old) => (old?.chat ? { ...old, phase } : old));
    if (phase.summary) {
      const saved = {
        id: "memory:" + current,
        temporary: true,
        thread: current,
        summary: phase.summary,
        ids: turns
          .slice(0, (memory?.ids.length || 0) + phase.count)
          .map((row) => row.id),
      };
      await library("put", saved);
      setMemories((old) => ({ ...old, [current]: saved }));
    }
  }

  function preview(images, index = 0) {
    setViewer({ images, index, gallery });
  }
  const changes = useRef(null);
  useEffect(() => {
    const channel = new BroadcastChannel("qwen-gallery");
    changes.current = channel;
    channel.onmessage = ({ data }) => {
      const ids = new Set(data.removed);
      choose((old) => old?.filter((id) => !ids.has(id)) ?? null);
      setItems((old) => old.filter((row) => !ids.has(row.id)));
      if (data.thread) {
        drafts.current.delete(data.thread);
        if (
          sessionStorage.getItem("thread") === data.thread &&
          !sessionStorage.getItem("active")
        ) {
          select(crypto.randomUUID());
          setRefs([]);
          setSize("768x768");
          setCompare(false);
        }
      }
      setTitles(JSON.parse(localStorage.getItem("qwenTitles") || "{}"));
      setViewer((old) => (old?.images.some((i) => ids.has(i.id)) ? null : old));
    };
    return () => channel.close();
  }, []);
  const [decision, setDecision] = useState(null);
  function ask(config) {
    return new Promise((resolve) => setDecision({ ...config, resolve }));
  }
  async function removeSelection() {
    const selected = picked;
    if (
      !selected.length ||
      !(await ask({
        title: t("删除 ") + selected.length + t(" 张作品？"),
        detail: t("对话中的对应记录也会移除，已下载的文件会保留。"),
      }))
    )
      return;
    try {
      await removeConversation(selected);
      const removed = selected.map((i) => i.id);
      setItems((old) => old.filter((i) => !removed.includes(i.id)));
      changes.current.postMessage({ removed });
      choose(null);
      toast.success(t("已删除 ") + removed.length + t(" 张作品"));
    } catch {
      toast.error(t("删除失败，请检查浏览器存储权限"));
    }
  }
  async function rename(key, title) {
    const name = await ask({
      title: t("重命名对话"),
      detail: t("对话名称"),
      value: title,
    });
    if (!name) return;
    const next = { ...titles, [key]: name };
    localStorage.setItem("qwenTitles", JSON.stringify(next));
    setTitles(next);
  }
  async function deleteChat(key) {
    const rows = threads.get(key) || [];
    if (
      !(await ask({
        title: t("删除这段对话？"),
        detail: rows.length
          ? t("将删除 ") +
            rows.length +
            t(" 轮对话和作品库中的 ") +
            rows.filter((i) => !i.chat).length +
            t(" 张作品，已下载的文件会保留。")
          : t("这份草稿将被删除。"),
      }))
    )
      return;
    try {
      await removeConversation([...rows, { id: "draft:" + key }]);
      setItems((old) => old.filter((row) => (row.thread || row.id) !== key));
      drafts.current.delete(key);
      if (key === current) {
        select(crypto.randomUUID());
        setPrompt("");
        setRefs([]);
        setCompare(false);
        setSize("768x768");
        note("");
      }
      const next = { ...titles };
      delete next[key];
      setTitles(next);
      localStorage.setItem("qwenTitles", JSON.stringify(next));
      changes.current.postMessage({
        thread: key,
        removed: rows.map((r) => r.id),
      });
      toast.success(rows.length ? t("对话已删除") : t("草稿已删除"));
    } catch {
      toast.error(t("删除失败，请检查浏览器存储权限"));
    }
  }
  const rows = [
    ...turns,
    ...(job
      ? [
          {
            ...job,
            id: job.id || "sending",
            inputs: job.inputs || refs,
            pending: true,
          },
        ]
      : []),
  ];
  const messages = rows.flatMap((row) => {
    const src = row.pending
      ? row.preview?.b64_json
        ? "data:image/png;base64," + row.preview.b64_json
        : null
      : row.src;
    const result = {
      role: "assistant",
      id: row.id,
      content: row.chat
        ? [{ type: "text", text: row.answer || "" }]
        : src
          ? [{ type: "image", image: src }]
          : [],
      status: row.pending
        ? { type: "running" }
        : { type: "complete", reason: "stop" },
      metadata: { custom: { row } },
    };
    if (row.legacy) return [result];
    return [
      {
        id: "user-" + row.id,
        role: "user",
        content: row.prompt,
        metadata: { custom: { row } },
        attachments: (row.inputs || []).map((image, i) => ({
          id: String(i),
          name: t("图 ") + (i + 1),
          type: "image",
          contentType:
            image.src.match(/^data:(image\/[^;]+);/)?.[1] || "image/png",
          status: { type: "complete" },
          content: [{ type: "image", image: image.src }],
        })),
      },
      result,
    ];
  });
  const suggestions = useMemo(
    () =>
      [
        [
          t("胶片摄影"),
          t("雨后的东京街头，路面倒映着霓虹灯，35mm 胶片摄影，低饱和色调"),
        ],
        [
          t("建筑空间"),
          t("海岸边的清水混凝土美术馆，午后侧光穿过天窗，长焦建筑摄影"),
        ],
        [
          t("水彩插画"),
          t("山间的小火车驶过茶田，远处云海翻涌，湿画法水彩，保留纸张纹理"),
        ],
      ].map(([title, prompt], i) => ({
        title,
        prompt,
        label: [t("雨夜霓虹"), t("海岸美术馆"), t("山间列车")][i],
      })),
    [language],
  );
  const runtime = useExternalStoreRuntime({
    suggestions,
    messages,
    convertMessage: (message) => message,
    isRunning: busy,
    isSendDisabled: reading || busy,
    onNew: async (message) =>
      send(message.content.find((part) => part.type === "text")?.text || ""),
    onCancel: stop,
    adapters: {
      threadList: {
        threadId: current,
        threads: [...threads].map(([id, entries]) => ({
          id,
          status: "regular",
          title: titles[id] || entries.at(-1).prompt,
        })),
        onSwitchToThread: switchThread,
        onSwitchToNewThread: reset,
        onDelete: deleteChat,
      },
    },
  });
  const composer = runtime.thread.composer;
  const prompt = useSyncExternalStore(
    (fn) => composer.subscribe(fn),
    () => composer.getState().text,
  );
  const setPrompt = (value) => composer.setText(value);
  function switchThread(key) {
    if (busy || reading) return;
    if (key !== current) {
      if (prompt.trim() || refs.length)
        drafts.current.set(current, { prompt, refs, size, split });
      else drafts.current.delete(current);
      const draft = drafts.current.get(key);
      setSplit(draft?.split || 0);
      setRefs(draft?.refs || []);
      setSize(draft?.size || "768x768");
      select(key);
      setCompare(false);
      note("");
    }
    if (window.innerWidth < 760) collapse(true);
    showGallery(false);
  }
  useEffect(() => {
    sessionStorage.setItem("thread", current);
    if (!job) setPrompt(drafts.current.get(current)?.prompt || "");
  }, [current]);
  useEffect(() => {
    library("getAll")
      .then((rows) => {
        for (const row of rows)
          if (row.draft) drafts.current.set(row.thread, row.draft);
        setMemories(
          Object.fromEntries(
            rows
              .filter((row) => row.summary && row.ids)
              .map((row) => [row.thread, row]),
          ),
        );
        const saved = drafts.current.get(current);
        if (saved && !job) {
          setPrompt(saved.prompt);
          setRefs(saved.refs);
          setSize(saved.size);
          setSplit(saved.split);
        }
        setReady(true);
        const hidden = new Set(
          rows.filter((row) => row.removed).map((row) => row.id),
        );
        setItems([
          ...rows
            .filter((row) => !row.removed && !row.draft)
            .sort((a, b) => b.created - a.created),
          ...initial.filter((row) => !hidden.has(row.id)),
        ]);
      })
      .catch(() => {
        setItems(initial);
        note(t("无法读取浏览器作品库"));
      });
  }, []);
  useEffect(() => {
    if (
      !ready ||
      busy ||
      sessionStorage.getItem("thread") !== current ||
      composer.getState().text !== prompt
    )
      return;
    const id = "draft:" + current;
    const failed = () => note(t("未能保存草稿，请检查浏览器存储空间"));
    if (!prompt.trim() && !refs.length) {
      if (drafts.current.delete(current)) library("delete", id).catch(failed);
      return;
    }
    const draft = {
      prompt,
      refs: refs.map(({ id, src, size, prompt, crop, reply }) => ({
        reply,
        id,
        src,
        size,
        prompt,
        crop,
      })),
      size,
      split,
    };
    drafts.current.set(current, draft);
    library("put", { id, thread: current, temporary: true, draft }).catch(
      failed,
    );
  }, [ready, busy, current, prompt, refs, size, split]);
  async function removeWork(work) {
    const preset = initial.some((row) => row.id === work.id);
    const detail = preset
      ? t("仅从当前浏览器的作品库移除，保留本地文件。")
      : t("将删除浏览器中的这条作品记录，请先下载需要保留的图片。");
    if (!(await ask({ title: t("删除这张作品？"), detail }))) return;
    try {
      await removeConversation([work]);
      setItems((rows) => rows.filter((row) => row.id !== work.id));
      changes.current.postMessage({ removed: [work.id] });
      toast.success(t("作品已删除"));
      if (compare === work.id) {
        setCompare(false);
      }
    } catch {
      toast.error(t("删除失败，请检查浏览器存储权限后重试。"));
    }
  }
  function reset() {
    setMode(prefs.defaultMode || "自动");
    search("");
    switchThread(crypto.randomUUID());
    requestAnimationFrame(() =>
      document.querySelector(".composer textarea")?.focus(),
    );
  }
  function open(i) {
    switchThread(i.thread || i.id);
    requestAnimationFrame(() =>
      document
        .getElementById("turn-" + i.id)
        ?.scrollIntoView({ block: "center" }),
    );
  }
  function focusComposer() {
    requestAnimationFrame(() => {
      const field = document.querySelector(".composer textarea");
      field?.focus();
      field?.setSelectionRange(field.value.length, field.value.length);
    });
  }
  function quoteText(image) {
    if (!image.prompt || busy) return;
    showGallery(false);
    setPrompt(
      [
        prompt.trimEnd(),
        t("引用提示词「") + image.prompt + (language === "en" ? "”\n" : "」\n"),
      ]
        .filter(Boolean)
        .join("\n"),
    );
    focusComposer();
  }
  function follow(image) {
    if (busy || reading) return;
    setMode("自动");
    const key = image.thread || image.id;
    const same = key === current;
    const saved = same ? { prompt, refs } : drafts.current.get(key);
    if (!same) switchThread(key);
    const rest = (saved?.refs || []).filter(
      (i) => !i.reply && i.id !== image.id,
    );
    setRefs([
      {
        id: image.id,
        src: image.src,
        size: image.size,
        prompt: image.prompt,
        reply: true,
      },
      ...rest,
    ]);
    setSize("original");
    setSplit(0);
    setCompare(false);
    showGallery(false);
    focusComposer();
  }
  function followActions(image) {
    return [
      <Button
        key="follow"
        disabled={busy || reading}
        onClick={() => follow(image)}
      >
        <Reply />
        {t("追问这张图")}
      </Button>,
      <Button
        key="quote"
        disabled={busy || reading}
        onClick={() => quoteText(image)}
      >
        <Quote />
        {t("引用提示词")}
      </Button>,
    ];
  }
  function edit(i) {
    setMode("绘图");
    open(i);
    setRefs([i]);
    setSize("original");
    setPrompt("");
    document.querySelector("textarea")?.focus();
  }
  useEffect(() => {
    function paste(event) {
      if (busy || decision || settings || !event.clipboardData) return;
      const files = pasteImages(event.clipboardData);
      if (!files.length) return;
      event.preventDefault();
      event.stopPropagation();
      setViewer(null);
      showGallery(false);
      upload(files);
    }
    document.addEventListener("paste", paste, true);
    return () => document.removeEventListener("paste", paste, true);
  });
  function upload(files) {
    const batch = Array.from(files);
    if (!batch.length || busy) return;
    setReading(true);
    const pending = imports.current.then(() => addImages(batch));
    imports.current = pending;
    return pending.finally(() => {
      if (imports.current === pending) setReading(false);
    });
  }
  async function addImages(files) {
    if (!files.length || busy) return;
    const incoming = Array.from(files);
    try {
      const added = await Promise.all(
        incoming.map(async (source) => {
          const file = await resolveImage(source);
          if (!imageTypes.includes(file.type))
            throw Error(t("请使用 JPG、PNG 或 WebP"));
          const src = await asData(file),
            img = new Image();
          img.src = src;
          await img.decode();
          return {
            src,
            prompt: file.name || t("剪贴板图片"),
            size: img.naturalWidth + "x" + img.naturalHeight,
          };
        }),
      );
      if (!refs.length) setSize("original");
      setRefs((old) => [...old, ...added]);

      setCompare(false);
      showGallery(false);
      note("");
      requestAnimationFrame(() => {
        document.querySelector(".refs")?.lastElementChild?.scrollIntoView({
          block: "nearest",
          inline: "nearest",
        });
        if (
          !document.activeElement?.closest(
            "[role=combobox], [role=slider], .combine, .photo-view",
          )
        )
          document
            .querySelector(".composer textarea")
            ?.focus({ preventScroll: true });
      });
    } catch (e) {
      note(
        e.name === "EncodingError"
          ? t("图片无法读取，请重新复制。")
          : e.message,
      );
    }
  }
  useEffect(() => {
    if (refs.length !== 2) setSplit(0);
  }, [refs.length]);
  async function send(text, retry) {
    if (!text.trim() || busy || reading) return;
    const intent = retry ? "CHAT" : route(text, mode, refs, turns);
    const contextTurns = retry
      ? turns.slice(
          0,
          turns.findIndex((turn) => turn.id === retry.id),
        )
      : turns;
    const attachments = retry ? retry.inputs || [] : refs;
    let contextTokens, modelName;
    const last = latest(turns);
    let kind = intent,
      body = text;
    if (intent === "AUTO" || intent === "CHAT") {
      const controller = new AbortController();
      abortChat.current = controller;
      note("");
      setJob({
        chat: true,
        localStart: Date.now(),
        auto: intent === "AUTO",
        prompt: text,
        thread: current,
        inputs: attachments,
        answer: "",
      });
      try {
        const result = await converse(
          text,
          contextTurns,
          attachments,
          intent,
          controller.signal,
          (answer) => {
            setJob((old) => (old?.chat ? { ...old, answer } : old));
          },
          memory?.ids.length <= contextTurns.length ? memory : null,
          async (phase) => {
            if (phase.model) modelName = phase.model;
            if (phase.used) contextTokens = phase.used;
            if (!retry || !phase.summary) await stage(phase);
          },
          prefs.language || "zh",
          prefs.style,
        );
        controller.signal.throwIfAborted();
        kind = result.kind;
        body = result.body;
        if (kind === "CHAT") {
          const row = {
            id: crypto.randomUUID(),
            thread: current,
            prompt: text,
            answer: body,
            modelName,
            contextTokens,
            chat: true,
            created: Date.now(),
            inputs: result.inputs.map(({ src, id, size, prompt }) => ({
              src,
              id,
              size,
              prompt,
            })),
          };
          await library("put", row);
          drafts.current.delete(current);
          await library("delete", "draft:" + current).catch(() => {});
          setItems((old) => [row, ...old]);
          setPrompt("");
          setRefs([]);
          setSize("768x768");
          setCompare(false);
          setJob(null);
          return;
        }
      } catch (error) {
        setJob(null);
        setPrompt(text);
        note(
          controller.signal.aborted
            ? t("回答已中断")
            : error.name === "TypeError"
              ? t("无法连接本地问答服务，请重新启动工作台")
              : t(error.message),
        );
        return;
      } finally {
        abortChat.current = null;
      }
    }
    const useLast = kind === "EDIT" && !refs.length;
    if (useLast && !last) {
      setJob(null);
      setPrompt(text);
      note(t("请先添加要修改的图片"));
      return;
    }
    const source = useLast
      ? [
          {
            id: last.id,
            src: last.src,
            prompt: last.prompt,
            size: last.size,
            reply: true,
          },
        ]
      : refs;
    await start(text, source, useLast ? last.size : outputSize, split, body);
  }
  async function start(
    text,
    source = refs,
    target = outputSize,
    cut = split,
    renderPrompt = text,
  ) {
    if (!text.trim() || busy || reading) return;
    note("");
    showGallery(false);
    setCompare(false);
    const task = {
      thread: current,
      split: source.length === 2 ? cut : 0,
      prompt: text.trim(),
      renderPrompt,
      size: target,
      mode:
        source === refs
          ? size
          : source[0]?.size === target
            ? "original"
            : target,
      parent: source[0]?.id,
      original: source[0]?.id ? null : source[0],
      inputs: source.map(({ id, src, size, prompt, crop, reply }) => ({
        reply,
        crop,
        id,
        src,
        size,
        prompt,
      })),
      localStart: Date.now(),
      trace: [],
    };
    setRefs(source);
    setSplit(task.split);
    setJob({ ...task, phase: t("切换到绘图模型") });
    try {
      const selected = await unload();
      task.modelName = selected?.name;
      setJob({ ...task, phase: t("准备绘图输入") });
      const photos = task.split
        ? [await combine(source, target, cut)]
        : await Promise.all(
            source.map(async (image) => {
              if (!image.src.startsWith("/")) return image.src;
              const response = await fetch(image.src);
              if (!response.ok) throw Error(t("参考图无法读取"));
              return asData(await response.blob());
            }),
          );
      const replyIndex = source.findIndex((i) => i.reply);
      const context =
        replyIndex < 0
          ? ""
          : "这是对图 " +
            (replyIndex + 1) +
            " 的后续修改。上轮描述仅供参考：「" +
            (source[replyIndex].prompt || "") +
            "」。保持未提及部分不变，优先执行本轮要求：" +
            renderPrompt;
      setJob({ ...task, phase: t("提交绘图任务") });
      const res = await submit({
        model: selected?.model,
        ...task,
        prompt: task.split
          ? "参考图已经按照指定分界合成，图1是上方区域，图2是下方区域。保留两个区域的主体和构图，修复接缝、光影和比例，使画面自然连贯。" +
            (context || renderPrompt)
          : context || renderPrompt,
        size: renderSize(target),
        photos,
      });
      const next = { ...task, id: res.id, phase: t("加载绘图模型") };
      setJob(next);
      try {
        sessionStorage.setItem(
          "active",
          JSON.stringify({ ...next, original: null, inputs: null }),
        );
        if (source.length)
          await library("put", {
            inputs: task.inputs,
            id: "upload-" + next.id,
            temporary: true,
          });
      } catch {
        note(t("刷新后可能无法恢复参考图"));
      }
    } catch (e) {
      setPrompt(text);
      setJob(null);
      note(t(e.message));
    }
  }
  useEffect(() => {
    if (!job?.id) return;
    let active = true,
      timer,
      failures = 0;
    const trace = [...job.trace];
    async function poll() {
      try {
        const data = await request("jobs/" + job.id);
        if (!active) return;
        if (failures) note("");
        failures = 0;
        const stage = stages[data.progress?.stage];
        if (stage && trace.at(-1) !== stage) trace.push(stage);
        if (
          ["completed", "cancelled", "failed", "canceled"].includes(data.status)
        ) {
          if (data.status === "completed" && data.result?.images?.[0]) {
            const inputs =
              job.inputs ||
              (await library("get", "upload-" + job.id).catch(() => null))
                ?.inputs ||
              [];
            const original = job.original || inputs[0];
            let src = "data:image/png;base64," + data.result.images[0].b64_json;
            try {
              src = await exactImage(src, job.size);
            } catch {
              note(t("原尺寸导出失败，已保留推理图"));
              job.size = renderSize(job.size);
            }
            const row = {
              id: job.id,
              thread: job.thread || current,
              split: job.split || 0,
              src,
              prompt: job.prompt,
              renderPrompt: job.renderPrompt,
              modelName: job.modelName,
              size: job.size,
              parent: job.parent,
              original,
              inputs,
              created: Date.now(),
              duration: data.completed - data.started,
            };
            setRefs([]);
            setCompare(false);
            drafts.current.delete(job.thread || current);
            library("delete", "draft:" + (job.thread || current)).catch(
              () => {},
            );
            try {
              await library("put", row);
            } catch {
              note(t("浏览器存储不足，请立即下载图片"));
            }
            setItems((old) => [row, ...old.filter((r) => r.id !== row.id)]);
            setPrompt("");
          } else {
            setPrompt(job.prompt);
            note(
              data.status === "cancelled"
                ? t("任务已中断")
                : data.error?.message || t("生成失败"),
            );
          }
          library("delete", "upload-" + job.id).catch(() => {});
          sessionStorage.removeItem("active");
          setJob(null);
          return;
        }
        setJob(
          (old) =>
            old && {
              ...old,
              ...data,
              trace: [...trace],
              stopping: old.stopping || data.cancel_requested,
            },
        );
      } catch (e) {
        if (!active) return;
        if ([404, 410].includes(e.status)) {
          sessionStorage.removeItem("active");
          setJob(null);
          note(t("任务已过期，请重新生成"));
          return;
        }
        failures++;
        note(t("连接中断，正在重连…"));
      }
      timer = setTimeout(poll, failures ? 3000 : 900);
    }
    poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [job?.id]);
  async function stop() {
    if (job?.chat) {
      abortChat.current?.abort();
      return;
    }
    if (!job?.id || job.stopping) return;
    setJob((j) => j && { ...j, stopping: true });
    try {
      await request("jobs/" + job.id + "/cancel", { method: "POST" });
    } catch {
      setJob((j) => j && { ...j, stopping: false });
      note(t("中断请求失败，请重试"));
    }
  }
  function move(index, offset) {
    const next = [...refs];
    const target = index + offset;
    [next[index], next[target]] = [next[target], next[index]];
    setRefs(next);
  }
  useEffect(() => {
    if (!job?.id) return;
    if (job.thread) select(job.thread);
    setPrompt("");
    setSize(job.mode || job.size);
    setSplit(job.split || 0);
    if (!job.inputs)
      library("get", "upload-" + job.id)
        .then((row) => {
          if (row?.inputs) {
            setRefs(row.inputs);
            setSplit(job.split || 0);
          }
        })
        .catch(() => {});
  }, [job?.id]);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <main
        style={{ "--chat-size": (prefs.fontSize || 14) + "px" }}
        className={collapsed ? "workspace closed" : "workspace"}
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDrag(true);
        }}
        onDragLeave={(e) => {
          if (!e.relatedTarget) setDrag(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          upload(e.dataTransfer.files);
        }}
      >
        <aside>
          <b>
            <Layers />
            {t("生图工作台")}
          </b>
          <ThreadListPrimitive.New
            render={<Button />}
            className="new"
            disabled={busy || reading}
          >
            <SquarePen />
            {t("新建对话")}
          </ThreadListPrimitive.New>
          <Button
            aria-current={gallery ? "page" : undefined}
            className={gallery ? "active" : ""}
            onClick={() => {
              showGallery(true);
              if (innerWidth < 760) collapse(true);
            }}
          >
            <Images />
            {t("作品库")} <small>{list.length}</small>
          </Button>
          <label className="search">
            <Search />
            <Input
              type="search"
              placeholder={t("搜索对话")}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <h3>{t("最近对话")}</h3>
          <ThreadListPrimitive.Root asChild>
            <nav aria-label={t("最近对话")}>
              {!threads.has(current) &&
                !query &&
                (busy || prompt.trim() || refs.length > 0) && (
                  <div className={gallery ? "threadLine" : "threadLine active"}>
                    <Button onClick={() => showGallery(false)}>
                      <span>{job?.prompt || prompt || t("参考图草稿")}</span>
                    </Button>
                    {!busy && (
                      <More label={t("草稿操作")}>
                        <Button onClick={() => deleteChat(current)}>
                          <Trash2 />
                          {t("删除草稿")}
                        </Button>
                      </More>
                    )}
                  </div>
                )}
              {[...drafts.current]
                .filter(
                  ([key, draft]) =>
                    key !== current &&
                    !threads.has(key) &&
                    (draft.prompt || t("参考图"))
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                )
                .map(([key, draft]) => (
                  <div className="threadLine" key={key}>
                    <Button
                      disabled={busy || reading}
                      onClick={() => switchThread(key)}
                    >
                      <span>
                        {t("草稿 ·")} {draft.prompt || t("参考图")}
                      </span>
                    </Button>
                    <More label={t("草稿操作")}>
                      <Button onClick={() => deleteChat(key)}>
                        <Trash2 />
                        {t("删除草稿")}
                      </Button>
                    </More>
                  </div>
                ))}
              <ThreadListPrimitive.Items>
                {({ threadListItem: thread }) => {
                  const entries = threads.get(thread.id);
                  if (
                    !entries ||
                    ![
                      thread.title,
                      ...entries.flatMap((i) => [i.prompt, i.answer]),
                    ].some((text) =>
                      text?.toLowerCase().includes(query.toLowerCase()),
                    )
                  )
                    return null;
                  return (
                    <ThreadListItemPrimitive.Root
                      className={
                        "threadLine " +
                        (current === thread.id && !gallery ? "active" : "")
                      }
                    >
                      <ThreadListItemPrimitive.Trigger
                        render={<Button />}
                        aria-current={
                          current === thread.id && !gallery ? "page" : undefined
                        }
                        title={thread.title}
                        disabled={busy || reading}
                        onClick={() => {
                          if (current === thread.id) {
                            showGallery(false);
                            if (innerWidth < 760) collapse(true);
                          }
                        }}
                      >
                        <span>
                          <ThreadListItemPrimitive.Title />
                        </span>
                      </ThreadListItemPrimitive.Trigger>
                      <More label={t("对话操作")}>
                        <Button onClick={() => rename(thread.id, thread.title)}>
                          <PencilLine />
                          {t("重命名")}
                        </Button>
                        <Button
                          disabled={busy && current === thread.id}
                          onClick={() => deleteChat(thread.id)}
                        >
                          <Trash2 />
                          {t("删除对话")}
                        </Button>
                      </More>
                    </ThreadListItemPrimitive.Root>
                  );
                }}
              </ThreadListPrimitive.Items>
              {query && (
                <small className="emptySearch">{t("没有匹配的对话")}</small>
              )}
            </nav>
          </ThreadListPrimitive.Root>
          <div className="prefs-link">
            <Button onClick={() => showSettings("general")}>
              <Settings2 />
              {t("设置")}
            </Button>
          </div>
        </aside>
        {!collapsed && (
          <Button
            className="shade"
            aria-label={t("收起侧栏")}
            onClick={() => collapse(true)}
          />
        )}
        <section className="content">
          <header>
            <Button
              aria-label={t("切换侧栏")}
              title={t("切换侧栏")}
              aria-expanded={!collapsed}
              onClick={() => collapse(!collapsed)}
            >
              <PanelLeft />
            </Button>
            <strong>
              {gallery
                ? t("作品库")
                : titles[current] || turns[0]?.prompt || t("新对话")}
            </strong>
            {memory && !gallery && (
              <Button
                className="memory-button"
                aria-label={t("查看摘要")}
                onClick={() => showSettings("memory")}
              >
                <Brain />
                <span>
                  {t("已压缩")} {memory.ids.length} {t("轮")}
                </span>
              </Button>
            )}
            <span className="model">
              {job?.chat || mode === "聊天"
                ? models.current("chat")?.name || "Qwen3-VL 8B"
                : mode === "绘图" || job
                  ? models.current("image")?.name || "Qwen-Image 2.1 Turbo"
                  : t("Qwen · 本地")}
            </span>
            {gallery && (
              <Button
                className="back-studio"
                onClick={() => showGallery(false)}
              >
                <ArrowLeft />
                {t("返回创作")}
              </Button>
            )}
            {!gallery && turns.length > 0 && (
              <More label={t("当前对话操作")}>
                <Button
                  onClick={() =>
                    rename(current, titles[current] || turns[0].prompt)
                  }
                >
                  <PencilLine />
                  {t("重命名")}
                </Button>
                <Button disabled={busy} onClick={() => deleteChat(current)}>
                  <Trash2 />
                  {t("删除对话")}
                </Button>
              </More>
            )}
          </header>
          {drag && <div className="drag">{t("松开以添加参考图")}</div>}
          {gallery ? (
            <section className="library" onScroll={trackDate}>
              {busy && <Thinking job={job} inGallery />}
              <div className="row library-tools">
                <div className="filters">
                  {["全部", "生图", "改图", "收藏"].map((name) => (
                    <Button
                      key={name}
                      aria-pressed={name === category}
                      onClick={() => setCategory(name)}
                    >
                      {t(name)}
                    </Button>
                  ))}
                </div>
                <label className="search">
                  <Search />
                  <Input
                    type="search"
                    placeholder={t("搜索作品")}
                    aria-label={t("搜索作品")}
                    value={librarySearch}
                    onChange={(e) => setLibrarySearch(e.target.value)}
                  />
                </label>
                <Choice
                  aria-label={t("按比例筛选")}
                  className="shape"
                  value={shape}
                  onChange={(e) => changeShape(e.target.value)}
                >
                  {["全部比例", "横图", "竖图", "方形"].map((n) => (
                    <Option value={n} key={n}>
                      {t(n)}
                    </Option>
                  ))}
                </Choice>
                <small>
                  {displayed.length} {t("张")}
                </small>
                <div className="views">
                  <Range
                    aria-label={t("缩略图大小")}
                    min="140"
                    max="400"
                    step="10"
                    value={compact ? 170 : tile}
                    onChange={(e) => {
                      setCompact(false);
                      localStorage.setItem("compact", "0");
                      setTile(Number(e.target.value));
                      localStorage.setItem("tile", e.target.value);
                    }}
                  />
                  <Button
                    aria-label={t("方格视图")}
                    title={t("方格视图")}
                    aria-pressed={square}
                    onClick={() => {
                      setSquare(!square);
                      localStorage.setItem("square", square ? "0" : "1");
                    }}
                  >
                    <SquareDashed />
                  </Button>
                  <Button
                    aria-label={t("切换时间排序")}
                    title={oldest ? t("最早优先") : t("最新优先")}
                    aria-pressed={oldest}
                    onClick={() => setOldest(!oldest)}
                  >
                    <ArrowUpDown />
                    {oldest ? t("最早") : t("最新")}
                  </Button>
                  <Button
                    aria-label={t("紧凑视图")}
                    title={t("切换缩略图大小")}
                    aria-pressed={compact}
                    onClick={() => {
                      localStorage.setItem("compact", compact ? "0" : "1");
                      setCompact(!compact);
                    }}
                  >
                    {compact ? <LayoutGrid /> : <Grid3X3 />}
                  </Button>
                </div>
                <div className="bulk">
                  {selection ? (
                    <>
                      <Button
                        disabled={!displayed.length}
                        onClick={() =>
                          choose([
                            ...new Set([
                              ...selection,
                              ...displayed.map((i) => i.id),
                            ]),
                          ])
                        }
                      >
                        {t("全选")}
                      </Button>
                      <Button
                        className="add-selected"
                        disabled={!picked.length || busy || reading}
                        onClick={() => addReferences(picked)}
                      >
                        <ImagePlus />
                        {t("用作参考 (")}
                        {picked.length})
                      </Button>
                      <Button
                        className="danger"
                        disabled={!picked.length || busy}
                        onClick={removeSelection}
                      >
                        {t("删除所选")}
                      </Button>
                      <Button onClick={() => choose(null)}>{t("取消")}</Button>
                    </>
                  ) : (
                    <Button
                      disabled={!displayed.length || busy}
                      onClick={() => choose([])}
                    >
                      {t("选择")}
                    </Button>
                  )}
                </div>
              </div>

              {list.length === 0 && (
                <div className="noresults">
                  <Images />
                  <p>{t("作品库为空，生成的图片会保存在这里。")}</p>
                  <Button onClick={() => showGallery(false)}>
                    {t("去创作")}
                  </Button>
                </div>
              )}
              {list.length > 0 && !displayed.length && (
                <div className="noresults">
                  {t("没有匹配的作品")}
                  <Button
                    onClick={() => {
                      setLibrarySearch("");
                      setCategory("全部");
                      changeShape("全部比例");
                    }}
                  >
                    {t("清除筛选")}
                  </Button>
                </div>
              )}
              {days.size > 1 && (
                <div className="dates">
                  <CalendarDays />
                  {[...days.keys()].map((date, n) => (
                    <Button
                      key={date}
                      aria-current={
                        (days.has(visibleDate) ? visibleDate === date : n === 0)
                          ? "date"
                          : undefined
                      }
                      onClick={() =>
                        document
                          .getElementById("group-" + n)
                          ?.scrollIntoView({ block: "start" })
                      }
                    >
                      {date}
                    </Button>
                  ))}
                </div>
              )}
              {[...days].map(([date, entries], n) => (
                <section
                  className="day"
                  data-date={date}
                  key={date}
                  id={"group-" + n}
                >
                  <h3>
                    {date}
                    <small>
                      {entries.length} {t("张")}
                    </small>
                  </h3>
                  <div
                    className={
                      "grid" +
                      (compact ? " compact" : "") +
                      (square ? " squares" : "")
                    }
                    style={{ "--tile": (compact ? 170 : tile) + "px" }}
                  >
                    {entries.map(({ image: i, index }) => (
                      <article
                        key={i.id}
                        style={{ "--aspect": i.size.replace("x", " / ") }}
                      >
                        <Button
                          data-order={
                            selection ? selection.indexOf(i.id) + 1 : undefined
                          }
                          aria-pressed={selection?.includes(i.id)}
                          onClick={() =>
                            selection
                              ? choose(
                                  selection.includes(i.id)
                                    ? selection.filter((id) => id !== i.id)
                                    : [...selection, i.id],
                                )
                              : preview(displayed, index)
                          }
                        >
                          <img loading="lazy" src={i.src} alt={i.prompt} />
                          {hearts.includes(i.id) && (
                            <Heart
                              className="marked"
                              fill="currentColor"
                              size={14}
                            />
                          )}
                          <span>{i.prompt}</span>
                          <small>
                            {i.size}{" "}
                            {i.parent || i.original ? t(" · 改图") : ""}
                          </small>
                        </Button>
                        {!selection && (
                          <More label={t("作品操作")}>
                            {heartButton(i.id)}
                            {followActions(i)}
                            <Button onClick={() => preview(displayed, index)}>
                              <Expand />
                              {t("放大预览")}
                            </Button>
                            <Button disabled={busy} onClick={() => open(i)}>
                              <MessageSquare />
                              {t("查看对话")}
                            </Button>
                            <Button
                              disabled={busy}
                              onClick={() => addReferences([i])}
                            >
                              <ImagePlus />
                              {t("添加为参考图")}
                            </Button>
                            <Button asChild>
                              <a
                                download={"Qwen-" + i.id + ".png"}
                                href={i.src}
                              >
                                <Download />
                                {t("下载")}
                              </a>
                            </Button>
                            <Button
                              disabled={busy}
                              onClick={() => removeWork(i)}
                            >
                              <Trash2 />
                              {t("删除作品")}
                            </Button>
                          </More>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </section>
          ) : (
            <ThreadPrimitive.Root
              className={
                "aui-root aui-thread-root conversation" +
                (!turns.length && !busy ? " empty" : "")
              }
            >
              <ThreadPrimitive.Viewport
                className="feed"
                data-slot="aui_thread-viewport"
                turnAnchor="bottom"
                role="log"
                aria-label={t("对话记录")}
              >
                <div className="thread-column">
                  <AuiIf condition={(state) => state.thread.isEmpty}>
                    <div className="aui-thread-welcome-root">
                      <h2>
                        {split
                          ? t("调整画面衔接")
                          : refs.length
                            ? t("想怎样修改画面？")
                            : t("今天想聊什么，或画点什么？")}
                      </h2>
                    </div>
                  </AuiIf>
                  <div data-slot="aui_message-group">
                    <ThreadPrimitive.Messages>
                      {({ message }) => {
                        const row = message.metadata.custom.row;
                        if (message.role === "user")
                          return (
                            <MessagePrimitive.Root
                              data-role="user"
                              data-slot="aui_user-message-root"
                              className="question"
                            >
                              <div>
                                <MessagePrimitive.Attachments>
                                  {({ attachment }) => (
                                    <AttachmentPrimitive.Root>
                                      <Button
                                        onClick={() =>
                                          preview(
                                            row.inputs,
                                            Number(attachment.id),
                                          )
                                        }
                                      >
                                        <img
                                          src={
                                            row.inputs[Number(attachment.id)]
                                              .src
                                          }
                                          alt={attachment.name}
                                        />
                                      </Button>
                                    </AttachmentPrimitive.Root>
                                  )}
                                </MessagePrimitive.Attachments>
                              </div>
                              {row.inputs
                                ?.filter((i) => i.reply)
                                .map((image) => (
                                  <Button
                                    className="reply-chip"
                                    key={image.id}
                                    onClick={() => {
                                      const el = document.getElementById(
                                        "turn-" + image.id,
                                      );
                                      if (el)
                                        el.scrollIntoView({ block: "center" });
                                      else preview([image]);
                                    }}
                                  >
                                    <Reply />
                                    <span>
                                      {t("追问 ·")} {image.prompt}
                                    </span>
                                  </Button>
                                ))}
                              <div className="aui-user-message-content-wrapper">
                                <div className="aui-user-message-content">
                                  <MessagePrimitive.Parts />
                                </div>
                                <ActionBarPrimitive.Root
                                  hideWhenRunning
                                  className="copybar aui-user-action-bar-root"
                                >
                                  <Button
                                    aria-label={t("编辑问题")}
                                    title={t("编辑问题")}
                                    disabled={busy || reading}
                                    onClick={() => {
                                      setPrompt(row.prompt);
                                      setRefs(row.inputs || []);
                                      setSplit(row.split || 0);
                                      setSize(row.size || "768x768");
                                      setMode(row.chat ? "聊天" : "绘图");
                                      focusComposer();
                                    }}
                                  >
                                    <PencilLine />
                                  </Button>
                                  <Button
                                    aria-label={t("引用这条消息")}
                                    title={t("引用这条消息")}
                                    disabled={busy}
                                    onClick={() => quoteText(row)}
                                  >
                                    <Quote />
                                  </Button>
                                  <ActionBarPrimitive.Copy
                                    render={<Button />}
                                    title={t("复制提示词")}
                                  >
                                    <Copy />
                                  </ActionBarPrimitive.Copy>
                                </ActionBarPrimitive.Root>
                              </div>
                            </MessagePrimitive.Root>
                          );
                        if (row.chat)
                          return (
                            <MessagePrimitive.Root
                              data-role="assistant"
                              data-slot="aui_assistant-message-root"
                              className="text-reply"
                            >
                              {row.pending && !row.answer ? (
                                <Thinking job={row} />
                              ) : (
                                <MessagePrimitive.Parts
                                  components={{ Text: AssistantText }}
                                />
                              )}
                              {!row.pending && (
                                <div
                                  className="byline"
                                  data-slot="aui_assistant-message-footer"
                                >
                                  {row.modelName ||
                                    models.current("chat")?.name ||
                                    "Qwen3-VL 8B"}
                                  <ActionBarPrimitive.Root className="actions">
                                    <More label={t("回答操作")}>
                                      <Button
                                        disabled={
                                          busy ||
                                          reading ||
                                          !!prompt.trim() ||
                                          !!refs.length
                                        }
                                        onClick={() => send(row.prompt, row)}
                                      >
                                        <RefreshCw />
                                        {t("重新回答")}
                                      </Button>
                                      <Button
                                        disabled={busy}
                                        onClick={() =>
                                          quoteText({ prompt: row.answer })
                                        }
                                      >
                                        <Quote />
                                        {t("引用回答")}
                                      </Button>
                                      <Button
                                        onClick={async () => {
                                          try {
                                            await navigator.clipboard.writeText(
                                              row.answer,
                                            );
                                            toast.success(t("回答已复制"));
                                          } catch {
                                            toast.info(t("请手动复制"));
                                          }
                                        }}
                                      >
                                        <Copy />
                                        {t("复制回答")}
                                      </Button>
                                      <Button
                                        disabled={busy}
                                        onClick={() => {
                                          setMode("绘图");
                                          setPrompt(row.answer);
                                          focusComposer();
                                        }}
                                      >
                                        <ImagePlus />
                                        {t("用回答绘图")}
                                      </Button>
                                    </More>
                                  </ActionBarPrimitive.Root>
                                </div>
                              )}
                            </MessagePrimitive.Root>
                          );
                        const src = row.pending
                          ? message.content[0]?.image
                          : row.src;
                        const parent =
                          items.find((i) => i.id === row.parent) ||
                          row.original ||
                          row.inputs?.[0];
                        const slides = [
                          ...(row.inputs?.length
                            ? row.inputs
                            : parent
                              ? [parent]
                              : []),
                          { ...row, src },
                        ];
                        return (
                          <MessagePrimitive.Root asChild>
                            <article
                              data-role="assistant"
                              data-slot="aui_assistant-message-root"
                              id={"turn-" + row.id}
                              className={
                                compare === row.id
                                  ? "comparing"
                                  : row.pending
                                    ? "rendering"
                                    : ""
                              }
                              style={{
                                "--ratio":
                                  row.size.split("x")[0] /
                                  row.size.split("x")[1],
                              }}
                            >
                              <div className="byline">
                                {row.legacy
                                  ? t("历史作品")
                                  : row.modelName || "Qwen Image"}
                                <small>
                                  {row.split
                                    ? t("上下组合 · ") + row.split + "% · "
                                    : row.inputs?.length
                                      ? row.inputs.length + t(" 张参考图 · ")
                                      : ""}
                                  {row.size.replace("x", " × ")}
                                  {row.duration
                                    ? " · " + time(row.duration)
                                    : ""}
                                </small>
                                {!row.pending && (
                                  <ActionBarPrimitive.Root className="actions">
                                    <More label={t("图片操作")}>
                                      {heartButton(row.id)}
                                      {followActions(row)}
                                      <Button
                                        disabled={busy || reading}
                                        onClick={() => addReferences([row])}
                                      >
                                        <ImagePlus />
                                        {t("引用图片")}
                                      </Button>
                                      {!row.legacy && (
                                        <Button
                                          disabled={busy || reading}
                                          onClick={() =>
                                            start(
                                              row.prompt,
                                              row.inputs || [],
                                              row.size,
                                              row.split || 0,
                                              row.renderPrompt || row.prompt,
                                            )
                                          }
                                        >
                                          <RefreshCw />
                                          {t("重新生成")}
                                        </Button>
                                      )}
                                      <Button
                                        disabled={busy}
                                        onClick={() => edit(row)}
                                      >
                                        <PencilLine />
                                        {t("继续修改")}
                                      </Button>
                                      {parent && (
                                        <Button
                                          onClick={() =>
                                            setCompare(
                                              compare === row.id
                                                ? false
                                                : row.id,
                                            )
                                          }
                                        >
                                          <Columns2 />
                                          {compare === row.id
                                            ? t("单图")
                                            : t("对比")}
                                        </Button>
                                      )}
                                      {!row.legacy && (
                                        <Button
                                          disabled={busy}
                                          onClick={() => setPrompt(row.prompt)}
                                        >
                                          <Copy />
                                          {t("复用提示词")}
                                        </Button>
                                      )}
                                      {!!row.inputs?.length && (
                                        <Button
                                          disabled={busy}
                                          onClick={() => {
                                            setRefs(row.inputs);
                                            setSplit(row.split || 0);
                                            setPrompt(row.prompt);
                                            setSize(
                                              row.inputs[0].size === row.size
                                                ? "original"
                                                : row.size,
                                            );
                                          }}
                                        >
                                          <Undo2 />
                                          {t("恢复输入")}
                                        </Button>
                                      )}
                                      <Button asChild>
                                        <a
                                          download={"Qwen-" + row.id + ".png"}
                                          href={row.src}
                                        >
                                          <Download />
                                          {t("下载")}
                                        </a>
                                      </Button>
                                      <Button
                                        disabled={busy}
                                        onClick={() => removeWork(row)}
                                      >
                                        <Trash2 />
                                        {t("删除作品")}
                                      </Button>
                                    </More>
                                  </ActionBarPrimitive.Root>
                                )}
                              </div>
                              {row.pending && <Thinking job={row} />}
                              <div className="answer">
                                {compare === row.id && parent && (
                                  <Button
                                    className="before-image"
                                    onClick={() => preview(slides, 0)}
                                  >
                                    <img src={parent.src} alt={t("原图")} />
                                  </Button>
                                )}
                                {src && (
                                  <Button
                                    onClick={() =>
                                      preview(slides, slides.length - 1)
                                    }
                                  >
                                    <AssistantImage image={src} />
                                  </Button>
                                )}
                              </div>
                            </article>
                          </MessagePrimitive.Root>
                        );
                      }}
                    </ThreadPrimitive.Messages>
                  </div>
                  <ThreadPrimitive.ViewportFooter className="aui-thread-viewport-footer">
                    <ThreadPrimitive.ScrollToBottom
                      render={<Button />}
                      className="bottom aui-thread-scroll-to-bottom"
                      title={t("回到底部")}
                    >
                      <ArrowDown />
                    </ThreadPrimitive.ScrollToBottom>
                    <div className="dock">
                      {notice && <Notice>{notice}</Notice>}
                      {ref && size === "original" && (
                        <small className="resolution">
                          {t("按图 1 输出")} {outputSize.replace("x", " × ")}
                          {outputSize !== renderSize(outputSize) &&
                            t(" · 推理 ") +
                              renderSize(outputSize).replace("x", " × ") +
                              t("，完成后缩放至原尺寸")}
                        </small>
                      )}
                      <ComposerPrimitive.Root className="aui-composer-root">
                        <div
                          className="composer"
                          data-slot="aui_composer-shell"
                        >
                          {!busy && refs.some((i) => i.reply) && (
                            <div className="reply-banner">
                              <Reply />
                              <span>
                                {t("追问 ·")} {refs.find((i) => i.reply).prompt}
                              </span>
                              <Button
                                type="button"
                                aria-label={t("取消追问")}
                                onClick={() =>
                                  setRefs(refs.filter((i) => !i.reply))
                                }
                              >
                                <X />
                              </Button>
                            </div>
                          )}
                          {refs.length > 0 && (
                            <div className="refs">
                              {refs.map((image, i) => (
                                <div className="thumb" key={i}>
                                  <Button
                                    type="button"
                                    title={t("预览参考图")}
                                    onClick={() => preview(refs, i)}
                                  >
                                    <img
                                      src={image.src}
                                      alt={t("图 ") + (i + 1)}
                                    />
                                  </Button>
                                  <strong>
                                    {t("图")} {i + 1}
                                  </strong>
                                  {i > 0 && (
                                    <Button
                                      type="button"
                                      disabled={busy}
                                      title={t("向前移动")}
                                      onClick={() => move(i, -1)}
                                    >
                                      <ArrowLeft />
                                    </Button>
                                  )}
                                  <Button
                                    type="button"
                                    disabled={busy}
                                    title={t("移除")}
                                    onClick={() =>
                                      setRefs(refs.filter((_, n) => n !== i))
                                    }
                                  >
                                    <X />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          )}
                          {refs.length === 2 && !busy && (
                            <Combination
                              images={refs}
                              size={outputSize}
                              split={split}
                              change={setSplit}
                              update={setRefs}
                              preview={preview}
                            />
                          )}
                          <ComposerPrimitive.Input
                            render={<Textarea />}
                            disabled={busy}
                            submitMode={prefs.shortcut || "enter"}
                            className="aui-composer-input"
                            aria-label={
                              language === "en" ? "Message" : "消息输入框"
                            }
                            enterKeyHint="send"
                            rows={1}
                            maxRows={5}
                            placeholder={
                              mode === "聊天"
                                ? t("输入问题，或上传图片提问…")
                                : refs.some((i) => i.reply)
                                  ? t("继续描述想调整的地方…")
                                  : split
                                    ? t(
                                        "描述两部分如何衔接，例如统一光线和背景…",
                                      )
                                    : refs.length > 1
                                      ? t(
                                          "例如：保留图 1 的上半身，搭配图 2 的下半身，统一光线和比例…",
                                        )
                                      : ref
                                        ? t("描述要修改的部分…")
                                        : mode === "自动"
                                          ? t("问点什么，或描述想创作的画面…")
                                          : t("描述你的画面…")
                            }
                          />
                          <div className="row aui-composer-action-wrapper">
                            <Input
                              ref={input}
                              hidden
                              type="file"
                              multiple
                              accept="image/jpeg,image/png,image/webp"
                              onChange={(e) => {
                                upload(e.target.files);
                                e.target.value = "";
                              }}
                            />
                            <Button
                              type="button"
                              disabled={busy}
                              aria-label={ref ? t("追加图片") : t("添加图片")}
                              title={ref ? t("追加图片") : t("添加图片")}
                              onClick={() => input.current.click()}
                            >
                              <Plus />
                            </Button>

                            <label className="mode-switch">
                              <Choice
                                aria-label={t("发送模式")}
                                disabled={busy}
                                value={mode}
                                onChange={(e) => setMode(e.target.value)}
                              >
                                {["自动", "聊天", "绘图"].map((m) => (
                                  <Option value={m} key={m}>
                                    {t(m)}
                                  </Option>
                                ))}
                              </Choice>
                            </label>
                            {mode !== "聊天" && (
                              <label>
                                <Scan />
                                <Choice
                                  aria-label={t("尺寸")}
                                  disabled={busy}
                                  value={ref ? size : outputSize}
                                  onChange={(e) => setSize(e.target.value)}
                                >
                                  {ref && (
                                    <Option value="original">
                                      {t("原图尺寸 ·")}{" "}
                                      {ref.size.replace("x", " × ")}
                                    </Option>
                                  )}
                                  {sizes.map((s) => (
                                    <Option value={s} key={s}>
                                      {s.replace("x", " × ")}
                                    </Option>
                                  ))}
                                </Choice>
                              </label>
                            )}
                            {list.length > 0 && (
                              <Button
                                type="button"
                                className="pick-library"
                                aria-label={t("从作品库选图")}
                                title={t("从作品库选图")}
                                disabled={busy || reading}
                                onClick={() => {
                                  setLibrarySearch("");
                                  setCategory("全部");
                                  changeShape("全部比例");
                                  choose([]);
                                  showGallery(true);
                                }}
                              >
                                <Images />
                              </Button>
                            )}
                            {job ? (
                              <StopButton job={job} />
                            ) : (
                              <ComposerPrimitive.Send
                                render={<Button />}
                                className="send"
                                aria-label={
                                  mode === "聊天"
                                    ? t("发送")
                                    : ref
                                      ? t("生成改图")
                                      : t("生成")
                                }
                                title={
                                  prefs.shortcut === "ctrlEnter"
                                    ? t("⌘ / Ctrl + Enter 发送")
                                    : t("Enter 发送，Shift + Enter 换行")
                                }
                                disabled={busy || reading || !prompt.trim()}
                              >
                                <ArrowUp />
                              </ComposerPrimitive.Send>
                            )}
                          </div>
                        </div>
                      </ComposerPrimitive.Root>
                      {!refs.length && (
                        <AuiIf
                          condition={(state) =>
                            state.thread.isEmpty && state.composer.isEmpty
                          }
                        >
                          <div className="aui-thread-welcome-suggestions">
                            <ThreadPrimitive.Suggestions>
                              {() => <SuggestionItem />}
                            </ThreadPrimitive.Suggestions>
                          </div>
                        </AuiIf>
                      )}
                    </div>
                  </ThreadPrimitive.ViewportFooter>
                </div>
              </ThreadPrimitive.Viewport>
            </ThreadPrimitive.Root>
          )}
        </section>
        {settings && (
          <SettingsDialog
            initial={settings}
            models={models}
            job={job}
            prefs={prefs}
            update={updatePrefs}
            memory={memory}
            usage={turns.findLast((i) => i.contextTokens)?.contextTokens}
            clear={clearMemory}
            busy={busy}
            close={() => showSettings(false)}
          />
        )}
        {decision && (
          <Decision
            config={decision}
            finish={(result) => {
              decision.resolve(result);
              setDecision(null);
            }}
          />
        )}
        {viewer && (
          <Viewer
            viewer={viewer}
            busy={busy || reading}
            actions={(image) =>
              lookup.has(image.id) && !image.pending ? (
                <div className="inspect-actions">
                  <Button
                    disabled={busy || reading}
                    onClick={() => {
                      setViewer(null);
                      follow(lookup.get(image.id));
                    }}
                  >
                    <Reply />
                    {t("追问这张图")}
                  </Button>
                  <Button
                    disabled={busy || reading}
                    onClick={() => {
                      setViewer(null);
                      addReferences([image]);
                    }}
                  >
                    <ImagePlus />
                    {t("引用图片")}
                  </Button>
                  <Button
                    disabled={busy || reading}
                    onClick={() => {
                      setViewer(null);
                      quoteText(image);
                    }}
                  >
                    <Quote />
                    {t("引用提示词")}
                  </Button>
                  {heartButton(image.id)}
                </div>
              ) : null
            }
            close={() => setViewer(null)}
            edit={(image) => {
              if (gallery) {
                edit(image);
                return;
              }
              setMode("绘图");
              setRefs([image]);
              setSize("original");
              showGallery(false);
              setPrompt("");
              setCompare(false);
            }}
          />
        )}
      </main>
    </AssistantRuntimeProvider>
  );
}
createRoot(document.getElementById("root")).render(
  <TooltipProvider
    delayDuration={460}
    skipDelayDuration={120}
    disableHoverableContent
  >
    <Studio />
    <Toaster position="bottom-center" duration={2800} visibleToasts={3} />
  </TooltipProvider>,
);
