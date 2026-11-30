"use client";

import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { SidebarNavItem } from "@/components/layout/sidebar-nav-item";
import {
  SECTION_META,
  resolveSection,
  type SettingsSection,
} from "@/components/settings/settings-sections";

/**
 * Secciones que antes vivian dentro de "Configuracion" y ahora son
 * items del menu principal. La URL (?tab=) sigue siendo la fuente de
 * verdad; Perfil y Seguridad se abren desde el menu de la cuenta.
 */
const NAV_SECTIONS: SettingsSection[] = [
  "whatsapp",
  "templates",
  "quick-replies",
  "crm",
  "members",
];

function Items({
  active,
  onNavigate,
  mini = false,
}: {
  active: SettingsSection | null;
  onNavigate?: () => void;
  mini?: boolean;
}) {
  const t = useTranslations("Settings");
  return (
    <>
      {NAV_SECTIONS.map((s) => {
        return (
          <SidebarNavItem
            key={s}
            href={`/settings?tab=${s}`}
            scroll={false}
            onClick={onNavigate}
            icon={SECTION_META[s].icon}
            label={t(`sections.${s}`)}
            active={s === active}
            mini={mini}
          />
        );
      })}
    </>
  );
}

function ActiveItems({
  onNavigate,
  mini,
}: {
  onNavigate?: () => void;
  mini?: boolean;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const active = pathname.startsWith("/settings")
    ? resolveSection(searchParams.get("tab"))
    : null;
  return <Items active={active} onNavigate={onNavigate} mini={mini} />;
}

export function SettingsNavLinks({
  onNavigate,
  mini = false,
}: {
  onNavigate?: () => void;
  /** Menu colapsado: solo iconos con tooltip. */
  mini?: boolean;
}) {
  return (
    <Suspense fallback={<Items active={null} onNavigate={onNavigate} mini={mini} />}>
      <ActiveItems onNavigate={onNavigate} mini={mini} />
    </Suspense>
  );
}
