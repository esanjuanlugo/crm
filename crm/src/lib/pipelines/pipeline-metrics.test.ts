import { describe, expect, it } from 'vitest';
import {
  averageWonTicket,
  countDelta,
  monthBounds,
  wonBetween,
  monthOverMonth,
  wonValueBetween,
} from './pipeline-metrics';

const stages = new Map([
  ['open', { kind: 'open' as const }],
  ['won', { kind: 'won' as const }],
  ['lost', { kind: 'lost' as const }],
]);
const deal = (stage_id: string, value: number, extra: object = {}) => ({
  stage_id,
  value,
  status: (stage_id === 'won' ? 'won' : stage_id === 'lost' ? 'lost' : 'open') as
    | 'open'
    | 'won'
    | 'lost',
  created_at: '2026-01-01T00:00:00Z',
  ...extra,
});

describe('averageWonTicket', () => {
  it('promedia solo las ganadas', () => {
    expect(
      averageWonTicket([deal('won', 1000), deal('won', 3000), deal('open', 9000), deal('lost', 5000)], stages)
    ).toEqual({ count: 2, average: 2000 });
  });

  it('sin ganadas el promedio es 0', () => {
    expect(averageWonTicket([deal('open', 10)], stages)).toEqual({ count: 0, average: 0 });
  });
});

describe('wonValueBetween', () => {
  it('suma por fecha de cierre dentro del rango', () => {
    const deals = [
      deal('won', 100, { closed_at: '2026-10-05T12:00:00' }),
      deal('won', 50, { closed_at: '2026-10-31T23:00:00' }),
      deal('won', 999, { closed_at: '2026-11-02T12:00:00' }),
      deal('open', 777, { closed_at: null }),
    ];
    const { monthStart, prevMonthStart } = monthBounds(new Date(2026, 10, 15));
    expect(wonValueBetween(deals, prevMonthStart, monthStart)).toBe(150);
  });
});

describe('wonBetween / countDelta', () => {
  it('cuenta y suma las ganadas del rango', () => {
    const deals = [
      deal('won', 100, { closed_at: '2026-11-03T12:00:00' }),
      deal('won', 200, { closed_at: '2026-11-20T12:00:00' }),
      deal('won', 999, { closed_at: '2026-10-20T12:00:00' }),
    ];
    const { monthStart } = monthBounds(new Date(2026, 10, 25));
    expect(wonBetween(deals, monthStart, new Date(2026, 11, 1))).toEqual({ count: 2, value: 300 });
  });

  it('diferencia absoluta contra el mes anterior', () => {
    expect(countDelta(13, 9)).toEqual({ diff: 4, direction: 'up' });
    expect(countDelta(3, 5)).toEqual({ diff: 2, direction: 'down' });
    expect(countDelta(4, 4)).toEqual({ diff: 0, direction: 'flat' });
  });
});

describe('monthOverMonth', () => {
  it('sube, baja o se mantiene', () => {
    expect(monthOverMonth(112, 100)).toEqual({ pct: 12, direction: 'up' });
    expect(monthOverMonth(75, 100)).toEqual({ pct: 25, direction: 'down' });
    expect(monthOverMonth(100, 100)).toEqual({ pct: 0, direction: 'flat' });
  });

  it('sin base del mes anterior no compara', () => {
    expect(monthOverMonth(500, 0)).toBeNull();
  });
});

describe('monthBounds', () => {
  it('inicio del mes actual y del anterior (cruza de anio)', () => {
    const { monthStart, prevMonthStart } = monthBounds(new Date(2026, 0, 10));
    expect(monthStart).toEqual(new Date(2026, 0, 1));
    expect(prevMonthStart).toEqual(new Date(2025, 11, 1));
  });
});
