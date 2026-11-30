"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useAuth } from "@/hooks/use-auth";
import { formatCurrency } from "@/lib/currency";
import { dealHref, sortContactDeals } from "@/lib/inbox/contact-deals";
import { stageColor } from "@/lib/pipelines/stage-status";
import { cn } from "@/lib/utils";
import type { Deal, PipelineStage } from "@/types";

/**
 * Etiqueta de etapa con el color real del embudo, como en el tablero:
 * fondo suave, texto y punto del color de la etapa (Ganada/Perdida con sus
 * colores fijos de sistema). Es el unico indicador de estatus: no se
 * muestra ademas deal.status.
 */
export function DealStageBadge({ stage }: { stage: PipelineStage }) {
  const color = stageColor(stage);
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium"
      style={{
        backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)`,
        color,
      }}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      {stage.name}
    </span>
  );
}

interface ContactDealsListProps {
  deals: Deal[];
  /** Texto cuando el contacto no tiene oportunidades. */
  emptyText: string;
  /** Al hacer clic en una oportunidad (p. ej. cerrar el modal). */
  onNavigate?: () => void;
  /** Mostrar solo las primeras N con "Ver todas (N)". Sin limite si se omite. */
  previewLimit?: number;
  /** compact: panel de la bandeja; card: modal de detalles del contacto. */
  variant?: "compact" | "card";
}

/**
 * Lista de oportunidades de un contacto, compartida por el panel derecho de
 * la Bandeja y el modal "Detalles del contacto" (Contactos y Bandeja):
 * orden abiertas -> ganadas -> perdidas, etiqueta con el color de la etapa
 * y clic que abre la oportunidad en /pipelines.
 */
export function ContactDealsList({
  deals,
  emptyText,
  onNavigate,
  previewLimit,
  variant = "card",
}: ContactDealsListProps) {
  const t = useTranslations("Inbox.sidebar");
  const { defaultCurrency } = useAuth();
  const [showAll, setShowAll] = useState(false);

  if (deals.length === 0) {
    return <p className="px-1 text-xs text-muted-foreground">{emptyText}</p>;
  }

  const sorted = sortContactDeals(deals);
  const limited = previewLimit !== undefined && sorted.length > previewLimit;
  const visible = limited && !showAll ? sorted.slice(0, previewLimit) : sorted;

  return (
    <div className="space-y-2">
      {visible.map((deal) => (
        <Link
          key={deal.id}
          href={dealHref(deal)}
          onClick={onNavigate}
          title={t("openDeal")}
          className={cn(
            "block cursor-pointer rounded-lg border transition-colors hover:border-primary/40 focus-visible:border-primary focus-visible:outline-none",
            variant === "compact"
              ? "border-transparent bg-muted px-3 py-2 hover:bg-muted/70"
              : "border-border bg-muted/50 p-3 hover:bg-muted",
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 break-words text-sm font-medium text-foreground">
              {deal.title}
            </p>
            {deal.stage && <DealStageBadge stage={deal.stage} />}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatCurrency(deal.value ?? 0, deal.currency || defaultCurrency)}
          </p>
        </Link>
      ))}
      {limited && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="w-full rounded-lg px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-muted"
        >
          {showAll ? t("showLessDeals") : t("showAllDeals", { count: sorted.length })}
        </button>
      )}
    </div>
  );
}
