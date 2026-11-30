"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface SidebarNavItemProps {
  href: string;
  icon: LucideIcon;
  label: string;
  active: boolean;
  /** Menu colapsado (solo iconos, escritorio). */
  mini: boolean;
  onClick?: () => void;
  scroll?: boolean;
  /** Contenido a la derecha del texto (Beta, punto, contador). */
  trailing?: ReactNode;
  /** Indicador sobre el icono cuando el menu esta colapsado. */
  miniBadge?: ReactNode;
}

/**
 * Fila del menu lateral. Contraido: solo el icono centrado, la seccion
 * activa resaltada y el indicador sobre el icono.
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
  miniBadge,
}: SidebarNavItemProps) {
  const link = (
    <Link
      href={href}
      scroll={scroll}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      aria-label={mini ? label : undefined}
      className={cn(
        // Taller on mobile so fingers can hit the row reliably (≥44px).
        "relative flex items-center rounded-lg text-sm font-medium transition-colors",
        mini
          ? "mx-auto h-10 w-10 justify-center"
          : "gap-3 px-3 py-2.5 lg:py-2",
        active
          ? "bg-primary/10 text-primary before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-primary"
          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
      )}
    >
      <Icon className={cn("shrink-0", mini ? "h-[18px] w-[18px]" : "h-4 w-4")} />
      {mini ? (
        miniBadge && <span className="absolute right-1.5 top-1.5">{miniBadge}</span>
      ) : (
        <>
          <span className="flex-1 truncate">{label}</span>
          {trailing}
        </>
      )}
    </Link>
  );

  // Sin tooltips: el menu contraido se despliega al pasar el mouse o con
  // Tab, asi que el nombre ya se ve (y el tooltip tapaba la pagina).
  return <li>{link}</li>;
}
