'use client';

import { Columns3 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { CustomField } from '@/types';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { FIXED_COLUMNS, customColumnId } from '@/lib/contacts/contact-list';

/** Menu "Columnas": checkboxes para mostrar u ocultar columnas. */
export function ContactsColumnsMenu({
  visible,
  customFields,
  onToggle,
  onReset,
}: {
  visible: string[];
  customFields: CustomField[];
  onToggle: (columnId: string) => void;
  onReset: () => void;
}) {
  const t = useTranslations('Contacts.page');
  const set = new Set(visible);

  const row = (id: string, label: string) => (
    <label
      key={id}
      className="flex cursor-pointer items-center gap-2.5 px-3 py-1.5 hover:bg-muted/50"
    >
      <Checkbox checked={set.has(id)} onCheckedChange={() => onToggle(id)} />
      <span className="truncate text-sm text-popover-foreground">{label}</span>
    </label>
  );

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            className="shrink-0 border-border text-muted-foreground hover:bg-muted"
          />
        }
      >
        <Columns3 className="size-4" />
        {t('columnsBtn')}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <span className="text-sm font-medium text-popover-foreground">
            {t('columnsBtn')}
          </span>
          <button
            type="button"
            onClick={onReset}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            {t('columnsReset')}
          </button>
        </div>
        <div className="max-h-80 overflow-y-auto py-1">
          <p className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
            {t('columnsGroupStandard')}
          </p>
          {FIXED_COLUMNS.map((c) => row(c, t(`tableColumns.${c}`)))}
          <p className="mt-1 border-t border-border px-3 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
            {t('columnsGroupCustom')}
          </p>
          {customFields.length === 0 ? (
            <p className="px-3 py-2 text-xs text-muted-foreground">{t('columnsNoCustom')}</p>
          ) : (
            customFields.map((f) => row(customColumnId(f.id), f.field_name))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
