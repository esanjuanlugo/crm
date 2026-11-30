'use client';

import Link from 'next/link';
import { Clock, Mail, MessageSquare, Pencil, Phone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { CustomField } from '@/types';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  customFieldIdOf,
  formatCustomValue,
  formatMexicanPhone,
  isCustomColumn,
  relativeTimeLabel,
} from '@/lib/contacts/contact-list';
import { intlLocale } from '@/lib/locale';
import { cn } from '@/lib/utils';
import {
  ContactAvatar,
  CustomFieldValue,
  DealsSummaryBadge,
  EmptyValue,
  TagChips,
  type ContactRow,
  type ContactRowActions,
} from './contact-list-parts';

interface ContactsCardsProps {
  rows: ContactRow[];
  /** Columnas visibles: de aqui salen los campos personalizados. */
  columns: string[];
  fieldsById: Record<string, CustomField>;
  currency: string;
  selected: Set<string>;
  onToggleSelect: (id: string) => void;
  actions: ContactRowActions;
}

/** Vista de tarjetas: 1 columna en celular, 2 en tablet, 4 en escritorio. */
export function ContactsCards({
  rows,
  columns,
  fieldsById,
  currency,
  selected,
  onToggleSelect,
  actions,
}: ContactsCardsProps) {
  const t = useTranslations('Contacts.page');
  const locale = intlLocale();
  const customCols = columns.filter(isCustomColumn).filter((c) => fieldsById[customFieldIdOf(c)]);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {rows.map((row) => {
        const isSelected = selected.has(row.id);
        const activity = relativeTimeLabel(row.lastActivityAt, locale);
        return (
          <div
            key={row.id}
            role="button"
            tabIndex={0}
            onClick={() => actions.onOpen(row)}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                actions.onOpen(row);
              }
            }}
            className={cn(
              'group relative flex cursor-pointer flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              isSelected ? 'border-primary/60 ring-1 ring-primary/30' : 'border-border hover:border-primary/30'
            )}
          >
            {/* Encabezado: avatar, nombre, empresa y seleccion */}
            <div className="flex items-start gap-3">
              <ContactAvatar contact={row} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-foreground">
                  {row.name || <span className="italic text-muted-foreground">{t('unnamed')}</span>}
                </p>
                {row.company && (
                  <p className="truncate text-xs text-muted-foreground">{row.company}</p>
                )}
              </div>
              <span onClick={(e) => e.stopPropagation()} className="pt-0.5">
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => onToggleSelect(row.id)}
                  aria-label={`Select ${row.name || row.phone}`}
                />
              </span>
            </div>

            {/* Contacto */}
            <div className="space-y-1.5 text-sm">
              <p className="flex items-center gap-2 text-foreground/90">
                <Phone className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate tabular-nums">{formatMexicanPhone(row.phone) || <EmptyValue />}</span>
              </p>
              <p className="flex items-center gap-2 text-muted-foreground">
                <Mail className="size-3.5 shrink-0" />
                <span className="truncate">{row.email || <EmptyValue />}</span>
              </p>
            </div>

            {row.tags.length > 0 && <TagChips tags={row.tags} max={4} />}

            {/* Campos personalizados visibles: "etiqueta: valor" */}
            {customCols.length > 0 && (
              <dl className="space-y-1 border-t border-border/60 pt-3 text-xs">
                {customCols.map((col) => {
                  const field = fieldsById[customFieldIdOf(col)];
                  return (
                    <div key={col} className="flex min-w-0 items-center gap-1.5">
                      <dt className="shrink-0 text-muted-foreground">{field.field_name}:</dt>
                      <dd className="min-w-0 truncate text-foreground">
                        <CustomFieldValue
                          display={formatCustomValue(field.field_type, row.customValues[field.id], locale)}
                        />
                      </dd>
                    </div>
                  );
                })}
              </dl>
            )}

            {/* Oportunidades y actividad */}
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
              <DealsSummaryBadge summary={row.deals} currency={currency} />
              <span className="inline-flex items-center gap-1" title={t('tableColumns.lastActivity')}>
                <Clock className="size-3.5" />
                {activity ?? <EmptyValue />}
              </span>
            </div>

            {/* Botones rapidos */}
            <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
              {row.conversationId ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                  render={<Link href={`/inbox?c=${row.conversationId}`} />}
                  nativeButton={false}
                >
                  <MessageSquare className="size-3.5" />
                  {t('chatBtn')}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled
                  title={t('noConversation')}
                  className="flex-1 border-border text-muted-foreground"
                >
                  <MessageSquare className="size-3.5" />
                  {t('chatBtn')}
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                disabled={!actions.canEdit}
                onClick={() => actions.onEdit(row)}
                className="flex-1 border-border text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Pencil className="size-3.5" />
                {t('editAction')}
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
