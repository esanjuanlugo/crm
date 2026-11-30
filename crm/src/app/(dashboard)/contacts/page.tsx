'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import type { Contact, Tag, ContactTag, CustomField } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Search,
  Plus,
  Upload,
  Trash2,
  Loader2,
  Users,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Filter,
  X,
  LayoutGrid,
  Table2,
  Rows3,
  Rows4,
  ArrowUpDown,
} from 'lucide-react';
import { ContactForm } from '@/components/contacts/contact-form';
import { ContactDetailView } from '@/components/contacts/contact-detail-view';
import { ImportModal } from '@/components/contacts/import-modal';
import { CustomFieldsManager } from '@/components/contacts/custom-fields-manager';
import { ContactsColumnsMenu } from '@/components/contacts/contacts-columns-menu';
import { ContactsTable, sortValueFor } from '@/components/contacts/contacts-table';
import { ContactsCards } from '@/components/contacts/contacts-cards';
import type {
  ContactRow,
  ContactRowActions,
} from '@/components/contacts/contact-list-parts';
import { useCan } from '@/hooks/use-can';
import { useAuth } from '@/hooks/use-auth';
import { useMediaQuery } from '@/hooks/use-media-query';
import { GatedButton } from '@/components/ui/gated-button';
import { useTranslations } from 'next-intl';
import {
  CONTACTS_COLUMNS_STORAGE_KEY,
  CONTACTS_DENSITY_STORAGE_KEY,
  CONTACTS_PAGE_SIZE_STORAGE_KEY,
  CONTACTS_SORT_STORAGE_KEY,
  CONTACTS_VIEW_STORAGE_KEY,
  DEFAULT_SORT,
  PAGE_SIZES,
  SERVER_SORT_COLUMNS,
  SORT_PRESETS,
  customColumnId,
  isCustomColumn,
  nextHeaderSort,
  pageRange,
  parseStoredSort,
  presetForSort,
  rpcSortParams,
  parseDensity,
  parsePageSize,
  parseStoredColumns,
  parseView,
  resolveVisibleColumns,
  sortRows,
  summarizeOpenDeals,
  type ContactsDensity,
  type ContactsSort,
  type ContactsView,
  type SortPresetId,
} from '@/lib/contacts/contact-list';
import { intlLocale } from '@/lib/locale';
import { cn } from '@/lib/utils';

// Preferencias de la vista (por navegador). localStorage puede fallar en
// navegacion privada: en ese caso se usan los valores por defecto. La
// pagina solo se pinta en el cliente (el shell espera la sesion), asi que
// leerlo en el estado inicial no causa desajuste de hidratacion.
function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // La preferencia se guarda solo si se puede.
  }
}

/** La base aun no tiene list_contacts (migracion 046 sin aplicar). */
function isMissingFunction(error: { code?: string } | null): boolean {
  return error?.code === 'PGRST202' || error?.code === '42883';
}

type DealRow = {
  contact_id: string | null;
  value: number;
  status: 'open' | 'won' | 'lost' | null;
  stage: { color: string | null; kind: 'open' | 'won' | 'lost' | null; position: number | null } | null;
};

