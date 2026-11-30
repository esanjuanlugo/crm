"use client";

import { useMemo, useState } from "react";
import { Check, Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { Tag } from "@/types";

interface ContactTagPickerProps {
  /** Todas las etiquetas de la cuenta. */
  allTags: Tag[];
  /** Ids de las etiquetas que tiene el contacto. */
  selectedIds: string[];
  /** Marcar o desmarcar una etiqueta existente. */
  onToggle: (tag: Tag) => void;
  /** Crear una etiqueta nueva con ese nombre y asignarla. */
  onCreate: (name: string) => void;
  /** Mientras se crea una etiqueta. */
  creating?: boolean;
}

/**
 * Boton "+" junto a ETIQUETAS en el panel del contacto: popover con buscador
 * para marcar o desmarcar varias etiquetas, y "Crear etiqueta 'X'" cuando lo
 * escrito no existe.
 */
export function ContactTagPicker({
  allTags,
  selectedIds,
  onToggle,
  onCreate,
  creating = false,
}: ContactTagPickerProps) {
  const t = useTranslations("Inbox.sidebar");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const trimmed = query.trim();
  const filtered = useMemo(() => {
    const q = trimmed.toLowerCase();
    return q ? allTags.filter((tag) => tag.name.toLowerCase().includes(q)) : allTags;
  }, [allTags, trimmed]);
  const exists = allTags.some(
    (tag) => tag.name.trim().toLowerCase() === trimmed.toLowerCase(),
  );
  const canCreate = trimmed.length > 0 && !exists;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger
        className="ml-auto flex h-5 w-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label={t("addTag")}
        title={t("addTag")}
      >
        <Plus className="h-3.5 w-3.5" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 gap-2 p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && canCreate && !creating) {
                e.preventDefault();
                onCreate(trimmed);
                setQuery("");
              }
            }}
            placeholder={t("searchTags")}
            className="h-8 w-full rounded-md border border-border bg-muted pl-8 pr-2 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
          />
        </div>

        <div className="max-h-56 overflow-y-auto">
          {filtered.length === 0 && !canCreate && (
            <p className="px-2 py-3 text-center text-xs text-muted-foreground">
              {t("noTagsFound")}
            </p>
          )}
          {filtered.map((tag) => {
            const selected = selectedIds.includes(tag.id);
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => onToggle(tag)}
                aria-pressed={selected}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-muted"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: tag.color }}
                />
                <span className="flex-1 truncate">{tag.name}</span>
                <Check
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 text-primary",
                    selected ? "opacity-100" : "opacity-0",
                  )}
                />
              </button>
            );
          })}
        </div>

        {canCreate && (
          <button
            type="button"
            disabled={creating}
            onClick={() => {
              onCreate(trimmed);
              setQuery("");
            }}
            className="flex w-full items-center gap-2 rounded-md border-t border-border px-2 pb-1 pt-2 text-left text-xs font-medium text-primary transition-colors hover:bg-muted disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t("createTag", { name: trimmed })}</span>
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
