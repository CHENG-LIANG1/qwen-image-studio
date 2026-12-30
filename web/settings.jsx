import { useState } from "react";
import { Models } from "./models";
import { Boxes, MessageSquare, Settings2 } from "lucide-react";
import { Button, Choice, Option } from "./controls";
import { Dialog } from "radix-ui";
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
        ["15", en ? "Default" : "标准"],
        ["17", en ? "Large" : "大"],
        ["19", en ? "Larger" : "特大"],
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
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay prefs-overlay" />
        <Dialog.Content className="preferences settings-page">
          <div className="settings-nav">
            <div className="prefs-title">
              <Dialog.Title>{t("设置")}</Dialog.Title>
            </div>
            {sections.map(([id, Icon, name]) => (
              <Button
                key={id}
                aria-pressed={page === id}
                title={name}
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
              <Dialog.Close asChild aria-label={t("关闭")}>
                <Button>
                  <X />
                </Button>
              </Dialog.Close>
            </div>{" "}
            <Dialog.Description>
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
            </Dialog.Description>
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
                    <div className="memory-gauge">
                      <div
                        style={{
                          width: Math.min(100, (usage / 8192) * 100) + "%",
                        }}
                      />
                    </div>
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
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
