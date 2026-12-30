import { t } from "./locale";
import { Children } from "react";
import { DropdownMenu } from "radix-ui";
import { Ellipsis } from "lucide-react";
export function More({ label, children }) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger className="more" aria-label={label} title={label}>
        <Ellipsis />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="menu"
          align="end"
          sideOffset={5}
          collisionPadding={10}
        >
          {Children.map(
            children,
            (child) =>
              child && (
                <DropdownMenu.Item asChild disabled={child.props.disabled}>
                  {child}
                </DropdownMenu.Item>
              ),
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
import { Dialog } from "radix-ui";
import { useState } from "react";
export function Decision({ config, finish }) {
  const [name, setName] = useState(config.value || "");
  const editing = config.value !== undefined;
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) finish(null);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="decision">
          <Dialog.Title>{config.title}</Dialog.Title>
          <Dialog.Description>{config.detail}</Dialog.Description>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              finish(editing ? name.trim() : true);
            }}
          >
            {editing && (
              <input
                aria-label={t("对话名称")}
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            )}
            <div className="row">
              <Dialog.Close type="button">{t("取消")}</Dialog.Close>
              <button
                className={editing ? "save" : "danger"}
                disabled={editing && !name.trim()}
              >
                {editing ? t("保存") : t("删除")}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
