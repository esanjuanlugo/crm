'use client';

import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { CustomField } from '@/types';
import { Checkbox } from '@/components/ui/checkbox';
import {
  customFieldIdOf,
  formatCustomValue,
  formatMexicanPhone,
  isCustomColumn,
  isSortableColumn,
  relativeTimeLabel,
  type ContactsDensity,
  type ContactsSort,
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
import { ContactRowActionButtons } from './contact-row-actions';

export type { ContactsSort };

/**
 * Valor con el que se ordena cada columna dentro de la pagina. Solo se
 * usa si la base de datos aun no tiene list_contacts (migracion 046).
 */
export function sortValueFor(
  row: ContactRow,
  key: string,
  fieldsById: Record<string, CustomField>
): string | number | null {
  if (isCustomColumn(key)) {
    const id = customFieldIdOf(key);
    const raw = row.customValues[id] ?? '';
    if (fieldsById[id]?.field_type === 'number') {
      const n = Number(raw.replace(/,/g, ''));
      return raw.trim() && Number.isFinite(n) ? n : null;
    }
    return raw.trim() || null;
  }
  switch (key) {
    case 'name':
      return row.name?.trim() || null;
    case 'phone':
      return row.phone || null;
    case 'email':
      return row.email || null;
    case 'company':
      return row.company || null;
    case 'tags':
      return row.tags.length || null;
    case 'deals':
      return row.deals ? row.deals.count : null;
    case 'dealsValue':
      return row.deals ? row.deals.total : null;
    case 'lastActivity':
      return row.lastActivityAt ? new Date(row.lastActivityAt).getTime() : null;
    case 'createdAt':
      return new Date(row.created_at).getTime();
    default:
      return null;
  }
}

// Fondos opacos: las celdas fijas (nombre, acciones) tapan lo que pasa
// por debajo al hacer scroll horizontal, asi que no pueden ser translucidas.
const CELL_BG =
  'bg-card group-hover:bg-[color-mix(in_oklab,var(--muted)_75%,var(--card))]';
const CELL_BG_SELECTED =
  'bg-[color-mix(in_oklab,var(--primary)_9%,var(--card))] group-hover:bg-[color-mix(in_oklab,var(--primary)_13%,var(--card))]';
const HEAD_BG = 'bg-[color-mix(in_oklab,var(--muted)_70%,var(--card))]';

interface ContactsTableProps {
  rows: ContactRow[];
  columns: string[];
  fieldsById: Record<string, CustomField>;
  currency: string;
  density: ContactsDensity;
  sort: ContactsSort;
  onSort: (key: string) => void;
  selected: Set<string>;
  onToggleSelect: (id: string) => void;
  allSelected: boolean;
  someSelected: boolean;
  onToggleAll: () => void;
  actions: ContactRowActions;
  /** Empresa bajo el nombre (solo si su columna esta oculta). */
  showCompanyUnderName: boolean;
  /** Cargando o sin resultados: ocupa todo el cuerpo de la tabla. */
  placeholder?: ReactNode;
}

export function ContactsTable({
  rows,
  columns,
  fieldsById,
  currency,
  density,
  sort,
  onSort,
  selected,
  onToggleSelect,
  allSelected,
  someSelected,
  onToggleAll,
  actions,
  showCompanyUnderName,
  placeholder,
}: ContactsTableProps) {
  const t = useTranslations('Contacts.page');
  const locale = intlLocale();
  const compact = density === 'compact';
  const pad = compact ? 'py-1.5' : 'py-3';

  const labelFor = (col: string) =>
    isCustomColumn(col)
      ? fieldsById[customFieldIdOf(col)]?.field_name ?? ''
      : t(`tableColumns.${col}`);

  // "Mayor monto" (selector) se marca en la columna Oportunidades.
  const isActiveSort = (key: string) =>
    sort.key === key || (key === 'deals' && sort.key === 'dealsValue');

  const sortHeader = (key: string, label: string) => {
    const active = isActiveSort(key);
    const Icon = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
    return (
      <button
        type="button"
        onClick={() => onSort(key)}
        title={t('sortBy', { column: label })}
        className={cn(
          'group/sort inline-flex items-center gap-1.5 whitespace-nowrap rounded font-medium transition-colors hover:text-foreground',
          active ? 'text-foreground' : 'text-muted-foreground'
        )}
      >
        {label}
        {/* Siempre visible: gris sin orden, morado en la columna activa. */}
        <Icon
          aria-hidden
          className={cn(
            'size-3.5 shrink-0 transition-colors',
            active ? 'text-primary' : 'text-muted-foreground/50 group-hover/sort:text-muted-foreground'
          )}
        />
      </button>
    );
  };

  const ariaSort = (key: string) =>
    isActiveSort(key) ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined;

  const cell = (row: ContactRow, col: string): ReactNode => {
    if (isCustomColumn(col)) {
      const id = customFieldIdOf(col);
      return (
        <CustomFieldValue
          display={formatCustomValue(fieldsById[id]?.field_type, row.customValues[id], locale)}
        />
      );
    }
    switch (col) {
      case 'phone':
        return (
          <span className="whitespace-nowrap tabular-nums text-foreground/90">
            {formatMexicanPhone(row.phone) || <EmptyValue />}
          </span>
        );
      case 'email':
        return row.email ? <span className="block truncate">{row.email}</span> : <EmptyValue />;
      case 'company':
        return row.company ? <span className="block truncate">{row.company}</span> : <EmptyValue />;
      case 'tags':
        return <TagChips tags={row.tags} nowrap />;
      case 'deals':
        return <DealsSummaryBadge summary={row.deals} currency={currency} />;
      case 'lastActivity': {
        const label = relativeTimeLabel(row.lastActivityAt, locale);
        return label ? (
          <span
            className="whitespace-nowrap"
            title={new Date(row.lastActivityAt as string).toLocaleString(locale)}
          >
            {label}
          </span>
        ) : (
          <EmptyValue />
        );
      }
      case 'createdAt':
        return (
          <span className="whitespace-nowrap">
            {new Date(row.created_at).toLocaleDateString(locale, {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </span>
        );
      default:
        return null;
    }
  };

  const colSpan = columns.length + 3;

  return (
    <div className="max-h-[calc(100dvh-17rem)] min-h-48 overflow-auto rounded-xl border border-border bg-card shadow-sm">
      <table className="w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="text-left text-xs">
            <th
              className={cn(
                'sticky left-0 top-0 z-30 w-11 min-w-11 border-b border-border pl-4 pr-1',
                HEAD_BG,
                pad
              )}
            >
              <Checkbox
                checked={allSelected}
                indeterminate={!allSelected && someSelected}
                onCheckedChange={onToggleAll}
                disabled={rows.length === 0}
                aria-label="Select all contacts on this page"
              />
            </th>
            <th
              aria-sort={ariaSort('name')}
              className={cn(
                'sticky left-11 top-0 z-30 min-w-56 border-b border-border px-3 shadow-[inset_-1px_0_0_var(--border)]',
                HEAD_BG,
                pad
              )}
            >
              {sortHeader('name', t('tableColumns.name'))}
            </th>
            {columns.map((col) => (
              <th
                key={col}
                aria-sort={isSortableColumn(col) ? ariaSort(col) : undefined}
                className={cn('sticky top-0 z-20 border-b border-border px-3', HEAD_BG, pad)}
              >
                {isSortableColumn(col) ? (
                  sortHeader(col, labelFor(col))
                ) : (
                  <span className="whitespace-nowrap font-medium text-muted-foreground">
                    {labelFor(col)}
                  </span>
                )}
              </th>
            ))}
            <th
              className={cn(
                'sticky right-0 top-0 z-30 w-28 min-w-28 border-b border-border px-2',
                HEAD_BG,
                pad
              )}
            >
              <span className="sr-only">{t('moreActions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {placeholder ? (
            <tr>
              <td colSpan={colSpan} className="py-12 text-center">
                {placeholder}
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const isSelected = selected.has(row.id);
              const bg = isSelected ? CELL_BG_SELECTED : CELL_BG;
              const td = cn('border-b border-border/60 px-3 align-middle transition-colors', pad, bg);
              return (
                <tr
                  key={row.id}
                  className="group cursor-pointer"
                  onClick={() => actions.onOpen(row)}
                >
                  <td
                    className={cn(td, 'sticky left-0 z-10 w-11 min-w-11 pl-4 pr-1')}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => onToggleSelect(row.id)}
                      aria-label={`Select ${row.name || row.phone}`}
                    />
                  </td>
                  <td
                    className={cn(
                      td,
                      'sticky left-11 z-10 min-w-56 max-w-72 shadow-[inset_-1px_0_0_var(--border)]'
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <ContactAvatar contact={row} size={compact ? 'sm' : 'md'} />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">
                          {row.name || (
                            <span className="italic text-muted-foreground">{t('unnamed')}</span>
                          )}
                        </p>
                        {/* El correo ya tiene su columna: aqui solo la
                            empresa, y solo si su columna esta oculta. */}
                        {!compact && showCompanyUnderName && row.company && (
                          <p className="truncate text-xs text-muted-foreground">
                            {row.company}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  {columns.map((col) => (
                    <td key={col} className={cn(td, 'max-w-60 text-muted-foreground')}>
                      {cell(row, col)}
                    </td>
                  ))}
                  <td className={cn(td, 'sticky right-0 z-10 w-28 min-w-28 px-2')}>
                    <ContactRowActionButtons
                      contact={row}
                      actions={actions}
                      className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"
                    />
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
