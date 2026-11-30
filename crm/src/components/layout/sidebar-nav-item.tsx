"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Texto que aparece al desplegar el menu. Solo cambian la opacidad y el
 * ancho maximo (nunca el layout); al abrir entra con un pequeno retraso
 * para que no se vea cortado mientras el menu se ensancha.
 */
export function sidebarTextFade(mini: boolean) {
  return cn(
    "whitespace-nowrap transition-[opacity,max-width] duration-150 ease-out",
    mini ? "pointer-events-none max-w-0 opacity-0 delay-0" : "max-w-48 opacity-100 delay-100",
  );
}

/**
 * Columna fija del icono: 48px de ancho (con el px-2 del menu queda
 * centrada en la barra de 64px) y 40px de alto, igual en ambos estados.
 */
export const SIDEBAR_ICON_COL = "relative flex h-10 w-12 shrink-0 items-center justify-center";

interface SidebarNavItemProps {
  href: string;
  icon: LucideIcon;
  label: string;
  active: boolean;
  /** Menu contraido (solo iconos, escritorio). */
  mini: boolean;
  onClick?: () => void;
  scroll?: boolean;
  /** Contenido a la derecha del texto (Beta, contador); aparece con el texto. */
  trailing?: ReactNode;
  /** Indicador sobre el icono, siempre en el mismo lugar (no leidos). */
  iconBadge?: ReactNode;
  /** Indicador sobre el icono solo con el menu contraido. */
  miniBadge?: ReactNode;
}

/**
 * Fila del menu lateral. Misma altura, padding y tamano de icono en ambos
 * estados: al desplegar, el icono no se mueve y solo aparece el texto.
 */
export function SidebarNavItem({
  href,
  icon: Icon,
  label,
  active,
  mini,
  onClick,
  scroll,
  trailing,
  iconBadge,
  miniBadge,
}: SidebarNavItemProps) {
  return (
    <li>
      <Link
        href={href}
        scroll={scroll}
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex h-10 w-full items-center overflow-hidden rounded-lg text-sm font-medium transition-colors",
          active
            ? "bg-primary/10 text-primary before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-primary"
            : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
        )}
      >
        <span className={SIDEBAR_ICON_COL}>
          <Icon aria-hidden className="h-5 w-5" />
          {iconBadge && <span className="absolute right-2.5 top-2">{iconBadge}</span>}
          {miniBadge && (
            <span
              className={cn(
                "absolute right-2.5 top-2 transition-opacity duration-150",
                mini ? "opacity-100" : "opacity-0",
              )}
            >
              {miniBadge}
            </span>
          )}
        </span>
        <span className={cn("flex min-w-0 flex-1 items-center gap-2 pr-3", sidebarTextFade(mini))}>
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {trailing}
        </span>
      </Link>
    </li>
  );
}
