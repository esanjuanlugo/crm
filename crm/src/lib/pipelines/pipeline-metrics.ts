import type { Deal, PipelineStage } from '@/types';
import { dealClosedAt } from '@/lib/dashboard/queries';

// ============================================================
// Indicadores del embudo que no son de las oportunidades abiertas:
// ticket promedio de las ganadas y comparacion de "Ganadas (mes)" con
// el mes anterior. Logica pura, sin React.
// ============================================================

type DealLike = Pick<Deal, 'value' | 'status' | 'stage_id' | 'created_at'> & {
  closed_at?: string | null;
  updated_at?: string | null;
};

/** Ganada: en una etapa de tipo 'won' (o con estatus won, por si falta 045). */
export function isWonDeal(
  deal: DealLike,
  stageById: Map<string, Pick<PipelineStage, 'kind'>>
): boolean {
  return stageById.get(deal.stage_id)?.kind === 'won' || deal.status === 'won';
}

/** Ticket promedio: valor promedio de las oportunidades ganadas. */
export function averageWonTicket(
  deals: DealLike[],
  stageById: Map<string, Pick<PipelineStage, 'kind'>>
): { count: number; average: number } {
  const won = deals.filter((d) => isWonDeal(d, stageById));
  const total = won.reduce((sum, d) => sum + Number(d.value || 0), 0);
  return { count: won.length, average: won.length > 0 ? total / won.length : 0 };
}

/** Ganadas entre dos fechas [from, to), por fecha de cierre real. */
export function wonBetween(
  deals: DealLike[],
  from: Date,
  to: Date
): { count: number; value: number } {
  const won = deals.filter((d) => {
    if (d.status !== 'won') return false;
    const closed = new Date(dealClosedAt(d));
    return closed >= from && closed < to;
  });
  return {
    count: won.length,
    value: won.reduce((sum, d) => sum + Number(d.value || 0), 0),
  };
}

/** Monto ganado entre dos fechas [from, to), por fecha de cierre real. */
export function wonValueBetween(deals: DealLike[], from: Date, to: Date): number {
  return wonBetween(deals, from, to).value;
}

/** Diferencia absoluta contra el mes anterior ("▲ 4", "▼ 2", "igual"). */
export function countDelta(
  current: number,
  previous: number
): { diff: number; direction: 'up' | 'down' | 'flat' } {
  const diff = current - previous;
  return { diff: Math.abs(diff), direction: diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat' };
}

/**
 * Variacion porcentual contra el mes anterior. Null si el mes anterior
 * no tuvo ganadas (no hay base para comparar).
 */
export function monthOverMonth(
  current: number,
  previous: number
): { pct: number; direction: 'up' | 'down' | 'flat' } | null {
  if (!(previous > 0)) return null;
  const pct = Math.round(((current - previous) / previous) * 100);
  return { pct: Math.abs(pct), direction: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat' };
}

/** Inicio del mes actual y del anterior (hora local). */
export function monthBounds(now: Date = new Date()): { monthStart: Date; prevMonthStart: Date } {
  return {
    monthStart: new Date(now.getFullYear(), now.getMonth(), 1),
    prevMonthStart: new Date(now.getFullYear(), now.getMonth() - 1, 1),
  };
}
