"use client";

import { useMemo } from "react";
import type { Deal, PipelineStage } from "@/types";
import { DollarSign, TrendingUp, BarChart3, Trophy, Info, Target } from "lucide-react";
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
import { intlLocale } from "@/lib/locale";
import {
  averageDealValue,
  countDelta,
  monthBounds,
  monthOverMonth,
  wonBetween,
} from "@/lib/pipelines/pipeline-metrics";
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

    const totalCount = openDeals.length;
    const totalValue = openDeals.reduce((sum, d) => sum + Number(d.value || 0), 0);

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
    // Solo el embudo seleccionado: la pagina ya pasa sus oportunidades.
    const wonThisMonthDeals = deals.filter(
      (d) => d.status === "won" && thisMonth(d),
    );
    const wonThisMonth = wonThisMonthDeals.length;
    const wonThisMonthValue = wonThisMonthDeals.reduce(
      (sum, d) => sum + Number(d.value || 0),
      0,
    );

    // Ticket promedio: valor promedio de TODAS las oportunidades del
    // embudo seleccionado (abiertas, ganadas y perdidas).
    const ticket = averageDealValue(deals);

    // Comparacion con el mes anterior completo, por fecha de cierre.
    const { prevMonthStart } = monthBounds(now);
    const wonPrevMonth = wonBetween(deals, prevMonthStart, monthStart);

    return {
      totalCount,
      totalValue,
      weightedValue,
      wonThisMonth,
      wonThisMonthValue,
      ticket,
      wonCountVsPrev: countDelta(wonThisMonth, wonPrevMonth.count),
      wonValueVsPrev: monthOverMonth(wonThisMonthValue, wonPrevMonth.value),
      prevMonthName: prevMonthStart.toLocaleDateString(intlLocale(), { month: "long" }),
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

  const count = stats.wonCountVsPrev;
  const value = stats.wonValueVsPrev;

  return (
    <TooltipProvider>
      {/* Escritorio: franja de 4 indicadores + tarjeta de ganadas con 2;
          2fr/1fr deja todas las columnas del mismo ancho y la misma
          altura. Tablet: ganadas abajo a todo el ancho. Celular: 2
          columnas y ganadas al final. */}
      <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* Una sola tarjeta; gap-px sobre bg-border dibuja divisores finos. */}
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border/60 md:grid-cols-4">
          <Metric
            icon={<BarChart3 className="h-4 w-4 text-blue-500" />}
            label={t("totalDeals")}
            value={String(stats.totalCount)}
            tooltip={t("totalDealsTooltip")}
            t={t}
          />
          <Metric
            icon={<DollarSign className="h-4 w-4 text-primary" />}
            label={t("pipelineValue")}
            value={formatCurrency(stats.totalValue, defaultCurrency)}
            tooltip={t("pipelineValueTooltip")}
            t={t}
          />
          <Metric
            icon={<TrendingUp className="h-4 w-4 text-purple-400" />}
            label={t("weightedValue")}
            value={formatCurrency(stats.weightedValue, defaultCurrency)}
            tooltip={t("weightedValueTooltip") + " " + L.probabilities + " " + probText + "."}
            t={t}
          />
          <Metric
            icon={<Target className="h-4 w-4 text-sky-400 light:text-sky-500" />}
            label={t("avgTicket")}
            value={formatCurrency(stats.ticket.average, defaultCurrency)}
            sub={t("avgTicketSub", { count: stats.ticket.count })}
            tooltip={t("avgTicketTooltip")}
            t={t}
          />
        </div>

        {/* Ganadas del mes: tarjeta aparte con el mismo estilo que la
            franja (mismo contenedor y mismo indicador). En celular, un
            indicador arriba del otro. */}
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border/60 sm:grid-cols-2">
          <Metric
            icon={<Trophy className="h-4 w-4 text-amber-400 light:text-amber-500" />}
            label={t("wonThisMonth")}
            value={String(stats.wonThisMonth)}
            sub={
              <Delta direction={count.direction}>
                {count.direction === "flat"
                  ? t("wonSameAsPrev", { month: stats.prevMonthName })
                  : t("wonCountVsPrev", { diff: count.diff, month: stats.prevMonthName })}
              </Delta>
            }
            tooltip={t("wonThisMonthTooltip")}
            t={t}
          />
          <Metric
            icon={<DollarSign className="h-4 w-4 text-emerald-500 light:text-emerald-600" />}
            label={t("wonValueMonth")}
            value={formatCurrency(stats.wonThisMonthValue, defaultCurrency)}
            sub={
              value ? (
                <Delta direction={value.direction}>
                  {value.direction === "flat"
                    ? t("wonSameAsPrev", { month: stats.prevMonthName })
                    : t("wonVsPrevMonth", { pct: value.pct, month: stats.prevMonthName })}
                </Delta>
              ) : undefined
            }
            tooltip={t("wonValueMonthTooltip")}
            t={t}
          />
        </div>
      </div>
    </TooltipProvider>
  );
}

/** Comparacion con el mes anterior: verde si sube, rojo si baja, gris igual. */
function Delta({
  direction,
  children,
}: {
  direction: "up" | "down" | "flat";
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "font-medium",
        direction === "up" && "text-emerald-500 light:text-emerald-600",
        direction === "down" && "text-red-500 light:text-red-600",
        direction === "flat" && "text-muted-foreground",
      )}
    >
      {direction === "up" ? "▲ " : direction === "down" ? "▼ " : "= "}
      {children}
    </span>
  );
}

/** Boton (i) con la explicacion del calculo. */
function InfoTip({
  label,
  tooltip,
  t,
}: {
  label: string;
  tooltip: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  t: any;
}) {
  return (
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
  );
}

function Metric({
  icon,
  label,
  value,
  sub,
  tooltip,
  t,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  /** Texto pequeno bajo el valor (p. ej. el monto). */
  sub?: React.ReactNode;
  tooltip: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  t: any;
}) {
  return (
    <div className="group min-w-0 bg-card px-3 py-3 sm:px-4">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <span className="shrink-0">{icon}</span>
        {/* Sin truncar: si no cabe, la etiqueta pasa a una segunda linea. */}
        <span className="min-w-0 leading-tight">{label}</span>
        <InfoTip label={label} tooltip={tooltip} t={t} />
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
