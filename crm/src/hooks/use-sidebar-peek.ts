"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  FocusEvent as ReactFocusEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import {
  SIDEBAR_HOVER_CLOSE_DELAY_MS,
  SIDEBAR_HOVER_OPEN_DELAY_MS,
} from "@/lib/layout/sidebar-pin";

/**
 * Despliegue temporal del menu contraido (escritorio):
 * - Mouse: se abre a los 150ms y se cierra 250ms despues de salir.
 * - Teclado: se abre con foco visible dentro (Tab) y se cierra al salir.
 * - Tactil: el primer toque en el menu contraido lo despliega (sin navegar)
 *   y un toque fuera lo cierra; tambien se cierra al cambiar de pagina.
 */
export function useSidebarPeek(enabled: boolean, pathname: string) {
  const ref = useRef<HTMLElement>(null);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [touch, setTouch] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPointer = useRef<string>("mouse");

  const clearTimer = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  // Tocar un enlace navega: el menu desplegado por toque se recoge.
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setTouch(false);
  }

  // Un toque fuera del menu lo cierra.
  useEffect(() => {
    if (!touch) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setTouch(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [touch]);

  const onPointerEnter = useCallback(
    (e: ReactPointerEvent) => {
      lastPointer.current = e.pointerType;
      if (e.pointerType !== "mouse") return;
      clearTimer();
      timer.current = setTimeout(() => setHover(true), SIDEBAR_HOVER_OPEN_DELAY_MS);
    },
    [clearTimer],
  );

  const onPointerLeave = useCallback(
    (e: ReactPointerEvent) => {
      if (e.pointerType !== "mouse") return;
      clearTimer();
      timer.current = setTimeout(() => setHover(false), SIDEBAR_HOVER_CLOSE_DELAY_MS);
    },
    [clearTimer],
  );

  const onPointerDown = useCallback((e: ReactPointerEvent) => {
    lastPointer.current = e.pointerType;
  }, []);

  const expandedByPeek = hover || focus || touch;

  // Tactil sin hover: el primer toque solo despliega el menu.
  const onClickCapture = useCallback(
    (e: ReactMouseEvent) => {
      if (!enabled || expandedByPeek || lastPointer.current !== "touch") return;
      e.preventDefault();
      e.stopPropagation();
      setTouch(true);
    },
    [enabled, expandedByPeek],
  );

  const onFocus = useCallback((e: ReactFocusEvent) => {
    let visible = false;
    try {
      visible = (e.target as HTMLElement).matches(":focus-visible");
    } catch {
      visible = false;
    }
    if (visible) setFocus(true);
  }, []);

  const onBlur = useCallback((e: ReactFocusEvent) => {
    if (!ref.current?.contains(e.relatedTarget as Node | null)) setFocus(false);
  }, []);

  return {
    ref,
    hover,
    focus,
    touch,
    handlers: {
      onPointerEnter,
      onPointerLeave,
      onPointerDown,
      onClickCapture,
      onFocus,
      onBlur,
    },
  };
}
