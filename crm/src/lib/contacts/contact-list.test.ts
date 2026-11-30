import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SORT,
  avatarColor,
  isSortableColumn,
  nextHeaderSort,
  parseStoredSort,
  presetForSort,
  rpcSortParams,
  contactInitials,
  formatCustomValue,
  formatMexicanPhone,
  pageRange,
  parseDensity,
  parsePageSize,
  parseStoredColumns,
  parseView,
  relativeTimeLabel,
  resolveVisibleColumns,
  sortRows,
  summarizeOpenDeals,
} from './contact-list';

const fields = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];

describe('resolveVisibleColumns', () => {
  it('por defecto: fijas principales y los primeros 3 campos', () => {
    expect(resolveVisibleColumns(null, fields)).toEqual([
      'phone',
      'email',
      'tags',
      'deals',
      'lastActivity',
      'custom:a',
      'custom:b',
      'custom:c',
    ]);
  });

  it('respeta lo guardado, en orden fijo y sin campos borrados', () => {
    expect(
      resolveVisibleColumns(['custom:d', 'createdAt', 'custom:zzz', 'phone'], fields)
    ).toEqual(['phone', 'createdAt', 'custom:d']);
  });
});

describe('preferencias guardadas', () => {
  it('ignora valores invalidos', () => {
    expect(parseStoredColumns(null)).toBeNull();
    expect(parseStoredColumns('{oops')).toBeNull();
    expect(parseStoredColumns('[1,2]')).toBeNull();
    expect(parseStoredColumns('["phone"]')).toEqual(['phone']);
    expect(parseView('cards')).toBe('cards');
    expect(parseView('otra')).toBe('table');
    expect(parseDensity('compact')).toBe('compact');
    expect(parseDensity(null)).toBe('comfortable');
    expect(parsePageSize('50')).toBe(50);
    expect(parsePageSize('7')).toBe(25);
  });
});

describe('formatMexicanPhone', () => {
  it('formatea numeros de Mexico', () => {
    expect(formatMexicanPhone('+525555509414')).toBe('+52 55 5550 9414');
    expect(formatMexicanPhone('5215555509414')).toBe('+52 55 5550 9414');
    expect(formatMexicanPhone('52 222 123 4567')).toBe('+52 222 123 4567');
  });

  it('deja igual otros paises o formatos', () => {
    expect(formatMexicanPhone('+14155550100')).toBe('+14155550100');
    expect(formatMexicanPhone('123')).toBe('123');
    expect(formatMexicanPhone(null)).toBe('');
  });
});