export default function ContactsPage() {
  const t = useTranslations('Contacts.page');
  const supabase = createClient();
  const canEdit = useCan('send-messages');
  const canEditSettings = useCan('edit-settings');
  const { defaultCurrency } = useAuth();
  const locale = intlLocale();

  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  // Tag filter — contacts shown must have ANY of these tags (OR).
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);

  // Vista: columnas, tabla/tarjetas, densidad, orden y tamano de pagina.
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [storedColumns, setStoredColumns] = useState<string[] | null>(() =>
    parseStoredColumns(readStorage(CONTACTS_COLUMNS_STORAGE_KEY))
  );
  const [view, setView] = useState<ContactsView>(() =>
    parseView(readStorage(CONTACTS_VIEW_STORAGE_KEY))
  );
  const [density, setDensity] = useState<ContactsDensity>(() =>
    parseDensity(readStorage(CONTACTS_DENSITY_STORAGE_KEY))
  );
  const [pageSize, setPageSize] = useState<number>(() =>
    parsePageSize(readStorage(CONTACTS_PAGE_SIZE_STORAGE_KEY))
  );
  // Ultimo orden elegido (por defecto, Mas recientes).
  const [sort, setSort] = useState<ContactsSort>(() =>
    parseStoredSort(readStorage(CONTACTS_SORT_STORAGE_KEY))
  );
  // La pagina actual vino ordenada por list_contacts (todos los contactos).
  const [serverSorted, setServerSorted] = useState(false);
  const listRpcAvailable = useRef(true);
  // En celular la tabla cambia sola a tarjetas.
  const isWide = useMediaQuery('(min-width: 768px)');
  const effectiveView: ContactsView = isWide ? view : 'cards';

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editContact, setEditContact] = useState<Contact | null>(null);
  const [editContactTags, setEditContactTags] = useState<ContactTag[]>([]);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailContactId, setDetailContactId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [customFieldsOpen, setCustomFieldsOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Bulk selection (page-scoped — only the loaded rows are selectable)
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  // All tags for display
  const [tagsMap, setTagsMap] = useState<Record<string, Tag>>({});

  // Guards against out-of-order fetch responses: each fetchContacts run
  // claims a sequence number and only the latest is allowed to commit its
  // results. Without this, rapidly toggling tag filters could let a slower
  // earlier request resolve last and render stale rows.
  const fetchSeq = useRef(0);

  const fetchTags = useCallback(async () => {
    const { data } = await supabase.from('tags').select('*');
    if (data) {
      const map: Record<string, Tag> = {};
      data.forEach((t) => (map[t.id] = t));
      setTagsMap(map);
      // Drop any filter selections whose tag no longer exists (e.g. a tag
      // deleted elsewhere) so it can't linger invisibly in the query.
      setSelectedTagIds((prev) => {
        const pruned = prev.filter((id) => map[id]);
        return pruned.length === prev.length ? prev : pruned;
      });
    }
  }, [supabase]);

  // Mismo orden que el gestor de "Campos personalizados".
  const fetchCustomFields = useCallback(async () => {
    const { data } = await supabase
      .from('custom_fields')
      .select('*')
      .order('field_name');
    const fields = (data as CustomField[] | null) ?? [];
    setCustomFields(fields);
    // Si se ordenaba por un campo que ya no existe, vuelve al orden por defecto.
    setSort((prev) =>
      isCustomColumn(prev.key) && !fields.some((f) => customColumnId(f.id) === prev.key)
        ? DEFAULT_SORT
        : prev
    );
  }, [supabase]);

  // Respaldo sin migracion 046: el servidor solo ordena columnas propias
  // de contacts (sin filtro de etiquetas); el resto, dentro de la pagina.
  const legacySortColumn =
    selectedTagIds.length === 0 ? SERVER_SORT_COLUMNS[sort.key] : undefined;
  const sortKey = `${sort.key}:${sort.dir}`;

  const fetchContacts = useCallback(async () => {
    const seq = ++fetchSeq.current;
    setLoading(true);
    // The visible rows are about to change — drop any selection that
    // referred to the old page/search results so the bulk bar can't
    // act on rows the user can no longer see.
    setSelected(new Set());

    const from = page * pageSize;
    const to = from + pageSize - 1;
    const term = search.trim();

    let contactRows: Contact[] = [];
    let count = 0;
    let sortedOnServer = false;

    // Filtro, orden y paginacion sobre todos los contactos en una sola
    // consulta (migracion 046_list_contacts).
    if (listRpcAvailable.current) {
      const { data, error } = await supabase.rpc('list_contacts', {
        p_tag_ids: selectedTagIds.length > 0 ? selectedTagIds : null,
        p_search: term || null,
        ...rpcSortParams(sort),
        p_limit: pageSize,
        p_offset: from,
      });
      if (seq !== fetchSeq.current) return; // superseded by a newer fetch
      if (error && isMissingFunction(error)) {
        listRpcAvailable.current = false;
        console.warn(
          'list_contacts no existe: aplica la migracion 046 para ordenar todos los contactos.'
        );
      } else if (error) {
        toast.error(t('toastFailedLoad'));
        setLoading(false);
        return;
      } else {
        const rows = (data ?? []) as { contact: Contact; total_count: number }[];
        contactRows = rows.map((r) => r.contact);
        count = rows.length > 0 ? Number(rows[0].total_count) : 0;
        sortedOnServer = true;
      }
    }

    if (sortedOnServer) {
      // Ya resuelto por list_contacts.
    } else if (selectedTagIds.length > 0) {
      // Tag filter active — resolve it server-side (join + distinct +
      // windowed total count + pagination) so a tag covering many
      // contacts can't silently truncate the result or overflow an IN
      // clause. See migration 025_filter_contacts_by_tags.
      const { data, error } = await supabase.rpc('filter_contacts_by_tags', {
        p_tag_ids: selectedTagIds,
        p_search: term || null,
        p_limit: pageSize,
        p_offset: from,
      });
      if (seq !== fetchSeq.current) return; // superseded by a newer fetch
      if (error) {
        toast.error(t('toastFailedLoad'));
        setLoading(false);
        return;
      }
      const rows = (data ?? []) as { contact: Contact; total_count: number }[];
      contactRows = rows.map((r) => r.contact);
      count = rows.length > 0 ? Number(rows[0].total_count) : 0;
    } else {
      const orderColumn = legacySortColumn ?? 'created_at';
      const ascending = legacySortColumn ? sort.dir === 'asc' : false;
      let query = supabase
        .from('contacts')
        .select('*', { count: 'exact' })
        .order(orderColumn, { ascending, nullsFirst: false });
      if (orderColumn !== 'created_at') {
        query = query.order('created_at', { ascending: false });
      }
      query = query.range(from, to);

      if (term) {
        const like = `%${term}%`;
        query = query.or(`name.ilike.${like},phone.ilike.${like},email.ilike.${like}`);
      }

      const { data, count: exactCount, error } = await query;
      if (seq !== fetchSeq.current) return; // superseded by a newer fetch
      if (error) {
        toast.error(t('toastFailedLoad'));
        setLoading(false);
        return;
      }
      contactRows = data ?? [];
      count = exactCount ?? 0;
    }

    setTotalCount(count);
    setServerSorted(sortedOnServer);

    if (contactRows.length === 0) {
      setContacts([]);
      setLoading(false);
      return;
    }

    // Datos de la pagina: etiquetas, campos personalizados, oportunidades
    // y conversaciones (ultima actividad y "Abrir chat").
    const contactIds = contactRows.map((c) => c.id);
    const [tagsRes, valuesRes, dealsRes, convRes] = await Promise.all([
      supabase.from('contact_tags').select('contact_id, tag_id').in('contact_id', contactIds),
      supabase
        .from('contact_custom_values')
        .select('contact_id, custom_field_id, value')
        .in('contact_id', contactIds),
      supabase
        .from('deals')
        .select('contact_id, value, status, stage:pipeline_stages(color, kind, position)')
        .in('contact_id', contactIds),
      supabase
        .from('conversations')
        .select('id, contact_id, last_message_at')
        .in('contact_id', contactIds)
        .order('last_message_at', { ascending: false, nullsFirst: false }),
    ]);
    if (seq !== fetchSeq.current) return; // superseded by a newer fetch

    const tagsByContact: Record<string, string[]> = {};
    tagsRes.data?.forEach((ct) => {
      (tagsByContact[ct.contact_id] ??= []).push(ct.tag_id);
    });

    const valuesByContact: Record<string, Record<string, string>> = {};
    valuesRes.data?.forEach((v) => {
      (valuesByContact[v.contact_id] ??= {})[v.custom_field_id] = v.value ?? '';
    });

    const dealsByContact: Record<string, DealRow[]> = {};
    ((dealsRes.data ?? []) as unknown as DealRow[]).forEach((d) => {
      if (d.contact_id) (dealsByContact[d.contact_id] ??= []).push(d);
    });

    // Ya vienen ordenadas: la primera de cada contacto es la mas reciente.
    const convByContact: Record<string, { id: string; last_message_at: string | null }> = {};
    convRes.data?.forEach((c) => {
      if (!convByContact[c.contact_id]) convByContact[c.contact_id] = c;
    });

    const enriched: ContactRow[] = contactRows.map((c) => ({
      ...c,
      tags: (tagsByContact[c.id] ?? []).map((tid) => tagsMap[tid]).filter(Boolean),
      customValues: valuesByContact[c.id] ?? {},
      deals: summarizeOpenDeals(dealsByContact[c.id] ?? []),
      lastActivityAt: convByContact[c.id]?.last_message_at ?? null,
      conversationId: convByContact[c.id]?.id ?? null,
    }));

    setContacts(enriched);
    setLoading(false);
    // sortKey resume a sort: cambiar el orden vuelve a consultar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, page, pageSize, search, selectedTagIds, tagsMap, sortKey, legacySortColumn, t]);

  // Load-once-on-mount-ish data fetches. Each setter inside runs
  // inside an async promise completion (Supabase await), not
  // synchronously in the effect body, so the cascade the lint rule
  // warns about doesn't apply here.
  useEffect(() => {
    fetchTags();
    fetchCustomFields();
  }, [fetchTags, fetchCustomFields]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  const fieldsById = useMemo(() => {
    const map: Record<string, CustomField> = {};
    customFields.forEach((f) => (map[f.id] = f));
    return map;
  }, [customFields]);

  const visibleColumns = useMemo(
    () => resolveVisibleColumns(storedColumns, customFields),
    [storedColumns, customFields]
  );

  function toggleColumn(id: string) {
    const set = new Set(visibleColumns);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    const next = [...set];
    setStoredColumns(next);
    writeStorage(CONTACTS_COLUMNS_STORAGE_KEY, JSON.stringify(next));
  }

  function resetColumns() {
    setStoredColumns(null);
    try {
      window.localStorage.removeItem(CONTACTS_COLUMNS_STORAGE_KEY);
    } catch {
      // Sin localStorage no hay nada que borrar.
    }
  }

  function changeView(next: ContactsView) {
    setView(next);
    writeStorage(CONTACTS_VIEW_STORAGE_KEY, next);
  }

  function changeDensity(next: ContactsDensity) {
    setDensity(next);
    writeStorage(CONTACTS_DENSITY_STORAGE_KEY, next);
  }

  function changePageSize(next: number) {
    setPageSize(next);
    setPage(0);
    writeStorage(CONTACTS_PAGE_SIZE_STORAGE_KEY, String(next));
  }

  // Clic en un encabezado: asc -> desc -> orden por defecto.
  // Cambiar el orden vuelve a la primera pagina y se recuerda.
  function applySort(next: ContactsSort) {
    setSort(next);
    setPage(0);
    writeStorage(CONTACTS_SORT_STORAGE_KEY, JSON.stringify(next));
  }

  // Clic en un encabezado: ascendente -> descendente -> sin orden.
  function handleSort(key: string) {
    applySort(nextHeaderSort(sort, key));
  }

  function handleSortPreset(id: SortPresetId) {
    const preset = SORT_PRESETS.find((p) => p.id === id);
    if (preset) applySort({ ...preset.sort });
  }

  const currentPreset = presetForSort(sort);
  const sortColumnLabel = isCustomColumn(sort.key)
    ? customFields.find((f) => customColumnId(f.id) === sort.key)?.field_name ?? ''
    : t(`tableColumns.${sort.key === 'dealsValue' ? 'deals' : sort.key}`);

  // Respaldo sin migracion 046: lo que el servidor no ordeno se ordena
  // dentro de la pagina.
  const rows = useMemo(() => {
    if (serverSorted || legacySortColumn) return contacts;
    return sortRows(contacts, (r) => sortValueFor(r, sort.key, fieldsById), sort.dir, locale);
  }, [contacts, serverSorted, legacySortColumn, sort, fieldsById, locale]);

  function openAddForm() {
    setEditContact(null);
    setEditContactTags([]);
    setFormOpen(true);
  }

  async function openEditForm(contact: Contact) {
    const { data } = await supabase
      .from('contact_tags')
      .select('*')
      .eq('contact_id', contact.id);
    setEditContact(contact);
    setEditContactTags(data ?? []);
    setFormOpen(true);
  }

  function openDetail(contactId: string) {
    setDetailContactId(contactId);
    setDetailOpen(true);
  }

  function confirmDelete(contact: Contact) {
    setDeleteTarget(contact);
    setDeleteConfirmOpen(true);
  }

  const rowActions: ContactRowActions = {
    canEdit,
    onOpen: (c) => openDetail(c.id),
    onEdit: (c) => void openEditForm(c),
    onDelete: (c) => confirmDelete(c),
  };

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);

    const { error } = await supabase
      .from('contacts')
      .delete()
      .eq('id', deleteTarget.id);

    if (error) {
      toast.error(t('toastFailedDelete'));
    } else {
      toast.success(t('toastDeleted'));
      fetchContacts();
    }

    setDeleting(false);
    setDeleteConfirmOpen(false);
    setDeleteTarget(null);
  }

  const allOnPageSelected =
    contacts.length > 0 && contacts.every((c) => selected.has(c.id));
  const someOnPageSelected = contacts.some((c) => selected.has(c.id));

  function toggleSelectAll() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        contacts.forEach((c) => next.delete(c.id));
      } else {
        contacts.forEach((c) => next.add(c.id));
      }
      return next;
    });
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleBulkDelete() {
    const ids = [...selected];
    if (ids.length === 0) return;
    setDeleting(true);

    const { error } = await supabase.from('contacts').delete().in('id', ids);

    if (error) {
      toast.error(t('toastBulkFailedDelete'));
    } else {
      toast.success(t('toastBulkDeleted', { count: ids.length }));
      setSelected(new Set());
      fetchContacts();
    }

    setDeleting(false);
    setBulkDeleteOpen(false);
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const hasNext = page < totalPages - 1;
  const hasPrev = page > 0;
  const range = pageRange(page, pageSize, totalCount);

  // Tag filter helpers. Every change resets to page 0 — the result set
  // shrinks/grows so page N may no longer be valid (mirrors the search box).
  const allTags = Object.values(tagsMap).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  const hasActiveFilters = search.trim().length > 0 || selectedTagIds.length > 0;

  function toggleTagFilter(tagId: string) {
    setSelectedTagIds((prev) =>
      prev.includes(tagId)
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId]
    );
    setPage(0);
  }

  function clearTagFilters() {
    setSelectedTagIds([]);
    setPage(0);
  }

  const loadingState = (
    <div className="flex flex-col items-center gap-2">
      <Loader2 className="size-6 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">{t('loading')}</p>
    </div>
  );

  const emptyState = (
    <div className="flex flex-col items-center gap-2">
      <Users className="size-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">
        {hasActiveFilters ? t('noContactsMatch') : t('noContactsYet')}
      </p>
      {!hasActiveFilters && (
        <GatedButton
          canAct={canEdit}
          gateReason="add or import contacts"
          variant="outline"
          size="sm"
          onClick={openAddForm}
          className="mt-2 border-border text-muted-foreground hover:bg-muted"
        >
          <Plus className="size-3.5" />
          {t('addFirstContact')}
        </GatedButton>
      )}
    </div>
  );

  const placeholder = loading ? loadingState : contacts.length === 0 ? emptyState : undefined;

  const segBtn = (active: boolean) =>
    cn(
      'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
      active
        ? 'bg-card text-foreground shadow-sm'
        : 'text-muted-foreground hover:text-foreground'
    );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col items-start gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t('title')}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {totalCount > 0 ? t('subtitle', { count: totalCount }) : t('subtitleZero')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canEditSettings && (
            <Button
              variant="outline"
              onClick={() => setCustomFieldsOpen(true)}
              className="border-border text-muted-foreground hover:bg-muted"
            >
              <SlidersHorizontal className="size-4" />
              {t('customFieldsBtn')}
            </Button>
          )}
          <GatedButton
            variant="outline"
            canAct={canEdit}
            gateReason="add or import contacts"
            onClick={() => setImportOpen(true)}
            className="border-border text-muted-foreground hover:bg-muted"
          >
            <Upload className="size-4" />
            {t('importBtn')}
          </GatedButton>
          <GatedButton
            canAct={canEdit}
            gateReason="add or import contacts"
            onClick={openAddForm}
            className="bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            <Plus className="size-4" />
            {t('addContactBtn')}
          </GatedButton>
        </div>
      </div>

      {/* Search + tag filter + columnas | densidad + vista */}
      <div className="space-y-2">
        <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                // Reset pagination when the query changes — the result
                // set shrinks/grows, page N may no longer be valid.
                setPage(0);
              }}
              placeholder={t('searchPlaceholder')}
              className="pl-8 bg-card border-border text-foreground placeholder:text-muted-foreground"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    variant="outline"
                    className="border-border text-muted-foreground hover:bg-muted shrink-0"
                  />
                }
              >
                <Filter className="size-4" />
                {t('filterByTags')}
                {selectedTagIds.length > 0 && (
                  <span className="ml-1 inline-flex items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
                    {selectedTagIds.length}
                  </span>
                )}
              </PopoverTrigger>
              <PopoverContent align="start" className="w-64 p-0">
                <div className="flex items-center justify-between px-3 py-2 border-b border-border">
                  <span className="text-sm font-medium text-popover-foreground">
                    {t('filterByTags')}
                  </span>
                  {selectedTagIds.length > 0 && (
                    <button
                      onClick={clearTagFilters}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      {t('clearAll')}
                    </button>
                  )}
                </div>
                {allTags.length === 0 ? (
                  <p className="px-3 py-4 text-sm text-muted-foreground text-center">
                    {t('noTagsYet')}
                  </p>
                ) : (
                  <div className="max-h-64 overflow-y-auto py-1">
                    {allTags.map((tag) => (
                      <label
                        key={tag.id}
                        className="flex items-center gap-2.5 px-3 py-1.5 cursor-pointer hover:bg-muted/50"
                      >
                        <Checkbox
                          checked={selectedTagIds.includes(tag.id)}
                          onCheckedChange={() => toggleTagFilter(tag.id)}
                          aria-label={`Filter by ${tag.name}`}
                        />
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: tag.color }}
                        />
                        <span className="text-sm text-popover-foreground truncate">
                          {tag.name}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </PopoverContent>
            </Popover>

            <ContactsColumnsMenu
              visible={visibleColumns}
              customFields={customFields}
              onToggle={toggleColumn}
              onReset={resetColumns}
            />

            {/* Ordenar por: tambien sirve en tarjetas y se sincroniza con
                los encabezados de la tabla. */}
            <label className="relative inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-border bg-card pl-3 pr-2 text-sm text-muted-foreground focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
              <ArrowUpDown className="size-4 shrink-0" />
              <span className="hidden whitespace-nowrap lg:inline">{t('sortByLabel')}</span>
              <select
                value={currentPreset ?? 'custom'}
                onChange={(e) => handleSortPreset(e.target.value as SortPresetId)}
                aria-label={t('sortByLabel')}
                className="h-full cursor-pointer bg-transparent pr-1 text-sm font-medium text-foreground outline-none"
              >
                {SORT_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {t(`sortPresets.${p.id}`)}
                  </option>
                ))}
                {/* Orden elegido desde un encabezado que no es una opcion. */}
                {!currentPreset && (
                  <option value="custom" disabled>
                    {t(sort.dir === 'asc' ? 'sortCustomAsc' : 'sortCustomDesc', {
                      column: sortColumnLabel,
                    })}
                  </option>
                )}
              </select>
            </label>
          </div>

          {/* Densidad (solo tabla) y Tabla | Tarjetas. En celular siempre
              son tarjetas, asi que no se muestran. */}
          <div className="hidden items-center gap-2 md:ml-auto md:flex">
            {effectiveView === 'table' && (
              <div
                role="group"
                aria-label={t('densityLabel')}
                className="flex items-center rounded-lg border border-border bg-muted/60 p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={density === 'comfortable'}
                  onClick={() => changeDensity('comfortable')}
                  className={segBtn(density === 'comfortable')}
                  title={t('densityComfortable')}
                >
                  <Rows3 className="size-3.5" />
                  <span className="hidden lg:inline">{t('densityComfortable')}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={density === 'compact'}
                  onClick={() => changeDensity('compact')}
                  className={segBtn(density === 'compact')}
                  title={t('densityCompact')}
                >
                  <Rows4 className="size-3.5" />
                  <span className="hidden lg:inline">{t('densityCompact')}</span>
                </button>
              </div>
            )}
            <div
              role="group"
              aria-label={t('viewLabel')}
              className="flex items-center rounded-lg border border-border bg-muted/60 p-0.5"
            >
              <button
                type="button"
                aria-pressed={view === 'table'}
                onClick={() => changeView('table')}
                className={segBtn(view === 'table')}
              >
                <Table2 className="size-3.5" />
                {t('viewTable')}
              </button>
              <button
                type="button"
                aria-pressed={view === 'cards'}
                onClick={() => changeView('cards')}
                className={segBtn(view === 'cards')}
              >
                <LayoutGrid className="size-3.5" />
                {t('viewCards')}
              </button>
            </div>
          </div>
        </div>

        {/* Active tag-filter chips */}
        {selectedTagIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedTagIds.map((id) => {
              const tag = tagsMap[id];
              if (!tag) return null;
              return (
                <span
                  key={id}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: tag.color + '20',
                    color: tag.color,
                  }}
                >
                  {tag.name}
                  <button
                    onClick={() => toggleTagFilter(id)}
                    aria-label={`Remove ${tag.name} filter`}
                    className="hover:opacity-70"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              );
            })}
            <button
              onClick={clearTagFilters}
              className="text-xs text-muted-foreground hover:text-foreground px-1"
            >
              {t('clearAll')}
            </button>
          </div>
        )}
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-muted/40 px-4 py-2">
          <p className="text-sm text-foreground">
            {t('selectedCount', { count: selected.size })}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelected(new Set())}
              className="text-muted-foreground hover:text-foreground"
            >
              {t('clearSelection')}
            </Button>
            <GatedButton
              variant="destructive"
              size="sm"
              canAct={canEdit}
              gateReason="delete contacts"
              onClick={() => setBulkDeleteOpen(true)}
            >
              <Trash2 className="size-4" />
              {t('deleteSelected')}
            </GatedButton>
          </div>
        </div>
      )}

      {/* Tabla o tarjetas */}
      {effectiveView === 'table' ? (
        <ContactsTable
          rows={rows}
          columns={visibleColumns}
          fieldsById={fieldsById}
          currency={defaultCurrency}
          density={density}
          sort={sort}
          onSort={handleSort}
          showCompanyUnderName={!visibleColumns.includes('company')}
          selected={selected}
          onToggleSelect={toggleSelect}
          allSelected={allOnPageSelected}
          someSelected={someOnPageSelected}
          onToggleAll={toggleSelectAll}
          actions={rowActions}
          placeholder={placeholder}
        />
      ) : placeholder ? (
        <div className="rounded-xl border border-border bg-card py-12 text-center">
          {placeholder}
        </div>
      ) : (
        <div className="space-y-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <Checkbox
              checked={allOnPageSelected}
              indeterminate={!allOnPageSelected && someOnPageSelected}
              onCheckedChange={toggleSelectAll}
            />
            {t('selectPage')}
          </label>
          <ContactsCards
            rows={rows}
            columns={visibleColumns}
            fieldsById={fieldsById}
            currency={defaultCurrency}
            selected={selected}
            onToggleSelect={toggleSelect}
            actions={rowActions}
          />
        </div>
      )}

      {/* Pagination: "Mostrando 1–25 de 108" y tamano de pagina */}
      {totalCount > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs text-muted-foreground">
              {t('showingPagination', {
                start: range.start,
                end: range.end,
                total: totalCount,
              })}
            </p>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              {t('perPage')}
              <select
                value={pageSize}
                onChange={(e) => changePageSize(Number(e.target.value))}
                className="h-7 rounded-md border border-border bg-card px-1.5 text-xs text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon-sm"
                disabled={!hasPrev}
                onClick={() => setPage((p) => p - 1)}
                className="border-border text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <span className="text-xs text-muted-foreground px-2">
                {t('pageCount', { page: page + 1, total: totalPages })}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                disabled={!hasNext}
                onClick={() => setPage((p) => p + 1)}
                className="border-border text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Contact Form Dialog */}
      <ContactForm
        open={formOpen}
        onOpenChange={setFormOpen}
        contact={editContact}
        contactTags={editContactTags}
        onSaved={() => {
          fetchContacts();
          fetchTags();
        }}
        onViewExisting={(id) => {
          setFormOpen(false);
          openDetail(id);
        }}
      />

      {/* Contact Detail Sheet */}
      <ContactDetailView
        open={detailOpen}
        onOpenChange={setDetailOpen}
        contactId={detailContactId}
        onUpdated={fetchContacts}
      />

      {/* Import Modal */}
      <ImportModal
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={fetchContacts}
      />

      {/* Custom Fields Manager (admin+). Al cerrarlo se recargan las
          columnas por si se agrego, renombro o borro un campo. */}
      {canEditSettings && (
        <CustomFieldsManager
          open={customFieldsOpen}
          onOpenChange={(open) => {
            setCustomFieldsOpen(open);
            if (!open) fetchCustomFields();
          }}
        />
      )}

      {/* Delete Confirmation */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="bg-popover border-border text-popover-foreground sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-popover-foreground">{t('deleteContactTitle')}</DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {t('deleteContactDesc', { name: deleteTarget?.name || deleteTarget?.phone || '' })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="bg-popover border-border">
            <Button
              variant="outline"
              onClick={() => setDeleteConfirmOpen(false)}
              className="border-border text-muted-foreground hover:bg-muted"
            >
              {t('cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting && <Loader2 className="size-4 animate-spin" />}
              {t('deleteBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Confirmation */}
      <Dialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <DialogContent className="bg-popover border-border text-popover-foreground sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-popover-foreground">
              {t('deleteBulkTitle')}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {t('deleteBulkDesc', { count: selected.size })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="bg-popover border-border">
            <Button
              variant="outline"
              onClick={() => setBulkDeleteOpen(false)}
              className="border-border text-muted-foreground hover:bg-muted"
            >
              {t('cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={handleBulkDelete}
              disabled={deleting}
            >
              {deleting && <Loader2 className="size-4 animate-spin" />}
              {t('deleteBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
