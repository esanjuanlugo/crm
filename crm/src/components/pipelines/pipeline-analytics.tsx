"use client";

import { useMemo } from "react";
import type { Deal, PipelineStage } from "@/types";
import { DollarSign, TrendingUp, BarChart3, Trophy, Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import { formatCurrency } from "@/lib/currency";
import { useLocale, useTranslations } from "next-intl";
import { computeStageProbability } from "@/lib/pipeline-probability";
import { isSystemStage, sortStages } from "@/lib/pipelines/stage-status";
import { dealClosedAt } from "@/lib/dashboard/queries";
import { cn } from "@/lib/utils";

interface PipelineAnalyticsProps {
  stages: PipelineStage[];
  deals: Deal[];
}

const COPY_ES = {
  probabilities: "Probabilidad de cada etapa en este embudo:",
};

const COPY_EN: typeof COPY_ES = {
  probabilities: "Probability of each stage in this pipeline:",
};

export function PipelineAnalytics({ stages, deals }: PipelineAnalyticsProps) {
  const t = useTranslations("Pipelines.analytics");
  const locale = useLocale();
  const L = locale === "es" ? COPY_ES : COPY_EN;
  const { defaultCurrency } = useAuth();
  const sortedStages = useMemo(() => sortStages(stages), [stages]);

  const stats = useMemo(() => {
    const stageById = new Map(sortedStages.map((s) => [s.id, s]));
    // Abiertas = las que estan en etapas normales (no Ganada ni Perdida).
    // El estatus coincide con la etapa (migracion 045); se revisan ambos
    // por si la migracion aun no se aplico.
    const openDeals = deals.filter(
      (d) =>
        !isSystemStage(stageById.get(d.stage_id)) &&
        d.status !== "won" &&
        d.status !== "lost",
    );
    // Ganadas (total): las que estan en la etapa Ganada de este embudo,
    // sin importar la fecha. (status se revisa por si la 045 no se aplico.)
    const wonDeals = deals.filter(
      (d) => stageById.get(d.stage_id)?.kind === "won" || d.status === "won",
    );

    const totalCount = openDeals.length;
    const totalValue = openDeals.reduce((sum, d) => sum + Number(d.value || 0), 0);
    const wonTotalCount = wonDeals.length;
    const wonTotalValue = wonDeals.reduce((sum, d) => sum + Number(d.value || 0), 0);

    const weightedValue = openDeals.reduce((sum, d) => {
      const stage = stageById.get(d.stage_id);
      if (!stage) return sum;
      const prob = computeStageProbability(stage, sortedStages);
      return sum + Number(d.value || 0) * prob;
    }, 0);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    // Fecha de cierre real (closed_at, migracion 044), no la ultima edicion.
    const thisMonth = (d: Deal) => new Date(dealClosedAt(d)) >= monthStart;
    const wonThisMonth = deals.filter(
      (d) => d.status === "won" && thisMonth(d),
    ).length;

    return {
      totalCount,
      totalValue,
      weightedValue,
      wonThisMonth,
      wonTotalCount,
      wonTotalValue,
    };
  }, [deals, sortedStages]);

  // Solo las etapas normales: Ganada (100 %) y Perdida (0 %) no ponderan.
  const probText = sortedStages
    .filter((s) => !isSystemStage(s))
    .map(
      (s) =>
        s.name +
        " " +
        Math.round(computeStageProbability(s, sortedStages) * 100) +
        " %",
    )
    .join(", ");

  return (
    <TooltipProvider>
      {/* Una sola tarjeta; gap-px sobre bg-border dibuja divisores finos.
          5 columnas en escritorio; en pantallas medianas 3 + 2 (rejilla de
          6: las tres primeras ocupan 2 y las dos ultimas 3); en celular
          2 columnas y la ultima a todo lo ancho, sin huecos. */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border/60 md:grid-cols-6 xl:grid-cols-5">
        <Metric
          icon={<BarChart3 className="h-4 w-4 text-muted-foreground" />}
          label={t("totalDeals")}
          value={String(stats.totalCount)}
          tooltip={t("totalDealsTooltip")}
          className="md:col-span-2 xl:col-span-1"
          t={t}
        />
        <Metric
          icon={<DollarSign className="h-4 w-4 text-primary" />}
          label={t("pipelineValue")}
          value={formatCurrency(stats.totalValue, defaultCurrency)}
          tooltip={t("pipelineValueTooltip")}
          className="md:col-span-2 xl:col-span-1"
          t={t}
        />
        <Metric
          icon={<TrendingUp className="h-4 w-4 text-purple-400" />}
          label={t("weightedValue")}
          value={formatCurrency(stats.weightedValue, defaultCurrency)}
          tooltip={t("weightedValueTooltip") + " " + L.probabilities + " " + probText + "."}
          className="md:col-span-2 xl:col-span-1"
          t={t}
        />
        {/* Ganadas (mes) y Ganadas (total): mismo trofeo dorado (como WonDeals). */}
        <Metric
          icon={<Trophy className="h-4 w-4 text-amber-400" />}
          label={t("wonThisMonth")}
          value={String(stats.wonThisMonth)}
          tooltip={t("wonThisMonthTooltip")}
          className="md:col-span-3 xl:col-span-1"
          t={t}
        />
        <Metric
          icon={<Trophy className="h-4 w-4 text-amber-400" />}
          label={t("wonTotal")}
          value={String(stats.wonTotalCount)}
          sub={formatCurrency(stats.wonTotalValue, defaultCurrency)}
          tooltip={t("wonTotalTooltip")}
          className="col-span-2 md:col-span-3 xl:col-span-1"
          t={t}
        />
      </div>
    </TooltipProvider>
  );
}

function Metric({
  icon,
  label,
  value,
  sub,
  tooltip,
  className,
  t,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  /** Texto pequeno bajo el valor (p. ej. el monto). */
  sub?: string;
  tooltip: string;
  className?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  t: any;
}) {
  return (
    <div className={cn("group min-w-0 bg-card px-3 py-3 sm:px-4", className)}>
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <span className="shrink-0">{icon}</span>
        {/* Sin truncar: si no cabe, la etiqueta pasa a una segunda linea. */}
        <span className="min-w-0 leading-tight">{label}</span>
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                aria-label={t("howCalculated", { label })}
                className="shrink-0 text-muted-foreground opacity-40 transition-opacity hover:text-foreground group-hover:opacity-100 focus:outline-none focus-visible:opacity-100"
              />
            }
          >
            <Info className="h-3 w-3" />
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-xs text-left">
            {tooltip}
          </TooltipContent>
        </Tooltip>
      </div>
      <p className="mt-1 text-lg font-semibold tabular-nums tracking-tight text-foreground sm:text-xl">
        {value}
      </p>
      {sub && (
        <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">{sub}</p>
      )}
    </div>
  );
}
