import type { CustomField, DealStatus, StageKind } from '@/types';
import { stageColor } from '@/lib/pipelines/stage-status';

// ============================================================
// Lista de contactos (/contacts): columnas visibles, formato de
// valores y orden. Logica pura, sin React ni Supabase.
// ============================================================

/** Columnas fijas que se pueden mostrar u ocultar (Nombre siempre va). */
export const FIXED_COLUMNS = [
  'phone',
  'email',
  'company',
  'tags',
  'deals',
  'lastActivity',
  'createdAt',
] as const;
export type FixedColumn = (typeof FIXED_COLUMNS)[number];

/** Fijas visibles por defecto (empresa y correo ya van bajo el nombre). */
export const DEFAULT_FIXED_VISIBLE: FixedColumn[] = [
  'phone',
  'email',
  'tags',
  'deals',
  'lastActivity',
];

/** Campos personalizados visibles por defecto. */
export const DEFAULT_CUSTOM_VISIBLE = 3;

export const CONTACTS_COLUMNS_STORAGE_KEY = 'wacrm:contacts-columns';
export const CONTACTS_VIEW_STORAGE_KEY = 'wacrm:contacts-view';
export const CONTACTS_DENSITY_STORAGE_KEY = 'wacrm:contacts-density';
export const CONTACTS_PAGE_SIZE_STORAGE_KEY = 'wacrm:contacts-page-size';

export const PAGE_SIZES = [25, 50, 100] as const;

export type ContactsView = 'table' | 'cards';
export type ContactsDensity = 'comfortable' | 'compact';

/** Id de columna de un campo personalizado. */
export function customColumnId(fieldId: string): string {
  return `custom:${fieldId}`;
}

export function isCustomColumn(id: string): boolean {
  return id.startsWith('custom:');
}

export function customFieldIdOf(columnId: string): string {
  return columnId.slice('custom:'.length);
}

/**
 * Columnas visibles, en orden: primero las fijas (en su orden), despues
 * los campos personalizados (en el orden en que se definen). Sin
 * preferencia guardada: las fijas principales y los primeros 3 campos.
 * Ids guardados de campos que ya no existen se descartan.
 */
export function resolveVisibleColumns(
  stored: string[] | null,
  customFields: Pick<CustomField, 'id'>[]
): string[] {
  const customIds = customFields.map((f) => customColumnId(f.id));
  if (!stored) {
    return [
      ...DEFAULT_FIXED_VISIBLE,
      ...customIds.slice(0, DEFAULT_CUSTOM_VISIBLE),
    ];
  }
  const set = new Set(stored);
  return [
    ...FIXED_COLUMNS.filter((c) => set.has(c)),
    ...customIds.filter((c) => set.has(c)),
  ];
}

/** Lee la preferencia de columnas guardada (null si no hay o es invalida). */
export function parseStoredColumns(raw: string | null): string[] | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((v) => typeof v === 'string')) {
      return parsed;
    }
  } catch {
    // JSON invalido: se usan los valores por defecto.
  }
  return null;
}

export function parseView(raw: string | null): ContactsView {
  return raw === 'cards' ? 'cards' : 'table';
}

export function parseDensity(raw: string | null): ContactsDensity {
  return raw === 'compact' ? 'compact' : 'comfortable';
}

export function parsePageSize(raw: string | null): number {
  const n = Number(raw);
  return (PAGE_SIZES as readonly number[]).includes(n) ? n : PAGE_SIZES[0];
}

// ------------------------------------------------------------
// Telefono, avatar
// ------------------------------------------------------------

/** Ladas de 2 digitos (CDMX, Guadalajara, Monterrey). */
const TWO_DIGIT_AREA_CODES = new Set(['55', '33', '81']);

/**
 * Telefono mexicano legible: "+52 55 5550 9414" o "+52 222 123 4567".
 * Acepta el prefijo movil antiguo "521". Otros paises o formatos raros
 * se devuelven tal cual.
 */
