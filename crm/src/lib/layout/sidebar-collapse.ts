/** Clave de localStorage con la preferencia del usuario (menu colapsado). */
export const SIDEBAR_COLLAPSED_STORAGE_KEY = 'wacrm:sidebar-collapsed';

/** Paginas que colapsan el menu al entrar (el tablero necesita espacio). */
export function autoCollapsesSidebar(pathname: string): boolean {
  return pathname === '/pipelines' || pathname.startsWith('/pipelines/');
}

/**
 * Estado efectivo del menu:
 * - En /pipelines: colapsado, salvo que el usuario lo haya cambiado a mano
 *   estando ahi (`override`).
 * - En las demas paginas: la preferencia guardada.
 */
export function effectiveSidebarCollapsed(
  preference: boolean,
  override: boolean | null,
  pathname: string
): boolean {
  if (autoCollapsesSidebar(pathname)) return override ?? true;
  return preference;
}

/** Ctrl+B / Cmd+B no debe dispararse mientras se escribe. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as HTMLElement).tagName !== 'string') return false;
  const el = target as HTMLElement;
  const tag = el.tagName.toLowerCase();
  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    el.isContentEditable === true
  );
}
