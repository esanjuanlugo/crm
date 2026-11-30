'use client';

import { ArrowUpDown, ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  SORT_PRESETS,
  presetForSort,
  type ContactsSort,
  type SortPresetId,
} from '@/lib/contacts/contact-list';

/**
 * "Ordenar por" con el menu desplegable del sistema (mismo estilo que los
 * filtros de la bandeja): fondo del popover, hover visible y check en la
 * opcion activa. Sincronizado con los encabezados de la tabla.
 */
export function ContactsSortMenu({
  sort,
  columnLabel,
  onSelect,
}: {
  sort: ContactsSort;
  /** Nombre de la columna activa cuando el orden no es una opcion. */
  columnLabel: string;
  onSelect: (id: SortPresetId) => void;
}) {
  const t = useTranslations('Contacts.page');
  const current = presetForSort(sort);
  // Orden elegido desde un encabezado que no es una opcion del menu.
  const customLabel = t(sort.dir === 'asc' ? 'sortCustomAsc' : 'sortCustomDesc', {
    column: columnLabel,
  });
  const currentLabel = current ? t(`sortPresets.${current}`) : customLabel;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            className="shrink-0 border-border text-muted-foreground hover:bg-muted"
          />
        }
      >
        <ArrowUpDown className="size-4" />
        <span className="hidden lg:inline">{t('sortByLabel')}:</span>
        <span className="max-w-44 truncate font-medium text-foreground">{currentLabel}</span>
        <ChevronDown className="size-3.5 opacity-70" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64 border-border bg-popover">
        <p className="px-1.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
          {t('sortByLabel')}
        </p>
        <DropdownMenuRadioGroup
          value={current ?? ''}
          onValueChange={(value) => onSelect(value as SortPresetId)}
        >
          {SORT_PRESETS.map((p) => (
            <DropdownMenuRadioItem
              key={p.id}
              value={p.id}
              className="py-1.5 text-popover-foreground data-highlighted:bg-muted data-highlighted:text-foreground data-checked:font-medium data-checked:text-primary [&_[data-slot=dropdown-menu-radio-item-indicator]]:text-primary"
            >
              {t(`sortPresets.${p.id}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {!current && (
          <p className="mt-1 border-t border-border px-1.5 pb-1 pt-2 text-xs text-muted-foreground">
            {customLabel}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
