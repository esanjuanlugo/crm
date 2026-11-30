import { describe, expect, it } from 'vitest';
import type { Deal, PipelineStage, StageKind } from '@/types';
import { dealHref, dealStatus, sortContactDeals } from './contact-deals';

function stage(position: number, kind: StageKind = 'open'): PipelineStage {
  return {
    id: `s${position}`,
    pipeline_id: 'p1',
    name: `Etapa ${position}`,
    position,
    color: '#000',
    kind,
    created_at: '2026-01-01',
  };
}

function deal(id: string, extra: Partial<Deal> = {}): Deal {
  return {
    id,
    user_id: 'u',
    pipeline_id: 'p1',
    stage_id: 's',
    contact_id: 'c',
    title: id,
    value: 0,
    created_at: '2026-01-01',
    ...extra,
  };
}

describe('dealStatus', () => {
  it('usa el estatus guardado', () => {
    expect(dealStatus(deal('a', { status: 'won', stage: stage(1) }))).toBe('won');
  });
  it('sin estatus, usa el tipo de etapa', () => {
    expect(dealStatus(deal('a', { stage: stage(9, 'lost') }))).toBe('lost');
    expect(dealStatus(deal('a', { stage: stage(1) }))).toBe('open');
    expect(dealStatus(deal('a'))).toBe('open');
  });
});

describe('sortContactDeals', () => {
  it('abiertas por etapa, luego ganadas y al final perdidas', () => {
    const list = [
      deal('lost', { status: 'lost', stage: stage(9, 'lost') }),
      deal('won1', { status: 'won', stage: stage(8, 'won') }),
      deal('open3', { status: 'open', stage: stage(3) }),
      deal('open1', { status: 'open', stage: stage(1) }),
      deal('won2', { status: 'won', stage: stage(8, 'won') }),
    ];
    expect(sortContactDeals(list).map((d) => d.id)).toEqual([
      'open1',
      'open3',
      'won1',
      'won2',
      'lost',
    ]);
  });

  it('no muta la lista original', () => {
    const list = [deal('b', { status: 'lost' }), deal('a')];
    sortContactDeals(list);
    expect(list.map((d) => d.id)).toEqual(['b', 'a']);
  });
});

describe('dealHref', () => {
  it('lleva al embudo con la oportunidad abierta', () => {
    expect(dealHref({ id: 'd1', pipeline_id: 'p 1' })).toBe('/pipelines?pipeline=p+1&deal=d1');
  });
});
