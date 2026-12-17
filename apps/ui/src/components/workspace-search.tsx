"use client";

import { type ComponentType, useEffect, useId, useState } from "react";
import { HiOutlineMagnifyingGlass } from "react-icons/hi2";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { type UiTextKey, useUiText } from "@/i18n/use-ui-text";
import { cn } from "@/lib/utils";

type Destination<T> = {
  icon: ComponentType<{ className?: string }>;
  label: UiTextKey;
  value: T;
};

export function WorkspaceSearch<T extends string>({
  items,
  labelClassName,
  onSelect,
  triggerClassName,
}: {
  items: Destination<T>[];
  labelClassName: string;
  onSelect: (value: T) => void;
  triggerClassName: string;
}) {
  const t = useUiText();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const matches = items.filter((item) =>
    t(item.label).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const active = matches[index] ?? matches[0];

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        event.altKey ||
        event.shiftKey ||
        !(event.ctrlKey || event.metaKey) ||
        (event.key.toLowerCase() !== "k" && event.code !== "KeyK") ||
        document.querySelector('[role="dialog"],[role="alertdialog"],[role="menu"]') ||
        (event.target instanceof HTMLElement &&
          (event.target.isContentEditable ||
            event.target.closest("input,textarea,select,[role=textbox]")))
      )
        return;
      event.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  function setVisible(visible: boolean) {
    setOpen(visible);
    setQuery("");
    setIndex(0);
  }

  function choose(item: Destination<T>) {
    setVisible(false);
    onSelect(item.value);
  }

  return (
    <Dialog onOpenChange={setVisible} open={open}>
      <DialogTrigger asChild>
        <Button
          aria-keyshortcuts="Control+k Meta+k"
          aria-label={t("Search workspace")}
          className={cn(triggerClassName, "bg-secondary/65 font-normal")}
          data-demo-id="workspace-search"
          title={t("Search workspace")}
          variant="ghost"
        >
          <HiOutlineMagnifyingGlass className="!size-5" />
          <span className={cn(labelClassName, "grow text-start")}>{t("Search")}</span>
          <kbd className={cn(labelClassName, "text-xs font-medium")}>
            {typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)
              ? "⌘ K"
              : "Ctrl K"}
          </kbd>
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="flex max-h-[85dvh] flex-col">
        <DialogHeader>
          <DialogTitle>{t("Search workspace")}</DialogTitle>
        </DialogHeader>
        <div className="relative mx-4 mt-4">
          <HiOutlineMagnifyingGlass className="absolute start-3 top-3 size-4 text-muted-foreground" />
          <Input
            aria-activedescendant={active && id + active.value}
            aria-autocomplete="list"
            aria-controls={id}
            aria-expanded="true"
            aria-label={t("Search workspace")}
            className="ps-10"
            onChange={(event) => {
              setQuery(event.target.value);
              setIndex(0);
            }}
            onKeyDown={(event) => {
              if (!active || event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                event.preventDefault();
                choose(active);
              } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                const next =
                  (index + (event.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length;
                setIndex(next);
                document
                  .getElementById(id + matches[next]?.value)
                  ?.scrollIntoView({ block: "nearest" });
              }
            }}
            placeholder={t("Search")}
            role="combobox"
            value={query}
          />
        </div>
        <div aria-label={t("Workspace")} className="overflow-y-auto p-3" id={id} role="listbox">
          {matches.map((item, i) => (
            <Button
              aria-selected={item === active}
              className="w-full justify-start gap-3 font-medium aria-selected:bg-accent aria-selected:text-signal"
              id={id + item.value}
              key={item.value}
              onClick={() => choose(item)}
              onPointerMove={() => setIndex(i)}
              role="option"
              tabIndex={-1}
              variant="ghost"
            >
              <item.icon className="!size-5" />
              {t(item.label)}
            </Button>
          ))}
        </div>
        {!active && (
          <p className="pb-6 text-center text-sm text-muted-foreground" role="status">
            {t("No matching sections.")}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
