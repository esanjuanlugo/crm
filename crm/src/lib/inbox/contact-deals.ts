import type { Deal, DealStatus } from '@/types';

/** Oportunidades visibles antes de "Ver todas" en el panel del contacto. */
export const CONTACT_DEALS_PREVIEW = 5;

/** Estatus de la oportunidad: el guardado o, si falta, el tipo de etapa. */
export function dealStatus(deal: Deal): DealStatus {
  if (deal.status) return deal.status;
  const kind = deal.stage?.kind;
  return kind === 'won' || kind === 'lost' ? kind : 'open';
}

const STATUS_ORDER: Record<DealStatus, number> = { open: 0, won: 1, lost: 2 };

/**
 * Orden del panel del contacto: primero las abiertas (por posicion de la
 * etapa), luego las ganadas y al final las perdidas. Dentro de cada grupo
 * se respeta el orden original (mas recientes primero). No muta la lista.
 */
export function sortContactDeals(deals: Deal[]): Deal[] {
  return deals
    .map((deal, index) => ({ deal, index }))
    .sort((a, b) => {
      const sa = STATUS_ORDER[dealStatus(a.deal)];
      const sb = STATUS_ORDER[dealStatus(b.deal)];
      if (sa !== sb) return sa - sb;
      if (sa === 0) {
        const pa = a.deal.stage?.position ?? Number.MAX_SAFE_INTEGER;
        const pb = b.deal.stage?.position ?? Number.MAX_SAFE_INTEGER;
        if (pa !== pb) return pa - pb;
      }
      return a.index - b.index;
    })
    .map(({ deal }) => deal);
}

/** Enlace al tablero de embudos con la oportunidad abierta. */
export function dealHref(deal: Pick<Deal, 'id' | 'pipeline_id'>): string {
  const params = new URLSearchParams({ pipeline: deal.pipeline_id, deal: deal.id });
  return `/pipelines?${params.toString()}`;
}
