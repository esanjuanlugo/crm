"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Lock, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  AuthAlert,
  AuthField,
  AuthHeading,
  AuthShell,
  AuthSubmit,
} from "@/components/auth/auth-shell";

// ---------------------------------------------------------------------------
// Inicio de sesion: mismo marco (AuthShell) que el registro, la
// recuperacion de contrasena y "Revisa tu correo".
// Logica: Supabase password sign-in, token de invitacion y redireccion
// con recarga completa.
// ---------------------------------------------------------------------------

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}

function LoginInner() {
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get("invite");
  const t = useTranslations("LoginPage");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(searchParams.get("error"));
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    // Full-page navigation so the middleware sees the fresh auth
    // cookies (same reasoning as the classic /login page).
    const destination = inviteToken
      ? `/join/${encodeURIComponent(inviteToken)}`
      : "/dashboard";
    window.location.href = destination;
  };

  return (
    <AuthShell>
      <AuthHeading
        title={inviteToken ? t("titleAccept") : t("titleWelcome")}
        description={inviteToken ? t("descAccept") : t("descWelcome")}
      />

      <form onSubmit={handleLogin} className="flex flex-col gap-4">
        {error && <AuthAlert>{error}</AuthAlert>}

        <AuthField
          id="email"
          label={t("emailLabel")}
          icon={Mail}
          type="email"
          value={email}
          onChange={setEmail}
          placeholder={t("emailPlaceholder")}
          autoComplete="email"
          required
        />

        <AuthField
          id="password"
          label={t("passwordLabel")}
          icon={Lock}
          type="password"
          value={password}
          onChange={setPassword}
          placeholder={t("passwordPlaceholder")}
          autoComplete="current-password"
          required
          labelAside={
            <Link
              href="/forgot-password"
              className="text-sm text-primary transition hover:text-primary/80"
            >
              {t("forgotPassword")}
            </Link>
          }
        />

        <AuthSubmit loading={loading} loadingText={t("signingIn")}>
          {t("signIn")}
        </AuthSubmit>
      </form>

      <p className="mt-6 border-t border-border/60 pt-6 text-center text-sm text-muted-foreground">
        {t("noAccount")}{" "}
        <Link
          href={
            inviteToken
              ? `/signup?invite=${encodeURIComponent(inviteToken)}`
              : "/signup"
          }
          className="font-medium text-primary transition hover:text-primary/80"
        >
          {t("createAccount")}
        </Link>
      </p>
    </AuthShell>
  );
}
