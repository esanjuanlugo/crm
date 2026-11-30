"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import type { Contact, Deal, ContactNote, Tag } from "@/types";
import {
  Phone,
  Mail,
  Copy,
  Check,
  User,
  Tag as TagIcon,
  DollarSign,
  StickyNote,
  Plus,
  Pencil,
  X,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ContactDetailView } from "@/components/contacts/contact-detail-view";
import { ContactTagPicker } from "@/components/inbox/contact-tag-picker";
import { addContactTag, deleteContactTag } from "@/lib/contacts/tag-api";
import {
  CONTACT_DEALS_PREVIEW,
  dealHref,
  sortContactDeals,
} from "@/lib/inbox/contact-deals";
import { stageColor } from "@/lib/pipelines/stage-status";
import { format } from "date-fns";
import { useTranslations } from "next-intl";

interface ContactSidebarProps {
  contact: Contact | null;
  /**
   * Cambios del contacto (nombre, datos o etiquetas) para que la bandeja
   * actualice el encabezado, la lista y el filtro sin recargar.
   */
  onContactUpdated?: (patch: Partial<Contact> & { id: string }) => void;
  /** Se creo una etiqueta nueva (el filtro de la lista debe recargarlas). */
  onTagsCatalogChanged?: () => void;
}

type ContactTagItem = Tag & { contact_tag_id: string };

/** Colores para etiquetas nuevas (los mismos de Ajustes -> Etiquetas). */
const NEW_TAG_COLORS = [
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#10b981",
  "#06b6d4",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
];

function toTagList(items: ContactTagItem[]): Tag[] {
  return items.map((item) => {
    const tag: Tag & { contact_tag_id?: string } = { ...item };
    delete tag.contact_tag_id;
    return tag;
  });
}