export function formatMexicanPhone(phone: string | null | undefined): string {
  const raw = (phone ?? '').trim();
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 13 && digits.startsWith('521')) {
    digits = '52' + digits.slice(3);
  }
  if (digits.length !== 12 || !digits.startsWith('52')) return raw;
  const national = digits.slice(2);
  const area2 = national.slice(0, 2);
  if (TWO_DIGIT_AREA_CODES.has(area2)) {
    return `+52 ${area2} ${national.slice(2, 6)} ${national.slice(6)}`;
  }
  return `+52 ${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`;
}

/** Iniciales para el avatar: "Ana Lopez" -> "AL"; sin nombre, "#". */
export function contactInitials(name: string | null | undefined): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '#';
  const first = words[0][0] ?? '';
  const last = words.length > 1 ? words[words.length - 1][0] ?? '' : '';
  return (first + last).toUpperCase();
}

/** Colores del avatar (se ven bien en modo claro y oscuro). */
export const AVATAR_COLORS = [
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#f43f5e',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#14b8a6',
  '#06b6d4',
  '#3b82f6',
] as const;

/** Color estable por contacto (mismo id, mismo color). */
export function avatarColor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

// ------------------------------------------------------------
// Campos personalizados
// ------------------------------------------------------------

export type CustomValueDisplay =
  | { kind: 'empty' }
  | { kind: 'text'; text: string }
  | { kind: 'date'; text: string }
  | { kind: 'number'; text: string }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'select'; text: string }
  | { kind: 'url'; text: string; href: string };

const TRUE_VALUES = new Set(['true', '1', 'si', 'sí', 'yes', 'y', 'on']);
const FALSE_VALUES = new Set(['false', '0', 'no', 'n', 'off']);

function asUrl(value: string): string | null {
  const v = value.trim();
  if (/^https?:\/\/\S+$/i.test(v)) return v;
  if (/^www\.\S+\.\S+$/i.test(v)) return `https://${v}`;
  return null;
}

/**
 * Formato de un valor segun el tipo del campo. Tipos: text, number,
 * date, boolean (si/no), select (lista) y url. Un texto que es un
 * enlace tambien se muestra como enlace. Si el valor no encaja con el
 * tipo, se muestra como texto.
 */
