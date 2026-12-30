import { Button, Input } from "./controls";
import { t } from "./locale";
import { Children } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Ellipsis } from "lucide-react";
export function More({ label, children }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        asChild
        className="more"
        aria-label={label}
        title={label}
      >
        <Button>
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        className="menu"
        align="end"
        sideOffset={5}
        collisionPadding={10}
      >
        {Children.map(
          children,
          (child) =>
            child && (
              <DropdownMenuItem asChild disabled={child.props.disabled}>
                {child}
              </DropdownMenuItem>
            ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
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
              <Input
                aria-label={t("对话名称")}
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            )}
            <div className="row">
              <Dialog.Close asChild type="button">
                <Button>{t("取消")}</Button>
              </Dialog.Close>
              <Button
                className={editing ? "save" : "danger"}
                disabled={editing && !name.trim()}
              >
                {editing ? t("保存") : t("删除")}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
