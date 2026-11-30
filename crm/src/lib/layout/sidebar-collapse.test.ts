import { describe, expect, it } from 'vitest';
import {
  autoCollapsesSidebar,
  effectiveSidebarCollapsed,
  isTypingTarget,
} from './sidebar-collapse';

describe('autoCollapsesSidebar', () => {
  it('solo en embudos de ventas', () => {
    expect(autoCollapsesSidebar('/pipelines')).toBe(true);
    expect(autoCollapsesSidebar('/pipelines/x')).toBe(true);
    expect(autoCollapsesSidebar('/pipelines-old')).toBe(false);
    expect(autoCollapsesSidebar('/inbox')).toBe(false);
  });
});

describe('effectiveSidebarCollapsed', () => {
  it('fuera de embudos usa la preferencia guardada', () => {
    expect(effectiveSidebarCollapsed(false, null, '/dashboard')).toBe(false);
    expect(effectiveSidebarCollapsed(true, null, '/inbox')).toBe(true);
    // Un cambio hecho en embudos no aplica en otras paginas.
    expect(effectiveSidebarCollapsed(false, true, '/contacts')).toBe(false);
  });

  it('en embudos se colapsa, salvo que el usuario lo expanda ahi', () => {
    expect(effectiveSidebarCollapsed(false, null, '/pipelines')).toBe(true);
    expect(effectiveSidebarCollapsed(false, false, '/pipelines')).toBe(false);
    expect(effectiveSidebarCollapsed(true, false, '/pipelines')).toBe(false);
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
