import { Progress } from "./ui/progress";
import { useState } from "react";
import { Models } from "./models";
import { Boxes, MessageSquare, Settings2 } from "lucide-react";
import { Button, Choice, Option } from "./controls";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "./ui/dialog";
import {
  Languages,
  Keyboard,
  X,
  Brain,
  Type,
  SlidersHorizontal,
  TextQuote,
} from "lucide-react";
import { language, t } from "./locale";
export function SettingsDialog({
  initial,
  models,
  job,
  prefs,
  update,
  memory,
  usage,
  clear,
  close,
  busy,
}) {
  const en = language === "en";
  const [page, setPage] = useState(initial);
  const sections = [
    ["general", Settings2, en ? "General" : "通用"],
    ["chat", MessageSquare, en ? "Chat" : "聊天"],
    ["models", Boxes, en ? "Models" : "模型管理"],
    ["memory", Brain, en ? "Memory" : "对话记忆"],
  ];
  const rows = [
    [
      "language",
      Languages,
      en ? "Language" : "界面语言",
      [
        ["zh", "简体中文"],
        ["en", "English"],
      ],
    ],
    [
      "defaultMode",
      SlidersHorizontal,
      en ? "New chats" : "新对话默认模式",
      ["自动", "聊天", "绘图"].map((m) => [m, t(m)]),
    ],
    [
      "shortcut",
      Keyboard,
      en ? "Send with" : "发送快捷键",
      [
        ["enter", "Enter"],
        ["ctrlEnter", "⌘ / Ctrl + Enter"],
      ],
    ],
    [
      "fontSize",
      Type,
      en ? "Chat text size" : "对话字号",
      [
        ["14", en ? "Default · 14" : "标准 · 14"],
        ["13", en ? "Small · 13" : "小 · 13"],
        ["15", en ? "Medium · 15" : "中 · 15"],
        ["17", en ? "Large · 17" : "大 · 17"],
        ["19", en ? "Larger · 19" : "特大 · 19"],
      ],
    ],
    [
      "style",
      TextQuote,
      en ? "Response style" : "回答风格",
      [
        ["normal", en ? "Default" : "默认"],
        ["brief", en ? "Concise" : "简洁"],
        ["detail", en ? "Detailed" : "详细"],
      ],
    ],
  ];
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="preferences settings-page"
      >
        <div className="settings-nav">
          <div className="prefs-title">
            <DialogTitle>{t("设置")}</DialogTitle>
          </div>
          {sections.map(([id, Icon, name]) => (
            <Button
              key={id}
              aria-pressed={page === id}
              onClick={() => setPage(id)}
            >
              <Icon />
              <span>{name}</span>
            </Button>
          ))}
        </div>
        <section className="settings-main" key={page}>
          <div className="prefs-title">
            <h2>{sections.find((i) => i[0] === page)[2]}</h2>{" "}
            <DialogClose asChild aria-label={t("关闭")}>
              <Button>
                <X />
              </Button>
            </DialogClose>
          </div>{" "}
          <DialogDescription>
            {page === "models" ? (
              en ? (
                "Model selection applies to this Mac."
              ) : (
                "模型选择对这台 Mac 上的所有工作台窗口生效。"
              )
            ) : (
              <>
                {en
                  ? "Changes are saved in this browser."
                  : "更改会自动保存在当前浏览器。"}
              </>
            )}
          </DialogDescription>
          {page === "models" && <Models state={models} job={job} />}
          {rows
            .filter(([id]) =>
              page === "general"
                ? ["language", "fontSize"].includes(id)
                : page === "chat" &&
                  ["style", "shortcut", "defaultMode"].includes(id),
            )
            .map(([key, Icon, label, options]) => (
              <label key={key}>
                <Icon />
                {label}
                <Choice
                  aria-label={label}
                  value={prefs[key] || options[0][0]}
                  onChange={(e) => update({ [key]: e.target.value })}
                >
                  {options.map(([id, name]) => (
                    <Option key={id} value={id}>
                      {name}
                    </Option>
                  ))}
                </Choice>
              </label>
            ))}
          {page === "memory" && (
            <div className="prefs-memory">
              <b>
                <Brain />
                {en ? "Conversation memory" : "对话记忆"}
                <small>8,192 tokens</small>
              </b>
              <p>
                {en
                  ? "Earlier turns are summarized automatically as context fills. The full chat stays available."
                  : "上下文接近上限时自动总结较早的对话，保留完整聊天记录。"}
              </p>
              {usage > 0 && (
                <>
                  <Progress
                    aria-label={en ? "Context usage" : "上下文用量"}
                    value={Math.min(100, (usage / 8192) * 100)}
                  />
                  <p>
                    {en
                      ? "Last request · estimated input"
                      : "上次问答 · 预计输入"}{" "}
                    {usage.toLocaleString()} / 8,192 tokens
                  </p>
                </>
              )}
              {memory && (
                <>
                  <details open>
                    <summary>
                      {en
                        ? "Summary · " + memory.ids.length + " turns"
                        : "前 " + memory.ids.length + " 轮摘要"}
                    </summary>
                    <p>{memory.summary}</p>
                  </details>
                  <Button disabled={busy} onClick={clear}>
                    {en ? "Clear summary" : "清除摘要"}
                  </Button>
                </>
              )}
            </div>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
