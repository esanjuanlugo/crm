'use client';

import Link from 'next/link';
import { Eye, MessageSquare, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { ContactRow, ContactRowActions } from './contact-list-parts';

const iconBtn =
  'text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40';

/**
 * Acciones rapidas de un contacto: abrir chat, editar y "mas" (ver
 * detalles, eliminar). Detienen el clic para no abrir el modal de la fila.
 */
export function ContactRowActionButtons({
  contact,
  actions,
  className,
}: {
  contact: ContactRow;
  actions: ContactRowActions;
  className?: string;
}) {
  const t = useTranslations('Contacts.page');
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <div className={cn('flex items-center justify-end gap-0.5', className)} onClick={stop}>
      {contact.conversationId ? (
        <Button
          variant="ghost"
          size="icon-sm"
          className={iconBtn}
          aria-label={t('openChat')}
          title={t('openChat')}
          render={<Link href={`/inbox?c=${contact.conversationId}`} />}
          nativeButton={false}
        >
          <MessageSquare className="size-4" />
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="icon-sm"
          className={iconBtn}
          aria-label={t('noConversation')}
          title={t('noConversation')}
          disabled
        >
          <MessageSquare className="size-4" />
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        className={iconBtn}
        aria-label={t('editAction')}
        title={t('editAction')}
        disabled={!actions.canEdit}
        onClick={() => actions.onEdit(contact)}
      >
        <Pencil className="size-4" />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className={iconBtn}
              aria-label={t('moreActions')}
              title={t('moreActions')}
            />
          }
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="bg-popover border-border">
          <DropdownMenuItem
            onClick={() => actions.onOpen(contact)}
            className="text-popover-foreground focus:bg-muted focus:text-foreground"
          >
            <Eye className="size-4" />
            {t('viewDetails')}
          </DropdownMenuItem>
          <DropdownMenuSeparator className="bg-border" />
          <DropdownMenuItem
            variant="destructive"
            disabled={!actions.canEdit}
            onClick={() => actions.onDelete(contact)}
          >
            <Trash2 className="size-4" />
            {t('deleteAction')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
