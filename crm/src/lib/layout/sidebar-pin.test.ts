import { describe, expect, it } from 'vitest';
import {
  isTypingTarget,
  parsePinnedPreference,
  sidebarExpanded,
  sidebarOverlay,
} from './sidebar-pin';

const closed = { pinned: false, hover: false, focus: false, touch: false };

describe('parsePinnedPreference', () => {
  it('por defecto no esta fijado', () => {
    expect(parsePinnedPreference(null)).toBe(false);
    expect(parsePinnedPreference('false')).toBe(false);
    expect(parsePinnedPreference('basura')).toBe(false);
    expect(parsePinnedPreference('true')).toBe(true);
  });
});

describe('sidebarExpanded / sidebarOverlay', () => {
  it('sin fijar ni desplegar queda contraido', () => {
    expect(sidebarExpanded(closed)).toBe(false);
    expect(sidebarOverlay(closed)).toBe(false);
  });

  it('hover, foco o toque lo despliegan como capa', () => {
    for (const k of ['hover', 'focus', 'touch'] as const) {
      const s = { ...closed, [k]: true };
      expect(sidebarExpanded(s)).toBe(true);
      expect(sidebarOverlay(s)).toBe(true);
    }
  });

  it('fijado se muestra completo empujando el contenido', () => {
    const s = { ...closed, pinned: true, hover: true };
    expect(sidebarExpanded(s)).toBe(true);
    expect(sidebarOverlay(s)).toBe(false);
  });
});

describe('isTypingTarget', () => {
  const el = (tagName: string, isContentEditable = false) =>
    ({ tagName, isContentEditable }) as unknown as EventTarget;

  it('ignora el atajo en campos de texto', () => {
    expect(isTypingTarget(el('INPUT'))).toBe(true);
    expect(isTypingTarget(el('TEXTAREA'))).toBe(true);
    expect(isTypingTarget(el('SELECT'))).toBe(true);
    expect(isTypingTarget(el('DIV', true))).toBe(true);
  });

  it('permite el atajo en el resto', () => {
    expect(isTypingTarget(el('BUTTON'))).toBe(false);
    expect(isTypingTarget(el('BODY'))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