export function formatCustomValue(
  fieldType: string | null | undefined,
  raw: string | null | undefined,
  locale: string
): CustomValueDisplay {
  const value = (raw ?? '').trim();
  if (!value) return { kind: 'empty' };
  const type = (fieldType ?? 'text').toLowerCase();

  if (type === 'boolean' || type === 'checkbox') {
    const lower = value.toLowerCase();
    if (TRUE_VALUES.has(lower)) return { kind: 'boolean', value: true };
    if (FALSE_VALUES.has(lower)) return { kind: 'boolean', value: false };
  }
  if (type === 'number') {
    const n = Number(value.replace(/,/g, ''));
    if (Number.isFinite(n)) {
      return { kind: 'number', text: new Intl.NumberFormat(locale).format(n) };
    }
  }
  if (type === 'date') {
    // "2026-11-30" se toma como fecha local, no UTC (evita el dia anterior).
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(value);
    if (!Number.isNaN(d.getTime())) {
      return {
        kind: 'date',
        text: d.toLocaleDateString(locale, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
      };
    }
  }
  if (type === 'select' || type === 'dropdown' || type === 'list') {
    return { kind: 'select', text: value };
  }
  const href = asUrl(value);
  if (href) return { kind: 'url', text: value.replace(/^https?:\/\//i, ''), href };
  return { kind: 'text', text: value };
}

// ------------------------------------------------------------
// Oportunidades y actividad
// ------------------------------------------------------------

export interface OpenDealsSummary {
  count: number;
  total: number;
  /** Color de la etapa mas avanzada entre las abiertas. */
  color: string;
}

export type DealLike = {
  value: number;
  status?: DealStatus | null;
  stage?: { color?: string | null; kind?: StageKind | null; position?: number | null } | null;
};

function isOpen(deal: DealLike): boolean {
  if (deal.status) return deal.status === 'open';
  const kind = deal.stage?.kind;
  return kind !== 'won' && kind !== 'lost';
}

/** Abiertas del contacto: cuantas, monto total y color de etapa. */
export function summarizeOpenDeals(deals: DealLike[]): OpenDealsSummary | null {
  const open = deals.filter(isOpen);
  if (open.length === 0) return null;
  const top = open.reduce((best, d) =>
    (d.stage?.position ?? -1) > (best.stage?.position ?? -1) ? d : best
  );
  return {
    count: open.length,
    total: open.reduce((sum, d) => sum + (Number(d.value) || 0), 0),
    color: stageColor(
      top.stage
        ? { color: top.stage.color ?? '', kind: top.stage.kind ?? 'open' }
        : null
    ),
  };
}

/** "hace 3 h", "ayer", "hace 2 sem." segun el locale. */
export function relativeTimeLabel(
  iso: string | null | undefined,
  locale: string,
  now: number = Date.now()
): string | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;
  const sec = Math.round((then - now) / 1000);
  const abs = Math.abs(sec);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
  if (abs < 60) return rtf.format(0, 'second');
  if (abs < 3600) return rtf.format(Math.round(sec / 60), 'minute');
  if (abs < 86_400) return rtf.format(Math.round(sec / 3600), 'hour');
  if (abs < 604_800) return rtf.format(Math.round(sec / 86_400), 'day');
  if (abs < 2_629_800) return rtf.format(Math.round(sec / 604_800), 'week');
  if (abs < 31_557_600) return rtf.format(Math.round(sec / 2_629_800), 'month');
  return rtf.format(Math.round(sec / 31_557_600), 'year');
}

/** "Mostrando 1–25 de 108": primer y ultimo indice (1-based) de la pagina. */
export function pageRange(
  page: number,
  pageSize: number,
  total: number
): { start: number; end: number } {
  if (total <= 0) return { start: 0, end: 0 };
  return {
    start: page * pageSize + 1,
    end: Math.min((page + 1) * pageSize, total),
  };
}

// ------------------------------------------------------------
// Orden
// ------------------------------------------------------------

export type SortDir = 'asc' | 'desc';

/**
 * Orden de la lista. `key`: name, phone, email, company, deals (cuantas
 * abiertas), dealsValue (monto abierto), lastActivity, createdAt o
 * `custom:<id>` (campo personalizado).
 */
export interface ContactsSort {
  key: string;
  dir: SortDir;
}

export const CONTACTS_SORT_STORAGE_KEY = 'wacrm:contacts-sort';

/** Por defecto: Mas recientes. */
export const DEFAULT_SORT: ContactsSort = { key: 'createdAt', dir: 'desc' };

/** Columnas fijas ordenables desde su encabezado (Etiquetas no). */
export const SORTABLE_FIXED_COLUMNS: readonly string[] = [
  'phone',
  'email',
  'company',
  'deals',
  'lastActivity',
  'createdAt',
];

export function isSortableColumn(id: string): boolean {
  return isCustomColumn(id) || SORTABLE_FIXED_COLUMNS.includes(id);
}

/** Llave de orden -> parametro p_sort de list_contacts (migracion 046). */
const RPC_SORT: Record<string, string> = {
  name: 'name',
  phone: 'phone',
  email: 'email',
  company: 'company',
  deals: 'deals_count',
  dealsValue: 'deals_value',
  lastActivity: 'last_activity',
  createdAt: 'created_at',
};

/** Llaves validas (las de las columnas mas la del selector "Mayor monto"). */
function isValidSortKey(key: string): boolean {
  return key in RPC_SORT || (isCustomColumn(key) && key.length > 'custom:'.length);
}

/** Parametros de orden para list_contacts. */
export function rpcSortParams(sort: ContactsSort): {
  p_sort: string;
  p_desc: boolean;
  p_custom_field_id: string | null;
} {
  if (isCustomColumn(sort.key)) {
    return { p_sort: 'custom', p_desc: sort.dir === 'desc', p_custom_field_id: customFieldIdOf(sort.key) };
  }
  return {
    p_sort: RPC_SORT[sort.key] ?? 'created_at',
    p_desc: sort.dir === 'desc',
    p_custom_field_id: null,
  };
}

/** Lee el orden guardado; si falta o es invalido, Mas recientes. */
export function parseStoredSort(raw: string | null): ContactsSort {
  if (!raw) return DEFAULT_SORT;
  try {
    const v = JSON.parse(raw) as Partial<ContactsSort>;
    if (
      typeof v?.key === 'string' &&
      isValidSortKey(v.key) &&
      (v.dir === 'asc' || v.dir === 'desc')
    ) {
      return { key: v.key, dir: v.dir };
    }
  } catch {
    // JSON invalido: orden por defecto.
  }
  return DEFAULT_SORT;
}

/**
 * Clic en un encabezado: ascendente -> descendente -> sin orden (Mas
 * recientes). En "Creado", sin orden ya es descendente, asi que alterna.
 */
export function nextHeaderSort(prev: ContactsSort, key: string): ContactsSort {
  if (prev.key !== key) return { key, dir: 'asc' };
  if (prev.dir === 'asc') return { key, dir: 'desc' };
  if (key === DEFAULT_SORT.key) return { key, dir: 'asc' };
  return DEFAULT_SORT;
}

/** Opciones del selector "Ordenar por" (tambien sirve en tarjetas). */
export const SORT_PRESETS = [
  { id: 'nameAsc', sort: { key: 'name', dir: 'asc' } },
  { id: 'nameDesc', sort: { key: 'name', dir: 'desc' } },
  { id: 'newest', sort: { key: 'createdAt', dir: 'desc' } },
  { id: 'oldest', sort: { key: 'createdAt', dir: 'asc' } },
  { id: 'lastActivity', sort: { key: 'lastActivity', dir: 'desc' } },
  { id: 'mostDeals', sort: { key: 'deals', dir: 'desc' } },
  { id: 'highestValue', sort: { key: 'dealsValue', dir: 'desc' } },
] as const satisfies readonly { id: string; sort: ContactsSort }[];

export type SortPresetId = (typeof SORT_PRESETS)[number]['id'];

/** Opcion del selector que coincide con el orden actual (null si ninguna). */
export function presetForSort(sort: ContactsSort): SortPresetId | null {
  return (
    SORT_PRESETS.find((p) => p.sort.key === sort.key && p.sort.dir === sort.dir)?.id ?? null
  );
}

/** Columnas que la consulta directa a contacts puede ordenar (respaldo). */
export const SERVER_SORT_COLUMNS: Record<string, string> = {
  name: 'name',
  phone: 'phone',
  email: 'email',
  company: 'company',
  createdAt: 'created_at',
};

/**
 * Orden estable dentro de la pagina. Los vacios siempre van al final,
 * sin importar la direccion.
 */
export function sortRows<T>(
  rows: T[],
  getValue: (row: T) => string | number | null | undefined,
  dir: SortDir,
  locale: string
): T[] {
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  const sign = dir === 'asc' ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index, v: getValue(row) }))
    .sort((a, b) => {
      const ea = a.v === null || a.v === undefined || a.v === '';
      const eb = b.v === null || b.v === undefined || b.v === '';
      if (ea || eb) return ea === eb ? a.index - b.index : ea ? 1 : -1;
      const cmp =
        typeof a.v === 'number' && typeof b.v === 'number'
          ? a.v - b.v
          : collator.compare(String(a.v), String(b.v));
      return cmp !== 0 ? cmp * sign : a.index - b.index;
    })
    .map(({ row }) => row);
}
