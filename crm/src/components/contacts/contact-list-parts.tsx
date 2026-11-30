'use client';

import { Check, Minus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Contact, Tag } from '@/types';
import {
  avatarColor,
  contactInitials,
  type CustomValueDisplay,
  type OpenDealsSummary,
} from '@/lib/contacts/contact-list';
import { formatCurrency } from '@/lib/currency';
import { cn } from '@/lib/utils';

/** Fila de la lista de contactos con todo lo que se muestra. */
export interface ContactRow extends Contact {
  tags: Tag[];
  /** Valor por id de campo personalizado. */
  customValues: Record<string, string>;
  deals: OpenDealsSummary | null;
  /** Ultimo mensaje de cualquiera de sus conversaciones. */
  lastActivityAt: string | null;
  /** Conversacion mas reciente (para "Abrir chat"). */
  conversationId: string | null;
}

/** Acciones de cada contacto, compartidas por la tabla y las tarjetas. */
export interface ContactRowActions {
  canEdit: boolean;
  onOpen: (contact: ContactRow) => void;
  onEdit: (contact: ContactRow) => void;
  onDelete: (contact: ContactRow) => void;
}

/** Guion de campo vacio, en gris muy tenue. */
export function EmptyValue() {
  return <span className="text-muted-foreground/35">-</span>;
}

/** Avatar circular con iniciales y color estable por contacto. */
export function ContactAvatar({
  contact,
  size = 'md',
}: {
  contact: Pick<Contact, 'id' | 'name' | 'avatar_url'>;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dim =
    size === 'sm' ? 'size-7 text-[10px]' : size === 'lg' ? 'size-11 text-sm' : 'size-9 text-xs';
  if (contact.avatar_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={contact.avatar_url}
        alt=""
        className={cn('shrink-0 rounded-full object-cover', dim)}
      />
    );
  }
  const color = avatarColor(contact.id);
  return (
    <span
      aria-hidden
      className={cn('flex shrink-0 items-center justify-center rounded-full font-semibold', dim)}
      style={{
        backgroundColor: `color-mix(in srgb, ${color} 18%, transparent)`,
        color,
        boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 30%, transparent)`,
      }}
    >
      {contactInitials(contact.name)}
    </span>
  );
}

/** Etiquetas del contacto (las primeras `max` y "+N"). */
export function TagChips({
  tags,
  max = 3,
  nowrap = false,
}: {
  tags: Tag[];
  max?: number;
  /** En la tabla: una sola linea para que la fila no crezca. */
  nowrap?: boolean;
}) {
  if (tags.length === 0) return <EmptyValue />;
  return (
    <div className={cn('flex gap-1', nowrap ? 'flex-nowrap whitespace-nowrap' : 'flex-wrap')}>
      {tags.slice(0, max).map((tag) => (
        <span
          key={tag.id}
          className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium"
          style={{ backgroundColor: tag.color + '20', color: tag.color }}
        >
          {tag.name}
        </span>
      ))}
      {tags.length > max && (
        <span className="text-[10px] text-muted-foreground">+{tags.length - max}</span>
      )}
    </div>
  );
}

/** Oportunidades abiertas: "2 · MXN 11,000" con el color de la etapa. */
export function DealsSummaryBadge({
  summary,
  currency,
}: {
  summary: OpenDealsSummary | null;
  currency: string;
}) {
  const t = useTranslations('Contacts.page');
  if (!summary) return <EmptyValue />;
  return (
    <span
      title={t('dealsOpenTitle', { count: summary.count })}
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium tabular-nums"
      style={{
        backgroundColor: `color-mix(in srgb, ${summary.color} 15%, transparent)`,
        color: summary.color,
      }}
    >
      <span className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: summary.color }} />
      {summary.count} · {formatCurrency(summary.total, currency)}
    </span>
  );
}

/** Valor de un campo personalizado con el formato de su tipo. */
export function CustomFieldValue({ display }: { display: CustomValueDisplay }) {
  const t = useTranslations('Contacts.page');
  switch (display.kind) {
    case 'empty':
      return <EmptyValue />;
    case 'boolean':
      return display.value ? (
        <span className="inline-flex items-center gap-1 text-emerald-500 light:text-emerald-600">
          <Check className="size-3.5" />
          <span className="sr-only">{t('yes')}</span>
        </span>
      ) : (
        <span className="inline-flex items-center text-muted-foreground/60">
          <Minus className="size-3.5" />
          <span className="sr-only">{t('no')}</span>
        </span>
      );
    case 'select':
      return (
        <span className="inline-flex max-w-full items-center truncate rounded-md border border-border bg-muted/60 px-1.5 py-0.5 text-[11px] font-medium text-foreground">
          {display.text}
        </span>
      );
    case 'url':
      return (
        <a
          href={display.href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="block max-w-full truncate text-primary hover:underline"
        >
          {display.text}
        </a>
      );
    case 'number':
      return <span className="tabular-nums">{display.text}</span>;
    default:
      return <span className="block max-w-full truncate">{display.text}</span>;
  }
}
