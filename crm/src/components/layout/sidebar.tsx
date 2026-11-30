"use client";

import { ChatwiseMark } from "@/components/brand/chatwise-logo";
import { SettingsNavLinks } from "@/components/layout/settings-nav-links";
import {
  SIDEBAR_ICON_COL,
  SidebarNavItem,
  sidebarTextFade,
} from "@/components/layout/sidebar-nav-item";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useSidebarPeek } from "@/hooks/use-sidebar-peek";
import { sidebarExpanded, sidebarOverlay } from "@/lib/layout/sidebar-pin";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useTotalUnread } from "@/hooks/use-total-unread";
import { useUnreadNotifications } from "@/hooks/use-unread-notifications";
import {
  Bot,
  Crown,
  GitBranch,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Pin,
  PinOff,
  Radio,
  Shield,
  User,
  UserCog,
  Users,
  UsersRound,
  X,
  Zap,
} from "lucide-react";
import type { AccountRole } from "@/lib/auth/roles";

// Per-role chip metadata used in the sidebar's account strip + the
// Members tab roster. Keeping this near both consumers in a single
// place avoids drift between the two surfaces — when a designer
// wants to recolour "agent" rows, this is the one diff.
const ROLE_CHIP: Record<
  AccountRole,
  { icon: typeof Crown; labelKey: string; className: string }
> = {
  owner: {
    icon: Crown,
    labelKey: "roleOwner",
    // Amber: scarce, immutable, "the boss" — gets visual emphasis.
    className:
      "border-amber-500/40 bg-amber-500/10 text-amber-300",
  },
  admin: {
    icon: Shield,
    labelKey: "roleAdmin",
    // Primary-tinted: significant but not as scarce as owner.
    className:
      "border-primary/40 bg-primary/10 text-primary",
  },
  agent: {
    icon: UserCog,
    labelKey: "roleAgent",
    // Neutral slate: the operational default.
    className:
      "border-border bg-muted text-foreground",
  },
  viewer: {
    icon: User,
    labelKey: "roleViewer",
    // Muted slate: read-only role; visually quieter than agent.
    className:
      "border-border bg-card text-muted-foreground",
  },
};
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface NavItem {
  href: string;
  labelKey: string;
  icon: typeof LayoutDashboard;
  /**
   * When true, the nav row renders a small "Beta" chip after the label.
   * Purely informational — doesn't affect routing or access.
   */
  beta?: boolean;
}

const navItems: NavItem[] = [
  { href: "/dashboard", labelKey: "dashboard", icon: LayoutDashboard },
  { href: "/inbox", labelKey: "inbox", icon: MessageSquare },
  { href: "/contacts", labelKey: "contacts", icon: Users },
  { href: "/pipelines", labelKey: "pipelines", icon: GitBranch },
  { href: "/broadcasts", labelKey: "broadcasts", icon: Radio },
  { href: "/automations", labelKey: "automations", icon: Zap },
  { href: "/agents", labelKey: "aiAgents", icon: Bot },
];

interface SidebarProps {
  /** Controlled on mobile by the Header's hamburger button. Ignored on lg+. */
  open?: boolean;
  onClose?: () => void;
  /**
   * Escritorio (>= 1024px): fijado, el menu completo empuja el contenido.
   * Sin fijar queda en iconos y se despliega como capa (hover, Tab, toque).
   */
  pinned?: boolean;
  onTogglePinned?: () => void;
}

import { useTranslations } from "next-intl";

