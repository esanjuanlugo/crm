"use client";

import { useCallback, useEffect, useState } from "react";
import {
  SIDEBAR_PINNED_STORAGE_KEY,
  isTypingTarget,
  parsePinnedPreference,
} from "@/lib/layout/sidebar-pin";

function readPinned(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return parsePinnedPreference(
      window.localStorage.getItem(SIDEBAR_PINNED_STORAGE_KEY),
    );
  } catch {
    // localStorage puede fallar en navegacion privada o sandbox.
    return false;
  }
}

/**
 * Menu lateral fijado (solo escritorio, >= 1024px). Sin fijar queda en
 * iconos y se despliega como capa al pasar el mouse; fijado empuja el
 * contenido. La preferencia se guarda en localStorage y Ctrl+B / Cmd+B
 * la alterna, salvo con el foco en un campo de texto.
 *
 * El shell del panel solo se pinta en el cliente (espera la sesion), asi
 * que leer localStorage en el estado inicial no causa desajuste de
 * hidratacion.
 */
export function useSidebarPinned() {
  const [pinned, setPinned] = useState<boolean>(readPinned);

  const togglePinned = useCallback(() => {
    setPinned((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_PINNED_STORAGE_KEY, String(next));
      } catch {
        // La preferencia se guarda solo si se puede.
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "b" || !(e.ctrlKey || e.metaKey)) return;
      if (e.altKey || e.shiftKey || isTypingTarget(e.target)) return;
      e.preventDefault();
      togglePinned();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePinned]);

  return { pinned, togglePinned };
}
