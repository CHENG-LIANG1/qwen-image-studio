import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { route, latest, converse, unload } from "./chat";
import { Decision, More } from "./menu";
import {
  Layers,
  Reply,
  Quote,
  SquareDashed,
  CalendarDays,
  Heart,
  LayoutGrid,
  Grid3X3,
  ArrowUpDown,
  ArrowUpRight,
} from "lucide-react";
import { combine, Combination } from "./combine";
import { Viewer } from "./viewer";
import { removeConversation } from "./library";
import { useSyncExternalStore } from "react";
import { Search, RefreshCw, ArrowDown, Expand } from "lucide-react";
import { imageTypes, pasteImages, resolveImage } from "./clipboard";
import { exactImage, renderSize } from "./library";
import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  AssistantRuntimeProvider,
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
  Activity,
  Undo2,
  Trash2,
} from "lucide-react";
import { Progress } from "./progress";
import { submit, request, time, stages } from "./jobs";
import { library, initial, asData } from "./library";

const dateLabel = new Intl.DateTimeFormat("zh-CN", {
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
function Thinking({ job }) {
  if (job.chat)
    return (
      <section className="thinking chat-status">
        <div className="row">
          <Activity />
          <strong>
            {job.answer
              ? "正在回答"
              : job.auto
                ? "正在理解请求"
                : "正在准备回答"}
          </strong>
          <ComposerPrimitive.Cancel className="stop">
            <Square size={12} fill="currentColor" />
            中断
          </ComposerPrimitive.Cancel>
        </div>
      </section>
    );
  const p = job.progress || {},
    steps = p.unit === "steps" && p.total > 0;
  const percent =
    steps || (p.total > 0 && ["tensors", "images"].includes(p.unit))
      ? Math.round((100 * (p.completed || 0)) / p.total)
      : null;
  return (
    <section className="thinking" aria-live="polite">
      <div className="row">
        <Activity size={17} />
        <strong>
          {job.stopping || job.cancel_requested
            ? "已请求中断，等待模型停止"
            : stages[p.stage] || "提交任务"}
        </strong>
        {steps && (
          <span>
            第 {p.completed || 0} / {p.total} 步 · {percent}%
          </span>
        )}
        {job.queue_position > 0 && <span>队列位置 {job.queue_position}</span>}
        <time>{time(Math.max(0, Date.now() - job.localStart))}</time>
        <ComposerPrimitive.Cancel
          className="stop"
          disabled={!job.id || job.stopping || job.cancel_requested}
        >
          <Square size={12} fill="currentColor" />
          中断
        </ComposerPrimitive.Cancel>
      </div>
      <Progress
        aria-label={steps ? "采样进度" : "阶段进度"}
        className={percent === null ? "pending" : ""}
        value={percent}
      />
      <details open>
        <summary>Thinking · 处理记录</summary>
        <div className="trace">
          {job.trace?.join("  →  ") || "正在连接本机模型"}
        </div>
      </details>
    </section>
  );
}
function Studio() {
  const [mode, setMode] = useState(
    () => sessionStorage.getItem("studioMode") || "自动",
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

  const feed = useRef();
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
  const [shape, changeShape] = useState("全部比例");
  const [oldest, setOldest] = useState(false);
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
      <button onClick={() => favorite(id)}>
        <Heart fill={hearts.includes(id) ? "currentColor" : "none"} />
        {hearts.includes(id) ? "取消收藏" : "收藏作品"}
      </button>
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
    const label = image.created ? dateLabel.format(image.created) : "历史作品";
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
  function preview(images, index = 0) {
    setViewer({ images, index, gallery });
  }
  const [feedback, notify] = useState("");
  const changes = useRef(null);
  useEffect(() => {
    if (!feedback) return;
    const timeout = setTimeout(() => notify(""), 2600);
    return () => clearTimeout(timeout);
  }, [feedback]);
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
        title: "删除 " + selected.length + " 张作品？",
        detail: "对话中的对应记录也会移除，已下载的文件会保留。",
      }))
    )
      return;
    try {
      await removeConversation(selected);
      const removed = selected.map((i) => i.id);
      setItems((old) => old.filter((i) => !removed.includes(i.id)));
      changes.current.postMessage({ removed });
      choose(null);
      notify("已删除 " + removed.length + " 张作品");
    } catch {
      notify("删除失败，请检查浏览器存储权限");
    }
  }
  async function rename(key, title) {
    const name = await ask({
      title: "重命名对话",
      detail: "对话名称",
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
        title: "删除这段对话？",
        detail: rows.length
          ? "将删除 " +
            rows.length +
            " 轮对话和作品库中的 " +
            rows.filter((i) => !i.chat).length +
            " 张作品，已下载的文件会保留。"
          : "这份草稿将被删除。",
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
      notify(rows.length ? "对话已删除" : "草稿已删除");
    } catch {
      notify("删除失败，请检查浏览器存储权限");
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
        ? [{ type: "text", text: row.answer || "…" }]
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
          name: "图 " + (i + 1),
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
  const runtime = useExternalStoreRuntime({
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
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [current, turns.length, busy, gallery, !!job?.preview]);
  useEffect(() => {
    library("getAll")
      .then((rows) => {
        for (const row of rows)
          if (row.draft) drafts.current.set(row.thread, row.draft);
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
        note("无法读取浏览器作品库");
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
    const failed = () => note("未能保存草稿，请检查浏览器存储空间");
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
      ? "仅从当前浏览器的作品库移除，保留本地文件。"
      : "将删除浏览器中的这条作品记录，请先下载需要保留的图片。";
    if (!(await ask({ title: "删除这张作品？", detail }))) return;
    try {
      if (preset) await library("put", { id: work.id, removed: true });
      else await library("delete", work.id);
      setItems((rows) => rows.filter((row) => row.id !== work.id));
      changes.current.postMessage({ removed: [work.id] });
      notify("作品已删除");
      if (compare === work.id) {
        setCompare(false);
      }
    } catch {
      window.alert("删除失败，请检查浏览器存储权限后重试。");
    }
  }
  function reset() {
    setMode("自动");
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
      [prompt.trimEnd(), "引用提示词「" + image.prompt + "」\n"]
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
      <button
        key="follow"
        disabled={busy || reading}
        onClick={() => follow(image)}
      >
        <Reply />
        追问这张图
      </button>,
      <button
        key="quote"
        disabled={busy || reading}
        onClick={() => quoteText(image)}
      >
        <Quote />
        引用提示词
      </button>,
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
      if (busy || decision || !event.clipboardData) return;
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
            throw Error("请使用 JPG、PNG 或 WebP");
          const src = await asData(file),
            img = new Image();
          img.src = src;
          await img.decode();
          return {
            src,
            prompt: file.name || "剪贴板图片",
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
            "select, input[type=range], .combine, .photo-view",
          )
        )
          document
            .querySelector(".composer textarea")
            ?.focus({ preventScroll: true });
      });
    } catch (e) {
      note(
        e.name === "EncodingError" ? "图片无法读取，请重新复制。" : e.message,
      );
    }
  }
  useEffect(() => {
    if (refs.length !== 2) setSplit(0);
  }, [refs.length]);
  async function send(text) {
    if (!text.trim() || busy || reading) return;
    const intent = route(text, mode, refs, turns);
    const last = latest(turns);
    let kind = intent,
      body = text;
    if (intent === "AUTO" || intent === "CHAT") {
      const controller = new AbortController();
      abortChat.current = controller;
      note("");
      setJob({
        chat: true,
        auto: intent === "AUTO",
        prompt: text,
        thread: current,
        inputs: refs,
        answer: "",
      });
      try {
        const result = await converse(
          text,
          turns,
          refs,
          intent,
          controller.signal,
          (answer) => {
            setJob((old) => (old?.chat ? { ...old, answer } : old));
            const node = feed.current;
            if (
              node &&
              node.scrollHeight - node.scrollTop - node.clientHeight < 100
            )
              requestAnimationFrame(() => (node.scrollTop = node.scrollHeight));
          },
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
            ? "回答已中断"
            : error.name === "TypeError"
              ? "无法连接本地问答服务，请重新启动工作台"
              : error.message,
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
      note("请先添加要修改的图片");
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
    setJob(task);
    try {
      await unload();
      const photos = task.split
        ? [await combine(source, target, cut)]
        : await Promise.all(
            source.map(async (image) => {
              if (!image.src.startsWith("/")) return image.src;
              const response = await fetch(image.src);
              if (!response.ok) throw Error("参考图无法读取");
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
      const res = await submit({
        ...task,
        prompt: task.split
          ? "参考图已经按照指定分界合成，图1是上方区域，图2是下方区域。保留两个区域的主体和构图，修复接缝、光影和比例，使画面自然连贯。" +
            (context || renderPrompt)
          : context || renderPrompt,
        size: renderSize(target),
        photos,
      });
      const next = { ...task, id: res.id };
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
        note("刷新后可能无法恢复参考图");
      }
    } catch (e) {
      setPrompt(text);
      setJob(null);
      note(e.message);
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
              note("原尺寸导出失败，已保留推理图");
              job.size = renderSize(job.size);
            }
            const row = {
              id: job.id,
              thread: job.thread || current,
              split: job.split || 0,
              src,
              prompt: job.prompt,
              renderPrompt: job.renderPrompt,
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
              note("浏览器存储不足，请立即下载图片");
            }
            setItems((old) => [row, ...old.filter((r) => r.id !== row.id)]);
            setPrompt("");
          } else {
            setPrompt(job.prompt);
            note(
              data.status === "cancelled"
                ? "任务已中断"
                : data.error?.message || "生成失败",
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
          note("任务已过期，请重新生成");
          return;
        }
        failures++;
        note("连接中断，正在重连…");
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
      note("中断请求失败，请重试");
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
            生图工作台
          </b>
          <ThreadListPrimitive.New className="new" disabled={busy || reading}>
            新建对话
          </ThreadListPrimitive.New>
          <button
            className={gallery ? "active" : ""}
            onClick={() => {
              showGallery(true);
              if (innerWidth < 760) collapse(true);
            }}
          >
            <Images />
            作品库 <small>{list.length}</small>
          </button>
          <label className="search">
            <Search />
            <input
              type="search"
              placeholder="搜索对话"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <h3>最近对话</h3>
          <ThreadListPrimitive.Root asChild>
            <nav aria-label="最近对话">
              {!threads.has(current) &&
                !query &&
                (busy || prompt.trim() || refs.length > 0) && (
                  <div className="threadLine active">
                    <button onClick={() => showGallery(false)}>
                      <span>{job?.prompt || prompt || "参考图草稿"}</span>
                    </button>
                    {!busy && (
                      <More label="草稿操作">
                        <button onClick={() => deleteChat(current)}>
                          <Trash2 />
                          删除草稿
                        </button>
                      </More>
                    )}
                  </div>
                )}
              {[...drafts.current]
                .filter(
                  ([key, draft]) =>
                    key !== current &&
                    !threads.has(key) &&
                    (draft.prompt || "参考图")
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                )
                .map(([key, draft]) => (
                  <div className="threadLine" key={key}>
                    <button
                      disabled={busy || reading}
                      onClick={() => switchThread(key)}
                    >
                      <span>草稿 · {draft.prompt || "参考图"}</span>
                    </button>
                    <More label="草稿操作">
                      <button onClick={() => deleteChat(key)}>
                        <Trash2 />
                        删除草稿
                      </button>
                    </More>
                  </div>
                ))}
              <ThreadListPrimitive.Items>
                {({ threadListItem: t }) => {
                  const entries = threads.get(t.id);
                  if (
                    !entries ||
                    ![
                      t.title,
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
                        (current === t.id && !gallery ? "active" : "")
                      }
                    >
                      <ThreadListItemPrimitive.Trigger
                        title={t.title}
                        disabled={busy || reading}
                        onClick={() => {
                          if (current === t.id) {
                            showGallery(false);
                            if (innerWidth < 760) collapse(true);
                          }
                        }}
                      >
                        <span>
                          <ThreadListItemPrimitive.Title />
                        </span>
                      </ThreadListItemPrimitive.Trigger>
                      <More label="对话操作">
                        <button onClick={() => rename(t.id, t.title)}>
                          <PencilLine />
                          重命名
                        </button>
                        <button
                          disabled={busy && current === t.id}
                          onClick={() => deleteChat(t.id)}
                        >
                          <Trash2 />
                          删除对话
                        </button>
                      </More>
                    </ThreadListItemPrimitive.Root>
                  );
                }}
              </ThreadListPrimitive.Items>
              {query && <small className="emptySearch">没有匹配的对话</small>}
            </nav>
          </ThreadListPrimitive.Root>
        </aside>
        {!collapsed && (
          <button
            className="shade"
            aria-label="收起侧栏"
            onClick={() => collapse(true)}
          />
        )}
        <section className="content">
          <header>
            <button aria-label="切换侧栏" onClick={() => collapse(!collapsed)}>
              <PanelLeft />
            </button>
            <strong>
              {gallery
                ? "作品库"
                : titles[current] || turns[0]?.prompt || "新对话"}
            </strong>
            <span className="model">
              {job?.chat || mode === "聊天"
                ? "Qwen3-VL 8B"
                : mode === "绘图" || job
                  ? "Qwen-Image 2.1 Turbo"
                  : "Qwen · 本地"}
            </span>
            {!gallery && turns.length > 0 && (
              <More label="当前对话操作">
                <button
                  onClick={() =>
                    rename(current, titles[current] || turns[0].prompt)
                  }
                >
                  <PencilLine />
                  重命名
                </button>
                <button disabled={busy} onClick={() => deleteChat(current)}>
                  <Trash2 />
                  删除对话
                </button>
              </More>
            )}
          </header>
          {drag && <div className="drag">松开以添加参考图</div>}
          {gallery ? (
            <section className="library">
              {busy && <Thinking job={job} />}
              <div className="row">
                <div className="filters">
                  {["全部", "生图", "改图", "收藏"].map((name) => (
                    <button
                      key={name}
                      aria-pressed={name === category}
                      onClick={() => setCategory(name)}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <label className="search">
                  <Search />
                  <input
                    type="search"
                    placeholder="搜索作品"
                    aria-label="搜索作品"
                    value={librarySearch}
                    onChange={(e) => setLibrarySearch(e.target.value)}
                  />
                </label>
                <select
                  aria-label="按比例筛选"
                  className="shape"
                  value={shape}
                  onChange={(e) => changeShape(e.target.value)}
                >
                  {["全部比例", "横图", "竖图", "方形"].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
                <small>{displayed.length} 张</small>
                <div className="views">
                  <input
                    type="range"
                    aria-label="缩略图大小"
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
                  <button
                    aria-label="方格视图"
                    title="方格视图"
                    aria-pressed={square}
                    onClick={() => {
                      setSquare(!square);
                      localStorage.setItem("square", square ? "0" : "1");
                    }}
                  >
                    <SquareDashed />
                  </button>
                  <button
                    aria-label="切换时间排序"
                    title={oldest ? "最早优先" : "最新优先"}
                    aria-pressed={oldest}
                    onClick={() => setOldest(!oldest)}
                  >
                    <ArrowUpDown />
                    {oldest ? "最早" : "最新"}
                  </button>
                  <button
                    aria-label="紧凑视图"
                    title="切换缩略图大小"
                    aria-pressed={compact}
                    onClick={() => {
                      localStorage.setItem("compact", compact ? "0" : "1");
                      setCompact(!compact);
                    }}
                  >
                    {compact ? <LayoutGrid /> : <Grid3X3 />}
                  </button>
                </div>
                <div className="bulk">
                  {selection ? (
                    <>
                      <button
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
                        全选
                      </button>
                      <button
                        className="add-selected"
                        disabled={!picked.length || busy || reading}
                        onClick={() => addReferences(picked)}
                      >
                        <ImagePlus />
                        用作参考 ({picked.length})
                      </button>
                      <button
                        className="danger"
                        disabled={!picked.length || busy}
                        onClick={removeSelection}
                      >
                        删除所选
                      </button>
                      <button onClick={() => choose(null)}>取消</button>
                    </>
                  ) : (
                    <button
                      disabled={!displayed.length || busy}
                      onClick={() => choose([])}
                    >
                      选择
                    </button>
                  )}
                </div>
                <button onClick={() => showGallery(false)}>
                  <ArrowLeft />
                  返回创作
                </button>
              </div>

              {list.length === 0 && (
                <div className="noresults">
                  <Images />
                  <p>作品库为空，生成的图片会保存在这里。</p>
                  <button onClick={() => showGallery(false)}>去创作</button>
                </div>
              )}
              {list.length > 0 && !displayed.length && (
                <div className="noresults">
                  没有匹配的作品
                  <button
                    onClick={() => {
                      setLibrarySearch("");
                      setCategory("全部");
                      changeShape("全部比例");
                    }}
                  >
                    清除筛选
                  </button>
                </div>
              )}
              {days.size > 1 && (
                <div className="dates">
                  <CalendarDays />
                  {[...days.keys()].map((date, n) => (
                    <button
                      key={date}
                      onClick={() =>
                        document
                          .getElementById("group-" + n)
                          ?.scrollIntoView({ block: "start" })
                      }
                    >
                      {date}
                    </button>
                  ))}
                </div>
              )}
              {[...days].map(([date, entries], n) => (
                <section className="day" key={date} id={"group-" + n}>
                  <h3>
                    {date}
                    <small>{entries.length} 张</small>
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
                        <button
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
                            {i.size} {i.parent || i.original ? " · 改图" : ""}
                          </small>
                        </button>
                        {!selection && (
                          <More label="作品操作">
                            {heartButton(i.id)}
                            {followActions(i)}
                            <button onClick={() => preview(displayed, index)}>
                              <Expand />
                              放大预览
                            </button>
                            <button disabled={busy} onClick={() => open(i)}>
                              <MessageSquare />
                              查看对话
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => addReferences([i])}
                            >
                              <ImagePlus />
                              添加为参考图
                            </button>
                            <a download={"Qwen-" + i.id + ".png"} href={i.src}>
                              <Download />
                              下载
                            </a>
                            <button
                              disabled={busy}
                              onClick={() => removeWork(i)}
                            >
                              <Trash2 />
                              删除作品
                            </button>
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
                !turns.length && !busy ? "conversation empty" : "conversation"
              }
            >
              <ThreadPrimitive.Viewport
                className="feed"
                ref={feed}
                role="log"
                aria-label="对话记录"
              >
                {!turns.length && !busy && (
                  <div className="welcome">
                    <h2>
                      {split
                        ? "调整画面衔接"
                        : refs.length
                          ? "想怎样修改画面？"
                          : "今天想聊什么，或画点什么？"}
                    </h2>
                  </div>
                )}
                <ThreadPrimitive.Messages>
                  {({ message }) => {
                    const row = message.metadata.custom.row;
                    if (message.role === "user")
                      return (
                        <MessagePrimitive.Root className="question">
                          <div>
                            <MessagePrimitive.Attachments>
                              {({ attachment }) => (
                                <AttachmentPrimitive.Root>
                                  <button
                                    onClick={() =>
                                      preview(row.inputs, Number(attachment.id))
                                    }
                                  >
                                    <img
                                      src={
                                        row.inputs[Number(attachment.id)].src
                                      }
                                      alt={attachment.name}
                                    />
                                  </button>
                                </AttachmentPrimitive.Root>
                              )}
                            </MessagePrimitive.Attachments>
                          </div>
                          {row.inputs
                            ?.filter((i) => i.reply)
                            .map((image) => (
                              <button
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
                                <span>追问 · {image.prompt}</span>
                              </button>
                            ))}
                          <MessagePrimitive.Parts />
                          <ActionBarPrimitive.Root className="copybar">
                            <button
                              aria-label="引用这条消息"
                              title="引用这条消息"
                              disabled={busy}
                              onClick={() => quoteText(row)}
                            >
                              <Quote />
                            </button>
                            <ActionBarPrimitive.Copy title="复制提示词">
                              <Copy />
                            </ActionBarPrimitive.Copy>
                          </ActionBarPrimitive.Root>
                        </MessagePrimitive.Root>
                      );
                    if (row.chat)
                      return (
                        <MessagePrimitive.Root className="text-reply">
                          <div className="byline">
                            Qwen3-VL <small>8B</small>
                            {!row.pending && (
                              <ActionBarPrimitive.Root className="actions">
                                <More label="回答操作">
                                  <button
                                    disabled={busy}
                                    onClick={() =>
                                      quoteText({ prompt: row.answer })
                                    }
                                  >
                                    <Quote />
                                    引用回答
                                  </button>
                                  <button
                                    onClick={async () => {
                                      try {
                                        await navigator.clipboard.writeText(
                                          row.answer,
                                        );
                                        notify("回答已复制");
                                      } catch {
                                        notify("请手动复制");
                                      }
                                    }}
                                  >
                                    <Copy />
                                    复制回答
                                  </button>
                                  <button
                                    disabled={busy}
                                    onClick={() => {
                                      setMode("绘图");
                                      setPrompt(row.answer);
                                      focusComposer();
                                    }}
                                  >
                                    <ImagePlus />
                                    用回答绘图
                                  </button>
                                </More>
                              </ActionBarPrimitive.Root>
                            )}
                          </div>
                          <div className="prose">
                            <Markdown
                              remarkPlugins={[remarkGfm]}
                              components={{
                                img: ({ alt }) => <span>{alt}</span>,
                                a: ({ href, children }) =>
                                  /^https?:\/\//.test(href || "") ? (
                                    <a
                                      href={href}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      {children}
                                    </a>
                                  ) : (
                                    <span>{children}</span>
                                  ),
                              }}
                            >
                              {row.answer || "…"}
                            </Markdown>
                          </div>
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
                          id={"turn-" + row.id}
                          className={compare === row.id ? "comparing" : ""}
                          style={{
                            "--ratio":
                              row.size.split("x")[0] / row.size.split("x")[1],
                          }}
                        >
                          <div className="byline">
                            {row.legacy ? "历史作品" : "Qwen Image"}
                            <small>
                              {row.split
                                ? "上下组合 · " + row.split + "% · "
                                : row.inputs?.length
                                  ? row.inputs.length + " 张参考图 · "
                                  : ""}
                              {row.size.replace("x", " × ")}
                              {row.duration ? " · " + time(row.duration) : ""}
                            </small>
                            {!row.pending && (
                              <ActionBarPrimitive.Root className="actions">
                                <More label="图片操作">
                                  {heartButton(row.id)}
                                  {followActions(row)}
                                  <button
                                    disabled={busy || reading}
                                    onClick={() => addReferences([row])}
                                  >
                                    <ImagePlus />
                                    引用图片
                                  </button>
                                  {!row.legacy && (
                                    <button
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
                                      重新生成
                                    </button>
                                  )}
                                  <button
                                    disabled={busy}
                                    onClick={() => edit(row)}
                                  >
                                    <PencilLine />
                                    继续修改
                                  </button>
                                  {parent && (
                                    <button
                                      onClick={() =>
                                        setCompare(
                                          compare === row.id ? false : row.id,
                                        )
                                      }
                                    >
                                      <Columns2 />
                                      {compare === row.id ? "单图" : "对比"}
                                    </button>
                                  )}
                                  {!row.legacy && (
                                    <button
                                      disabled={busy}
                                      onClick={() => setPrompt(row.prompt)}
                                    >
                                      <Copy />
                                      复用提示词
                                    </button>
                                  )}
                                  {!!row.inputs?.length && (
                                    <button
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
                                      恢复输入
                                    </button>
                                  )}
                                  <a
                                    download={"Qwen-" + row.id + ".png"}
                                    href={row.src}
                                  >
                                    <Download />
                                    下载
                                  </a>
                                  <button
                                    disabled={busy}
                                    onClick={() => removeWork(row)}
                                  >
                                    <Trash2 />
                                    删除作品
                                  </button>
                                </More>
                              </ActionBarPrimitive.Root>
                            )}
                          </div>
                          <div className="answer">
                            {compare === row.id && parent && (
                              <button
                                className="before-image"
                                onClick={() => preview(slides, 0)}
                              >
                                <img src={parent.src} alt="原图" />
                              </button>
                            )}
                            {src && (
                              <button
                                onClick={() =>
                                  preview(slides, slides.length - 1)
                                }
                              >
                                <img
                                  src={src}
                                  onLoad={(event) => {
                                    const article =
                                      event.currentTarget.closest("article");
                                    if (
                                      article ===
                                        feed.current?.lastElementChild &&
                                      !compare &&
                                      !row.pending
                                    )
                                      feed.current.scrollTop =
                                        feed.current.scrollHeight;
                                  }}
                                  alt={row.pending ? "生成预览" : "生成结果"}
                                />
                              </button>
                            )}
                          </div>
                        </article>
                      </MessagePrimitive.Root>
                    );
                  }}
                </ThreadPrimitive.Messages>
                <ThreadPrimitive.ScrollToBottom
                  className="bottom"
                  title="回到底部"
                >
                  <ArrowDown />
                </ThreadPrimitive.ScrollToBottom>
              </ThreadPrimitive.Viewport>
              <div className="dock">
                {busy && <Thinking job={job} />}
                {notice && <p role="status">{notice}</p>}
                {ref && size === "original" && (
                  <small className="resolution">
                    按图 1 输出 {outputSize.replace("x", " × ")}
                    {outputSize !== renderSize(outputSize) &&
                      " · 推理 " +
                        renderSize(outputSize).replace("x", " × ") +
                        "，完成后缩放至原尺寸"}
                  </small>
                )}
                <ComposerPrimitive.Root className="composer">
                  {!busy && refs.some((i) => i.reply) && (
                    <div className="reply-banner">
                      <Reply />
                      <span>追问 · {refs.find((i) => i.reply).prompt}</span>
                      <button
                        type="button"
                        aria-label="取消追问"
                        onClick={() => setRefs(refs.filter((i) => !i.reply))}
                      >
                        <X />
                      </button>
                    </div>
                  )}
                  {refs.length > 0 && (
                    <div className="refs">
                      {refs.map((image, i) => (
                        <div className="thumb" key={i}>
                          <button
                            type="button"
                            title="预览参考图"
                            onClick={() => preview(refs, i)}
                          >
                            <img src={image.src} alt={"图 " + (i + 1)} />
                          </button>
                          <strong>图 {i + 1}</strong>
                          {i > 0 && (
                            <button
                              type="button"
                              disabled={busy}
                              title="向前移动"
                              onClick={() => move(i, -1)}
                            >
                              <ArrowLeft />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            title="移除"
                            onClick={() =>
                              setRefs(refs.filter((_, n) => n !== i))
                            }
                          >
                            <X />
                          </button>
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
                    disabled={busy}
                    submitMode="enter"
                    rows={2}
                    maxRows={5}
                    placeholder={
                      mode === "聊天"
                        ? "输入问题，或上传图片提问…"
                        : refs.some((i) => i.reply)
                          ? "继续描述想调整的地方…"
                          : split
                            ? "描述两部分如何衔接，例如统一光线和背景…"
                            : refs.length > 1
                              ? "例如：保留图 1 的上半身，搭配图 2 的下半身，统一光线和比例…"
                              : ref
                                ? "描述要修改的部分…"
                                : mode === "自动"
                                  ? "问点什么，或描述想创作的画面…"
                                  : "描述你的画面…"
                    }
                  />
                  <div className="row">
                    <input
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
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => input.current.click()}
                    >
                      <Plus />
                      {ref ? "追加图片" : "添加图片"}
                    </button>

                    <label className="mode-switch">
                      <select
                        aria-label="发送模式"
                        disabled={busy}
                        value={mode}
                        onChange={(e) => setMode(e.target.value)}
                      >
                        {["自动", "聊天", "绘图"].map((m) => (
                          <option key={m}>{m}</option>
                        ))}
                      </select>
                      <ChevronDown />
                    </label>
                    {mode !== "聊天" && (
                      <label>
                        <Scan />
                        <select
                          aria-label="尺寸"
                          disabled={busy}
                          value={ref ? size : outputSize}
                          onChange={(e) => setSize(e.target.value)}
                        >
                          {ref && (
                            <option value="original">
                              原图尺寸 · {ref.size.replace("x", " × ")}
                            </option>
                          )}
                          {sizes.map((s) => (
                            <option value={s} key={s}>
                              {s.replace("x", " × ")}
                            </option>
                          ))}
                        </select>
                        <ChevronDown />
                      </label>
                    )}
                    {list.length > 0 && (
                      <button
                        type="button"
                        className="pick-library"
                        aria-label="从作品库选图"
                        title="从作品库选图"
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
                      </button>
                    )}
                    <ComposerPrimitive.Send
                      className="send"
                      aria-label={
                        mode === "聊天" ? "发送" : ref ? "生成改图" : "生成"
                      }
                      title="Enter 发送，Shift + Enter 换行"
                      disabled={busy || reading || !prompt.trim()}
                    >
                      <ArrowUp />
                    </ComposerPrimitive.Send>
                  </div>
                </ComposerPrimitive.Root>
                {!turns.length && !busy && !refs.length && !prompt && (
                  <div className="ideas">
                    {[
                      [
                        "胶片摄影",
                        "雨后的东京街头，路面倒映着霓虹灯，35mm 胶片摄影，低饱和色调",
                      ],
                      [
                        "建筑空间",
                        "海岸边的清水混凝土美术馆，午后侧光穿过天窗，长焦建筑摄影",
                      ],
                      [
                        "水彩插画",
                        "山间的小火车驶过茶田，远处云海翻涌，湿画法水彩，保留纸张纹理",
                      ],
                    ].map(([name, value], index) => (
                      <button
                        key={name}
                        aria-label={name}
                        onClick={() => {
                          setPrompt(value);
                          document.querySelector(".composer textarea")?.focus();
                        }}
                      >
                        <i aria-hidden="true" />
                        <span>
                          {name}
                          <small>
                            {["雨夜霓虹", "海岸美术馆", "山间列车"][index]}
                          </small>
                        </span>
                        <ArrowUpRight />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </ThreadPrimitive.Root>
          )}
        </section>
        {feedback && (
          <div role="status" className="feedback">
            {feedback}
          </div>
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
                  <button
                    disabled={busy || reading}
                    onClick={() => {
                      setViewer(null);
                      follow(lookup.get(image.id));
                    }}
                  >
                    <Reply />
                    追问这张图
                  </button>
                  <button
                    disabled={busy || reading}
                    onClick={() => {
                      setViewer(null);
                      addReferences([image]);
                    }}
                  >
                    <ImagePlus />
                    引用图片
                  </button>
                  <button
                    disabled={busy || reading}
                    onClick={() => {
                      setViewer(null);
                      quoteText(image);
                    }}
                  >
                    <Quote />
                    引用提示词
                  </button>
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
createRoot(document.getElementById("root")).render(<Studio />);
