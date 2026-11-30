"use client";

import { useCallback, useEffect, useState } from "react";
import {
  SIDEBAR_COLLAPSED_STORAGE_KEY,
  autoCollapsesSidebar,
  effectiveSidebarCollapsed,
  isTypingTarget,
} from "@/lib/layout/sidebar-collapse";

function readPreference(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === "true";
  } catch {
    // localStorage puede fallar en navegacion privada o sandbox.
    return false;
  }
}

/**
 * Menu lateral colapsado (solo escritorio, >= 1024px):
 * - La preferencia del usuario se guarda en localStorage.
 * - En /pipelines se colapsa solo; si el usuario lo cambia ahi, se respeta
 *   mientras siga en esa pagina y no toca la preferencia guardada.
 * - Ctrl+B / Cmd+B alterna, salvo con el foco en un campo de texto.
 *
 * El shell del panel solo se pinta en el cliente (espera la sesion), asi
 * que leer localStorage en el estado inicial no causa desajuste de
 * hidratacion.
 */
export function useSidebarCollapsed(pathname: string) {
  const [preference, setPreference] = useState<boolean>(readPreference);
  // Cambio manual hecho en /pipelines (null = usar el auto-colapso).
  const [override, setOverride] = useState<boolean | null>(null);

  const onAutoPage = autoCollapsesSidebar(pathname);
  // Al salir de /pipelines se vuelve a la preferencia guardada.
  if (!onAutoPage && override !== null) setOverride(null);

  const collapsed = effectiveSidebarCollapsed(preference, override, pathname);

  const toggle = useCallback(() => {
    if (onAutoPage) {
      setOverride(!collapsed);
      return;
    }
    const next = !preference;
    setPreference(next);
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next));
    } catch {
      // La preferencia se guarda solo si se puede.
    }
  }, [onAutoPage, collapsed, preference]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "b" || !(e.ctrlKey || e.metaKey)) return;
      if (e.altKey || e.shiftKey || isTypingTarget(e.target)) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  return { collapsed, toggle };
}