export function ContactSidebar({
  contact,
  onContactUpdated,
  onTagsCatalogChanged,
}: ContactSidebarProps) {
  const tSidebar = useTranslations("Inbox.sidebar");
  const tThread = useTranslations("Inbox.messageThread");

  const { accountId } = useAuth();
  const [copied, setCopied] = useState(false);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [notes, setNotes] = useState<ContactNote[]>([]);
  const [tags, setTags] = useState<ContactTagItem[]>([]);
  // Copia sincronica de las etiquetas para los cambios optimistas (varios
  // clics seguidos no deben pisarse entre si).
  const tagsRef = useRef<ContactTagItem[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [creatingTag, setCreatingTag] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [newNote, setNewNote] = useState("");
  const [addingNote, setAddingNote] = useState(false);
  // Contacto cuya lista de oportunidades esta expandida ("Ver todas").
  const [showAllDealsFor, setShowAllDealsFor] = useState<string | null>(null);

  const contactId = contact?.id ?? null;

  const applyTags = useCallback(
    (update: (current: ContactTagItem[]) => ContactTagItem[]) => {
      tagsRef.current = update(tagsRef.current);
      setTags(tagsRef.current);
    },
    [],
  );

  // Depende solo del id: renombrar el contacto no vuelve a cargar todo.
  const fetchContactData = useCallback(async (): Promise<ContactTagItem[] | null> => {
    if (!contactId) return null;

    const supabase = createClient();

    // Fetch deals, notes, and tags in parallel
    const [dealsRes, notesRes, tagsRes, allTagsRes] = await Promise.all([
      supabase
        .from("deals")
        .select("*, stage:pipeline_stages(*)")
        .eq("contact_id", contactId)
        .order("created_at", { ascending: false }),
      supabase
        .from("contact_notes")
        .select("*")
        .eq("contact_id", contactId)
        .order("created_at", { ascending: false }),
      supabase
        .from("contact_tags")
        .select("id, tag_id, tags(*)")
        .eq("contact_id", contactId),
      supabase.from("tags").select("*").order("name"),
    ]);

    if (allTagsRes.data) setAllTags(allTagsRes.data as Tag[]);

    if (dealsRes.data) setDeals(dealsRes.data);
    if (notesRes.data) setNotes(notesRes.data);
    if (tagsRes.data) {
      const mapped = tagsRes.data
        .filter((ct: Record<string, unknown>) => ct.tags)
        .map((ct: Record<string, unknown>) => ({
          ...(ct.tags as Tag),
          contact_tag_id: ct.id as string,
        }));
      applyTags(() => mapped);
      return mapped;
    }
    return null;
  }, [contactId, applyTags]);

  // Load on contact change. setContactData/setTags run inside async
  // Supabase callbacks, not synchronously in the effect body.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchContactData();
  }, [fetchContactData]);

  /** Marcar o desmarcar una etiqueta: optimista, se guarda al momento. */
  const handleToggleTag = useCallback(
    async (tag: Tag) => {
      if (!contactId) return;
      const had = tagsRef.current.some((t) => t.id === tag.id);
      const item: ContactTagItem = { ...tag, contact_tag_id: tag.id };
      applyTags((curr) =>
        had ? curr.filter((t) => t.id !== tag.id) : [...curr, item],
      );
      try {
        if (had) await deleteContactTag(contactId, tag.id);
        else await addContactTag(contactId, tag.id);
        toast.success(
          had
            ? tSidebar("tagRemoved", { name: tag.name })
            : tSidebar("tagAdded", { name: tag.name }),
        );
        onContactUpdated?.({ id: contactId, tags: toTagList(tagsRef.current) });
      } catch {
        // Revertir solo esta etiqueta.
        applyTags((curr) =>
          had
            ? curr.some((t) => t.id === tag.id)
              ? curr
              : [...curr, item]
            : curr.filter((t) => t.id !== tag.id),
        );
        toast.error(tSidebar("tagUpdateFailed"));
      }
    },
    [contactId, applyTags, onContactUpdated, tSidebar],
  );

  /** "Crear etiqueta 'X'": misma tabla y datos que Ajustes -> Etiquetas. */
  const handleCreateTag = useCallback(
    async (name: string) => {
      if (!contactId || !accountId) return;
      setCreatingTag(true);
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const { data, error } = await supabase
        .from("tags")
        .insert({
          user_id: session?.user?.id,
          account_id: accountId,
          name,
          color: NEW_TAG_COLORS[allTags.length % NEW_TAG_COLORS.length],
        })
        .select()
        .single();
      setCreatingTag(false);
      if (error || !data) {
        toast.error(tSidebar("tagCreateFailed"));
        return;
      }
      const created = data as Tag;
      setAllTags((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
      );
      onTagsCatalogChanged?.();
      await handleToggleTag(created);
    },
    [contactId, accountId, allTags.length, handleToggleTag, onTagsCatalogChanged, tSidebar],
  );

  /** Al guardar en "Detalles del contacto": datos y etiquetas al dia. */
  const handleDetailUpdated = useCallback(async () => {
    if (!contactId) return;
    const supabase = createClient();
    const [{ data }, freshTags] = await Promise.all([
      supabase.from("contacts").select("*").eq("id", contactId).single(),
      fetchContactData(),
    ]);
    onContactUpdated?.({
      ...((data as Contact | null) ?? {}),
      id: contactId,
      ...(freshTags ? { tags: toTagList(freshTags) } : {}),
    });
  }, [contactId, fetchContactData, onContactUpdated]);

  const handleCopyPhone = useCallback(async () => {
    if (!contact?.phone) return;
    await navigator.clipboard.writeText(contact.phone);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    // Dep is the whole `contact` object (not `contact?.phone`) so the
    // React Compiler's inference agrees with the manual dep list —
    // fixes the `preserve-manual-memoization` lint error.
  }, [contact]);

  const handleAddNote = useCallback(async () => {
    if (!contact || !newNote.trim()) return;
    if (!accountId) return;
    setAddingNote(true);

    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user;

    const { data, error } = await supabase
      .from("contact_notes")
      .insert({
        contact_id: contact.id,
        account_id: accountId,
        user_id: user?.id,
        note_text: newNote.trim(),
      })
      .select()
      .single();

    if (!error && data) {
      setNotes((prev) => [data, ...prev]);
      setNewNote("");
    }
    setAddingNote(false);
  }, [contact, newNote, accountId]);

  if (!contact) {
    return (
      <div className="flex h-full w-70 items-center justify-center border-l border-border bg-card">
        <p className="text-sm text-muted-foreground">{tThread("selectConversation")}</p>
      </div>
    );
  }

  const displayName = contact.name || contact.phone;
  const initials = displayName.charAt(0).toUpperCase();

  // Abiertas (por etapa), luego ganadas y al final perdidas.
  const sortedDeals = sortContactDeals(deals);
  const showAllDeals = showAllDealsFor === contact.id;
  const visibleDeals = showAllDeals
    ? sortedDeals
    : sortedDeals.slice(0, CONTACT_DEALS_PREVIEW);

  return (
    <div className="flex h-full w-70 flex-col border-l border-border bg-card">
      {/* Scroll vertical propio hasta el final de la pantalla; min-h-0
          deja que el panel se encoja dentro de la columna flex. */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="p-4">
          {/* Contact Info */}
          <div className="flex flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-lg font-semibold text-foreground">
              {contact.avatar_url ? (
                <img
                  src={contact.avatar_url}
                  alt={displayName}
                  className="h-16 w-16 rounded-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="mt-3 flex max-w-full items-center gap-1">
              <h3 className="truncate text-sm font-semibold text-foreground">
                {displayName}
              </h3>
              {/* Mismo modal que la pagina Contactos */}
              <button
                type="button"
                onClick={() => setDetailOpen(true)}
                aria-label={tSidebar("editContact")}
                title={tSidebar("editContact")}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
            {contact.company && (
              <p className="text-xs text-muted-foreground">{contact.company}</p>
            )}
          </div>

          {/* Phone */}
          <div className="mt-4 space-y-2">
            <button
              onClick={handleCopyPhone}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted"
            >
              <Phone className="h-4 w-4 text-muted-foreground" />
              <span className="flex-1 text-left">{contact.phone}</span>
              {copied ? (
                <Check className="h-3 w-3 text-primary" />
              ) : (
                <Copy className="h-3 w-3 text-muted-foreground" />
              )}
            </button>

            {contact.email && (
              <div className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span className="truncate">{contact.email}</span>
              </div>
            )}
          </div>

          {/* Divider */}
          <div className="my-4 border-t border-border" />

          {/* Tags */}
          <div>
            <div className="flex items-center gap-2 px-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <TagIcon className="h-3 w-3" />
              {tSidebar("tags")}
              <ContactTagPicker
                allTags={allTags}
                selectedIds={tags.map((t) => t.id)}
                onToggle={handleToggleTag}
                onCreate={handleCreateTag}
                creating={creatingTag}
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {tags.length === 0 ? (
                <p className="px-1 text-xs text-muted-foreground">{tSidebar("noTags")}</p>
              ) : (
                tags.map((tag) => (
                  <span
                    key={tag.id}
                    className="group/tag inline-flex items-center gap-0.5 rounded-full py-0.5 pl-2 pr-1 text-[10px] font-medium"
                    style={{
                      backgroundColor: `${tag.color}20`,
                      color: tag.color,
                    }}
                  >
                    {tag.name}
                    {/* Quitar: visible al pasar el mouse (o con el foco) */}
                    <button
                      type="button"
                      onClick={() => handleToggleTag(tag)}
                      aria-label={tSidebar("removeTag", { name: tag.name })}
                      title={tSidebar("removeTag", { name: tag.name })}
                      className="flex h-3.5 w-3.5 items-center justify-center rounded-full opacity-0 transition-opacity hover:bg-black/20 focus-visible:opacity-100 group-hover/tag:opacity-100"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Divider */}
          <div className="my-4 border-t border-border" />

          {/* Active Deals */}
          <div>
            <div className="flex items-center gap-2 px-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <DollarSign className="h-3 w-3" />
              {tSidebar("deals")}
              {deals.length > 0 && (
                <span className="text-muted-foreground/70">· {deals.length}</span>
              )}
            </div>
            <div className="mt-2 space-y-2">
              {deals.length === 0 ? (
                <p className="px-1 text-xs text-muted-foreground">{tSidebar("noDeals")}</p>
              ) : (
                visibleDeals.map((deal) => (
                  <Link
                    key={deal.id}
                    href={dealHref(deal)}
                    title={tSidebar("openDeal")}
                    className="block cursor-pointer rounded-lg border border-transparent bg-muted px-3 py-2 transition-colors hover:border-primary/40 hover:bg-muted/70 focus-visible:border-primary focus-visible:outline-none"
                  >
                    <p className="text-sm font-medium text-foreground">
                      {deal.title}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                      <span>
                        {deal.currency ?? "$"}
                        {deal.value.toLocaleString()}
                      </span>
                      {deal.stage && (
                        // Color real de la etapa, como en el tablero de
                        // embudos (Ganada/Perdida: colores fijos de sistema).
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                          style={{
                            backgroundColor: `color-mix(in srgb, ${stageColor(deal.stage)} 15%, transparent)`,
                            color: stageColor(deal.stage),
                          }}
                        >
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: stageColor(deal.stage) }}
                          />
                          {deal.stage.name}
                        </span>
                      )}
                    </div>
                  </Link>
                ))
              )}
              {sortedDeals.length > CONTACT_DEALS_PREVIEW && (
                <button
                  type="button"
                  onClick={() =>
                    setShowAllDealsFor(showAllDeals ? null : contact.id)
                  }
                  className="w-full rounded-lg px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-muted"
                >
                  {showAllDeals
                    ? tSidebar("showLessDeals")
                    : tSidebar("showAllDeals", { count: sortedDeals.length })}
                </button>
              )}
            </div>
          </div>

          {/* Divider */}
          <div className="my-4 border-t border-border" />

          {/* Notes */}
          <div>
            <div className="flex items-center gap-2 px-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <StickyNote className="h-3 w-3" />
              {tSidebar("notes")}
            </div>
            <div className="mt-2">
              <div className="flex gap-2">
                <textarea
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder={tSidebar("addNotePlaceholder")}
                  rows={2}
                  className="flex-1 resize-none rounded-lg border border-border bg-muted px-3 py-2 text-xs text-foreground placeholder-muted-foreground outline-none focus:border-primary/50"
                />
                <Button
                  size="sm"
                  className="h-auto bg-primary px-2 hover:bg-primary/90"
                  onClick={handleAddNote}
                  disabled={!newNote.trim() || addingNote}
                >
                  <Plus className="h-3 w-3" />
                </Button>
              </div>

              <div className="mt-2 space-y-2">
                {notes.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-lg bg-muted px-3 py-2"
                  >
                    <p className="whitespace-pre-wrap text-xs text-muted-foreground">
                      {note.note_text}
                    </p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {format(new Date(note.created_at), "MMM d, yyyy HH:mm")}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mismo modal "Detalles del contacto" que la pagina Contactos */}
      <ContactDetailView
        open={detailOpen}
        onOpenChange={setDetailOpen}
        contactId={contact.id}
        onUpdated={handleDetailUpdated}
      />
    </div>
  );
}
