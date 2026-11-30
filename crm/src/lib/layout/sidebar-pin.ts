/** Clave de localStorage con la preferencia del usuario (menu fijado). */
export const SIDEBAR_PINNED_STORAGE_KEY = 'wacrm:sidebar-pinned';

/** Retraso al abrir por hover: no se abre si el mouse solo pasa de largo. */
export const SIDEBAR_HOVER_OPEN_DELAY_MS = 150;
/** Retraso al cerrar: no se cierra si el mouse sale un instante. */
export const SIDEBAR_HOVER_CLOSE_DELAY_MS = 250;

/** Por defecto el menu no esta fijado (solo iconos). */
export function parsePinnedPreference(raw: string | null): boolean {
  return raw === 'true';
}

export interface SidebarOpenSources {
  /** El usuario lo fijo: empuja el contenido. */
  pinned: boolean;
  /** Mouse encima (con retrasos). */
  hover: boolean;
  /** Foco de teclado dentro del menu. */
  focus: boolean;
  /** Abierto con un toque (pantallas tactiles). */
  touch: boolean;
}

/** El menu se muestra completo si esta fijado o desplegado por alguna via. */
export function sidebarExpanded(s: SidebarOpenSources): boolean {
  return s.pinned || s.hover || s.focus || s.touch;
}

/** Desplegado sin fijar: capa flotante por encima del contenido. */
export function sidebarOverlay(s: SidebarOpenSources): boolean {
  return !s.pinned && sidebarExpanded(s);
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
