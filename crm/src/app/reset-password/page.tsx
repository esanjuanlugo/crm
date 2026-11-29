"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CheckCircle2, KeyRound, Link2Off, Lock } from "lucide-react";
import { useTranslations } from "next-intl";

import { createClient } from "@/lib/supabase/client";
import {
  AuthAlert,
  AuthField,
  AuthIconBadge,
  AuthShell,
  AuthSubmit,
  PasswordStrengthMeter,
} from "@/components/auth/auth-shell";
import { passwordStrength } from "@/lib/auth/password-strength";

/** Minimo de caracteres (el mismo que en el registro y en Supabase). */
const MIN_PASSWORD = 6;

type LinkState = "checking" | "valid" | "expired";

/**
 * Pantalla que abre el enlace del correo de recuperacion. Mismo marco
 * (AuthShell) que el registro y "Revisa tu correo".
 */
export default function ResetPasswordPage() {
  const t = useTranslations("ResetPassword");

  const supabase = createClient();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);
  // El enlace abre una sesion de recuperacion; sin ella, vencio o ya se uso.
  const [linkState, setLinkState] = useState<LinkState>("checking");

  useEffect(() => {
    let cancelled = false;
    // Errores que Supabase pone en el hash (#error_code=otp_expired...).
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (hash.get("error") || hash.get("error_code")) {
      setLinkState("expired");
      return;
    }
    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (!cancelled) setLinkState(session ? "valid" : "expired");
    });
    return () => {
      cancelled = true;
    };
    // supabase se crea en cada render; solo se revisa al abrir la pagina.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const strength = passwordStrength(password);
  const passwordValid = password.length >= MIN_PASSWORD;
  const matches = confirm.length > 0 && confirm === password;
  const confirmError =
    confirmTouched && confirm.length > 0 && confirm !== password
      ? t("passwordMismatch")
      : null;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setError(null);

    if (password.length < MIN_PASSWORD) {
      setError(
        t("passwordTooShort", {
          min: MIN_PASSWORD,
        }),
      );
      return;
    }

    if (password !== confirm) {
      setConfirmTouched(true);
      return;
    }

    setSaving(true);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        setLinkState("expired");
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        setError(updateError.message);
        return;
      }

      setPassword("");
      setConfirm("");
      setSuccess(true);

      toast.success(t("successToast"));
    } catch {
      setError(t("error"));
    } finally {
      setSaving(false);
    }
  };

  // ---- Exito ----
  if (success) {
    return (
      <AuthShell className="text-center">
        <AuthIconBadge icon={CheckCircle2} tone="success" />
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {t("successTitle")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("successDescription")}
        </p>
        {/* Recarga completa para que el middleware vea la sesion nueva. */}
        <a
          href="/dashboard"
          className="mt-8 flex h-11 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90"
        >
          {t("goToDashboard")}
        </a>
      </AuthShell>
    );
  }

  // ---- Enlace vencido o invalido ----
  if (linkState === "expired") {
    return (
      <AuthShell className="text-center">
        <AuthIconBadge icon={Link2Off} tone="danger" />
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {t("expiredTitle")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("expiredDescription")}
        </p>
        <Link
          href="/forgot-password"
          className="mt-8 flex h-11 w-full items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90"
        >
          {t("requestNewLink")}
        </Link>
        <Link
          href="/login"
          className="mt-4 inline-block text-sm text-muted-foreground transition hover:text-foreground"
        >
          {t("backToSignIn")}
        </Link>
      </AuthShell>
    );
  }

  // ---- Formulario ----
  return (
    <AuthShell>
      <div className="text-center">
        <AuthIconBadge icon={KeyRound} />
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("description")}</p>
      </div>

      {linkState === "checking" ? (
        <p className="mt-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <span
            aria-hidden
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
          {t("checking")}
        </p>
      ) : (
        <form onSubmit={onSubmit} noValidate className="mt-6 flex flex-col gap-4">
          {error && <AuthAlert>{error}</AuthAlert>}

          <AuthField
            id="new-password"
            label={t("password")}
            icon={Lock}
            type="password"
            value={password}
            onChange={setPassword}
            placeholder={t("passwordPlaceholder")}
            autoComplete="new-password"
            required
          >
            <PasswordStrengthMeter strength={strength} minLength={MIN_PASSWORD} />
          </AuthField>

          <AuthField
            id="confirm-password"
            label={t("confirmPassword")}
            icon={Lock}
            type="password"
            value={confirm}
            onChange={(v) => {
              setConfirm(v);
              // Avisar en cuanto la confirmacion ya es tan larga como la clave.
              if (v.length >= password.length) setConfirmTouched(true);
            }}
            onBlur={() => setConfirmTouched(true)}
            placeholder={t("confirmPasswordPlaceholder")}
            autoComplete="new-password"
            required
            error={confirmError}
            valid={matches && passwordValid}
          />

          <AuthSubmit
            loading={saving}
            disabled={!passwordValid || !matches}
            loadingText={t("updating")}
          >
            {t("updatePassword")}
          </AuthSubmit>
        </form>
      )}
    </AuthShell>
  );
}