export function Sidebar({
  open = false,
  onClose,
  pinned = false,
  onTogglePinned,
}: SidebarProps) {
  const t = useTranslations("Sidebar");
  const tSettings = useTranslations("Settings");
  const pathname = usePathname();
  const { profile, profileLoading, account, accountRole, signOut } = useAuth();
  const totalUnread = useTotalUnread();
  const unreadNotifications = useUnreadNotifications();
  // El modo contraido solo existe en escritorio; en celular y tablet
  // vertical el menu sigue siendo el drawer de siempre.
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const peek = useSidebarPeek(isDesktop && !pinned, pathname);
  const openSources = {
    pinned,
    hover: peek.hover,
    focus: peek.focus,
    touch: peek.touch,
  };
  const mini = isDesktop && !sidebarExpanded(openSources);
  // Desplegado sin fijar: capa flotante que no mueve la pagina.
  const overlay = isDesktop && sidebarOverlay(openSources);
  const isMac =
    typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  const pinLabel = pinned ? t("unpinMenu") : t("pinMenu");
  const shortcut = isMac ? "⌘B" : "Ctrl+B";
  // Only surface the account-name strip when it actually carries
  // information. A solo user's personal account is named after them
  // (the 017 signup trigger seeds it from `full_name`), so showing it
  // here would just duplicate the user name in the footer below. Once
  // the account is renamed or the user joins a shared account, the
  // name diverges and the strip becomes meaningful — that's the signal
  // we gate on. Wait for the profile fetch to settle first, otherwise
  // the strip flashes in once the row resolves (a layout jump).
  const showAccountStrip =
    !profileLoading &&
    !!account?.name &&
    account.name !== profile?.full_name;

  // Close the drawer when route changes — users opened it to navigate,
  // so once they pick a destination the drawer should get out of the way.
  useEffect(() => {
    onClose?.();
    // Only pathname drives this — onClose identity doesn't need to re-run it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Lock body scroll and allow Escape to close while the drawer is open on
  // mobile. No-ops on desktop because the sidebar isn't positioned there.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    // Escritorio: este contenedor reserva el ancho en la fila (64px, o el
    // menu completo si esta fijado); el menu va encima, posicionado.
    <div
      className={cn(
        "shrink-0 lg:relative lg:transition-[width] lg:duration-200 lg:ease-out",
        pinned ? "lg:w-60" : "lg:w-16",
      )}
    >
      {/* Backdrop — only exists on mobile and only when open. Clicking
          it closes the drawer. Hidden from lg+ since the sidebar is
          part of the main flex row there. */}
      <button
        type="button"
        aria-label={t("closeMenu")}
        onClick={onClose}
        className={cn(
          "fixed inset-0 z-30 bg-background/70 backdrop-blur-sm transition-opacity lg:hidden",
          open
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0",
        )}
      />

      <aside
        ref={peek.ref}
        {...(isDesktop && !pinned ? peek.handlers : {})}
        className={cn(
          // Mobile: fixed drawer that slides in from the left.
          "fixed inset-y-0 left-0 z-40 flex h-full w-64 flex-col border-r border-border bg-gradient-to-b from-card to-background",
          "transition-transform duration-200 ease-out will-change-transform",
          open ? "translate-x-0" : "-translate-x-full",
          // Desktop: always visible — reset the mobile framing. Contraido:
          // 64px; desplegado por hover/foco/toque: capa solida con sombra
          // encima del contenido. El ancho cambia con una transicion.
          "lg:absolute lg:translate-x-0 lg:overflow-x-hidden lg:bg-card lg:bg-none lg:transition-[width,box-shadow] lg:duration-200 lg:ease-out",
          mini ? "lg:w-16" : "lg:w-60",
          overlay ? "lg:z-40 lg:shadow-2xl lg:shadow-black/30" : "lg:z-30",
        )}
        aria-label="Primary"
      >
        {/* Logo row. On mobile we put a close button here; on desktop the
            close button is hidden since the sidebar is always-visible. */}
        {/* Mismo padding en ambos estados: el icono del logo (32px con
            px-4) queda centrado en la barra de 64px y no se mueve; el
            texto "Chatwise" solo aparece con fade. */}
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5">
            <ChatwiseMark className="h-8 w-8 shrink-0" />
            <span
              className={cn(
                "text-sm font-semibold leading-none tracking-wide text-foreground",
                sidebarTextFade(mini),
              )}
            >
              Chat<span className="text-primary">wise</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("closeMenu")}
            className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Main navigation */}
        {/* px-2 fijo: con la columna de icono de 48px, los iconos quedan
            centrados en 64px y en el mismo lugar al desplegar. */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-5">
          <ul className="flex flex-col gap-0.5">
            {navItems.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));

              const showUnreadDot =
                item.href === "/inbox" && totalUnread > 0 && !isActive;

              // Unlike the inbox dot, the notifications count stays visible
              // even while the page is active — it reflects unread state
              // (cleared by marking notifications read), not "currently
              // viewing this section".
              const showNotificationBadge =
                item.href === "/notifications" && unreadNotifications > 0;

              const unreadDot = (
                <span
                  aria-label={t("unreadConversations", { count: totalUnread })}
                  className="relative flex h-2 w-2"
                >
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                </span>
              );
              const notificationBadge = (
                <span
                  aria-label={t("unreadNotifications", { count: unreadNotifications })}
                  className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground"
                >
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              );

              return (
                <SidebarNavItem
                  key={item.href}
                  href={item.href}
                  icon={item.icon}
                  label={t(item.labelKey as string)}
                  active={isActive}
                  mini={mini}
                  trailing={
                    <>
                      {item.beta && (
                        <span
                          aria-label={t("beta")}
                          className="rounded-full border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-300"
                        >
                          {t("beta")}
                        </span>
                      )}
                      {showNotificationBadge && notificationBadge}
                    </>
                  }
                  // El punto de no leidos va siempre sobre el icono: misma
                  // posicion contraido y desplegado.
                  iconBadge={showUnreadDot ? unreadDot : null}
                  miniBadge={
                    showNotificationBadge ? (
                      <span className="block h-2 w-2 rounded-full bg-primary" />
                    ) : null
                  }
                />
              );
            })}
            {/* Grupo: misma altura en ambos estados; contraido se ve la
                linea y desplegado el titulo, con fade cruzado. */}
            <li className="relative mt-3 h-8">
              <span
                aria-hidden
                className={cn(
                  "absolute inset-x-3 top-1/2 h-px bg-border transition-opacity duration-150",
                  mini ? "opacity-100 delay-100" : "opacity-0",
                )}
              />
              <span
                className={cn(
                  "absolute inset-y-0 left-3 flex items-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60",
                  sidebarTextFade(mini),
                )}
              >
                {tSettings("pageTitle")}
              </span>
            </li>
            <SettingsNavLinks onNavigate={onClose} mini={mini} />
          </ul>
        </nav>

        {/* Fijar / desfijar (solo escritorio, visible con el menu
            desplegado). Atajo: Ctrl+B / Cmd+B. */}
        {/* Siempre montado y con la misma altura (no empuja nada); contraido
            solo se oculta con opacidad. */}
        {onTogglePinned && (
          <div className="hidden shrink-0 border-t border-border px-2 py-2 lg:block">
            <button
              type="button"
              onClick={onTogglePinned}
              aria-pressed={pinned}
              aria-hidden={mini || undefined}
              tabIndex={mini ? -1 : undefined}
              aria-keyshortcuts={isMac ? "Meta+B" : "Control+B"}
              className={cn(
                "flex h-10 w-full items-center overflow-hidden rounded-lg text-sm font-medium text-muted-foreground transition-[opacity,color,background-color] duration-150 hover:bg-muted/60 hover:text-foreground",
                mini ? "pointer-events-none opacity-0" : "opacity-100 delay-100",
              )}
            >
              <span className={SIDEBAR_ICON_COL}>
                {pinned ? (
                  <PinOff aria-hidden className="h-5 w-5" />
                ) : (
                  <Pin aria-hidden className="h-5 w-5" />
                )}
              </span>
              <span className={cn("flex min-w-0 flex-1 items-center gap-2 pr-3", sidebarTextFade(mini))}>
                <span className="min-w-0 flex-1 truncate text-left">{pinLabel}</span>
                <kbd className="rounded border border-border px-1.5 py-0.5 font-sans text-[10px] text-muted-foreground/80">
                  {shortcut}
                </kbd>
              </span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