describe('avatar', () => {
  it('iniciales y color estable', () => {
    expect(contactInitials('Ana María López')).toBe('AL');
    expect(contactInitials('carlos')).toBe('C');
    expect(contactInitials('  ')).toBe('#');
    expect(avatarColor('abc')).toBe(avatarColor('abc'));
    expect(avatarColor('abc')).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('formatCustomValue', () => {
  it('formatea segun el tipo', () => {
    expect(formatCustomValue('text', '', 'es-419')).toEqual({ kind: 'empty' });
    expect(formatCustomValue('boolean', 'sí', 'es-419')).toEqual({ kind: 'boolean', value: true });
    expect(formatCustomValue('boolean', 'false', 'es-419')).toEqual({ kind: 'boolean', value: false });
    expect(formatCustomValue('number', '12500', 'en-US')).toEqual({ kind: 'number', text: '12,500' });
    expect(formatCustomValue('select', 'VIP', 'es-419')).toEqual({ kind: 'select', text: 'VIP' });
    const date = formatCustomValue('date', '2026-11-30', 'en-US');
    expect(date).toEqual({ kind: 'date', text: 'Nov 30, 2026' });
  });

  it('enlaces, aunque el campo sea de texto', () => {
    expect(formatCustomValue('url', 'https://ejemplo.mx/a', 'es-419')).toEqual({
      kind: 'url',
      text: 'ejemplo.mx/a',
      href: 'https://ejemplo.mx/a',
    });
    expect(formatCustomValue('text', 'www.ejemplo.mx', 'es-419')).toMatchObject({
      kind: 'url',
      href: 'https://www.ejemplo.mx',
    });
  });

  it('si el valor no encaja con el tipo, es texto', () => {
    expect(formatCustomValue('number', 'mucho', 'es-419')).toEqual({ kind: 'text', text: 'mucho' });
    expect(formatCustomValue('date', 'pronto', 'es-419')).toEqual({ kind: 'text', text: 'pronto' });
  });
});

describe('summarizeOpenDeals', () => {
  it('cuenta las abiertas, suma el monto y usa la etapa mas avanzada', () => {
    const s = summarizeOpenDeals([
      { value: 5000, status: 'open', stage: { color: '#111111', kind: 'open', position: 1 } },
      { value: 6000, status: 'open', stage: { color: '#222222', kind: 'open', position: 3 } },
      { value: 9000, status: 'won', stage: { color: '#333333', kind: 'won', position: 9 } },
    ]);
    expect(s).toEqual({ count: 2, total: 11000, color: '#222222' });
  });

  it('sin abiertas no hay resumen', () => {
    expect(summarizeOpenDeals([])).toBeNull();
    expect(summarizeOpenDeals([{ value: 1, status: 'lost' }])).toBeNull();
  });
});

describe('relativeTimeLabel', () => {
  const now = Date.UTC(2026, 10, 30, 12, 0, 0);
  it('usa unidades cortas', () => {
    expect(relativeTimeLabel(new Date(now - 3 * 3600_000).toISOString(), 'en-US', now)).toBe('3 hr. ago');
    expect(relativeTimeLabel(null, 'en-US', now)).toBeNull();
    expect(relativeTimeLabel('nope', 'en-US', now)).toBeNull();
  });
});

describe('pageRange', () => {
  it('rango de la pagina', () => {
    expect(pageRange(0, 25, 108)).toEqual({ start: 1, end: 25 });
    expect(pageRange(4, 25, 108)).toEqual({ start: 101, end: 108 });
    expect(pageRange(0, 25, 0)).toEqual({ start: 0, end: 0 });
  });
});

describe('sortRows', () => {
  const rows = [{ v: 'b' }, { v: '' }, { v: 'a' }, { v: 'C' }];
  it('ordena y deja los vacios al final', () => {
    expect(sortRows(rows, (r) => r.v, 'asc', 'es').map((r) => r.v)).toEqual(['a', 'b', 'C', '']);
    expect(sortRows(rows, (r) => r.v, 'desc', 'es').map((r) => r.v)).toEqual(['C', 'b', 'a', '']);
  });

  it('numeros', () => {
    const nums = [{ v: 10 }, { v: null }, { v: 2 }];
    expect(sortRows(nums, (r) => r.v, 'asc', 'es').map((r) => r.v)).toEqual([2, 10, null]);
  });
});

describe('orden de la lista', () => {
  it('por defecto: Mas recientes; ignora valores guardados invalidos', () => {
    expect(DEFAULT_SORT).toEqual({ key: 'createdAt', dir: 'desc' });
    expect(parseStoredSort(null)).toEqual(DEFAULT_SORT);
    expect(parseStoredSort('nope')).toEqual(DEFAULT_SORT);
    expect(parseStoredSort('{"key":"tags","dir":"asc"}')).toEqual(DEFAULT_SORT);
    expect(parseStoredSort('{"key":"name","dir":"up"}')).toEqual(DEFAULT_SORT);
    expect(parseStoredSort('{"key":"dealsValue","dir":"desc"}')).toEqual({ key: 'dealsValue', dir: 'desc' });
    expect(parseStoredSort('{"key":"custom:f1","dir":"asc"}')).toEqual({ key: 'custom:f1', dir: 'asc' });
  });

  it('encabezado: ascendente -> descendente -> sin orden', () => {
    let s = nextHeaderSort(DEFAULT_SORT, 'name');
    expect(s).toEqual({ key: 'name', dir: 'asc' });
    s = nextHeaderSort(s, 'name');
    expect(s).toEqual({ key: 'name', dir: 'desc' });
    expect(nextHeaderSort(s, 'name')).toEqual(DEFAULT_SORT);
    // "Creado" sin orden ya es descendente: alterna.
    expect(nextHeaderSort(DEFAULT_SORT, 'createdAt')).toEqual({ key: 'createdAt', dir: 'asc' });
  });

  it('selector sincronizado con la tabla', () => {
    expect(presetForSort(DEFAULT_SORT)).toBe('newest');
    expect(presetForSort({ key: 'name', dir: 'desc' })).toBe('nameDesc');
    expect(presetForSort({ key: 'dealsValue', dir: 'desc' })).toBe('highestValue');
    expect(presetForSort({ key: 'phone', dir: 'asc' })).toBeNull();
  });

  it('parametros para list_contacts', () => {
    expect(rpcSortParams({ key: 'deals', dir: 'desc' })).toEqual({ p_sort: 'deals_count', p_desc: true, p_custom_field_id: null });
    expect(rpcSortParams({ key: 'lastActivity', dir: 'asc' })).toEqual({ p_sort: 'last_activity', p_desc: false, p_custom_field_id: null });
    expect(rpcSortParams({ key: 'custom:abc', dir: 'asc' })).toEqual({ p_sort: 'custom', p_desc: false, p_custom_field_id: 'abc' });
  });

  it('columnas ordenables', () => {
    expect(isSortableColumn('phone')).toBe(true);
    expect(isSortableColumn('custom:x')).toBe(true);
    expect(isSortableColumn('tags')).toBe(false);
  });
});
