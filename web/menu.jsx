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
      <DropdownMenuTrigger asChild className="more" aria-label={label}>
        <Button title={label}>
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        className="menu"
        onKeyDown={(e) => e.currentTarget.setAttribute("data-keyboard", "")}
        onPointerMove={(e) => e.currentTarget.removeAttribute("data-keyboard")}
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
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "./ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
} from "./ui/alert-dialog";
import { useState } from "react";
export function Decision({ config, finish }) {
  const [name, setName] = useState(config.value ?? "");
  const dismiss = (open) => {
    if (!open) finish(null);
  };
  if (config.value === undefined)
    return (
      <AlertDialog open onOpenChange={dismiss}>
        <AlertDialogContent className="decision">
          <AlertDialogTitle>{config.title}</AlertDialogTitle>
          <AlertDialogDescription>{config.detail}</AlertDialogDescription>
          <div className="row">
            <AlertDialogCancel>{t("取消")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className="danger"
              onClick={(e) => {
                e.preventDefault();
                finish(true);
              }}
            >
              {t("删除")}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    );
  return (
    <Dialog open onOpenChange={dismiss}>
      <DialogContent className="decision" showCloseButton={false}>
        <DialogTitle>{config.title}</DialogTitle>
        <DialogDescription>{config.detail}</DialogDescription>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) finish(name.trim());
          }}
        >
          <Input
            aria-label={t("对话名称")}
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="row">
            <DialogClose asChild>
              <Button type="button">{t("取消")}</Button>
            </DialogClose>
            <Button className="save" disabled={!name.trim()}>
              {t("保存")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
