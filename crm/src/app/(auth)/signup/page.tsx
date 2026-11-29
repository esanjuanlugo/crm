"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { Lock, Mail, UserRound } from "lucide-react";
import { CheckEmailCard } from "@/components/auth/check-email-card";
import {
  AuthAlert,
  AuthField,
  AuthHeading,
  AuthShell,
  AuthSubmit,
} from "@/components/auth/auth-shell";
import { isValidEmail, passwordStrength } from "@/lib/auth/password-strength";
import { cn } from "@/lib/utils";

/** Minimo de caracteres de la contrasena (Supabase usa 6 por defecto). */
const MIN_PASSWORD = 6;

// `useSearchParams` hace que el componente salga del prerenderizado estático
// a menos que esté envuelto en Suspense — mismo patrón que /login.
export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupPageInner />
    </Suspense>
  );
}

function SignupPageInner() {
  const t = useTranslations("Signup");
  const tf = useTranslations("AuthForm");
  const searchParams = useSearchParams();

  // Cuando el usuario llega aquí desde `/ join / <token>`, conservamos
  // el token de invitación en la URL para que sobreviva al proceso
  // de registro → verificación por correo → redirección.
  // `emailRedirectTo` apunta nuevamente a /join/<token> para que,
  // después de verificar el correo, el usuario pueda aceptar la invitación
  // en lugar de ser enviado al /dashboard.
  const inviteToken = searchParams.get("invite");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  // Validacion en linea: cada error aparece al salir del campo o al enviar.
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const supabase = createClient();

  const show = (field: string) => submitted || touched[field];
  const touch = (field: string) => () =>
    setTouched((prev) => ({ ...prev, [field]: true }));

  const emailError =
    show("email") && !isValidEmail(email) ? tf("emailInvalid") : null;
  const passwordError =
    show("password") && password.length < MIN_PASSWORD
      ? t("passwordTooShort", { min: MIN_PASSWORD })
      : null;
  const confirmError =
    show("confirmPassword") && confirmPassword !== password
      ? t("passwordMismatch")
      : null;
  const passwordsMatch =
    confirmPassword.length > 0 &&
    confirmPassword === password &&
    password.length >= MIN_PASSWORD;
  const strength = passwordStrength(password);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitted(true);

    // Los errores de cada campo se muestran debajo de el.
    if (!isValidEmail(email)) return;
    if (password.length < MIN_PASSWORD) return;
    if (password !== confirmPassword) return;

    setLoading(true);

    // URL de producción definida mediante variable de entorno
    const siteUrl = window.location.origin;

    if (!siteUrl) {
      setError(t("error"));
      setLoading(false);
      return;
    }

    // URL a la que Supabase enviará al usuario después
    // de confirmar su correo electrónico.
    const emailRedirectTo = inviteToken
      ? `${siteUrl}/join/${encodeURIComponent(inviteToken)}`
      : `${siteUrl}/auth/callback?next=/dashboard`;

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
        ...(emailRedirectTo ? { emailRedirectTo } : {}),
      },
    });

    if (error) {
      setError(error.message || t("error"));
      setLoading(false);
      return;
    }

    setSuccess(true);
    setLoading(false);
  };

  const loginHref = inviteToken
    ? `/login?invite=${encodeURIComponent(inviteToken)}`
    : "/login";

  if (success) {
    return (
      <CheckEmailCard
        email={email}
        variant="signup"
        onResend={async () => {
          // Mismo destino que el registro (invitacion o panel).
          const siteUrl = window.location.origin;
          const emailRedirectTo = inviteToken
            ? `${siteUrl}/join/${encodeURIComponent(inviteToken)}`
            : `${siteUrl}/auth/callback?next=/dashboard`;
          const { error } = await supabase.auth.resend({
            type: "signup",
            email,
            options: { emailRedirectTo },
          });
          return error;
        }}
        onWrongEmail={() => setSuccess(false)}
        loginHref={loginHref}
      />
    );
  }

  const strengthLabel = [
    "",
    tf("strengthWeak"),
    tf("strengthMedium"),
    tf("strengthStrong"),
  ][strength];
  const strengthColor = [
    "bg-muted-foreground/30",
    "bg-red-500",
    "bg-amber-500",
    "bg-emerald-500",
  ][strength];

  return (
    <AuthShell>
      <AuthHeading
        title={inviteToken ? t("inviteTitle") : t("title")}
        description={inviteToken ? t("inviteDescription") : t("description")}
      />

      <form onSubmit={handleSignup} noValidate className="flex flex-col gap-4">
        {error && <AuthAlert>{error}</AuthAlert>}

        <AuthField
          id="fullName"
          label={t("fullName")}
          icon={UserRound}
          value={fullName}
          onChange={setFullName}
          placeholder={t("fullNamePlaceholder")}
          autoComplete="name"
          required
        />

        <AuthField
          id="email"
          label={t("email")}
          icon={Mail}
          type="email"
          value={email}
          onChange={setEmail}
          onBlur={touch("email")}
          placeholder={t("emailPlaceholder")}
          autoComplete="email"
          required
          error={emailError}
        />

        <AuthField
          id="password"
          label={t("password")}
          icon={Lock}
          type="password"
          value={password}
          onChange={setPassword}
          onBlur={touch("password")}
          placeholder={t("passwordPlaceholder")}
          autoComplete="new-password"
          required
          error={passwordError}
        >
          {/* Fuerza de la contrasena: 3 niveles y el minimo visible */}
          <div className="mt-0.5 flex items-center gap-3">
            <div className="flex flex-1 gap-1" aria-hidden>
              {[1, 2, 3].map((level) => (
                <span
                  key={level}
                  className={cn(
                    "h-1 flex-1 rounded-full transition-colors",
                    strength >= level ? strengthColor : "bg-muted-foreground/20",
                  )}
                />
              ))}
            </div>
            <span className="shrink-0 text-xs text-muted-foreground" aria-live="polite">
              {strength > 0
                ? strengthLabel
                : tf("minChars", { min: MIN_PASSWORD })}
            </span>
          </div>
        </AuthField>

        <AuthField
          id="confirmPassword"
          label={t("confirmPassword")}
          icon={Lock}
          type="password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          onBlur={touch("confirmPassword")}
          placeholder={t("confirmPasswordPlaceholder")}
          autoComplete="new-password"
          required
          error={confirmError}
          valid={passwordsMatch}
        />

        <AuthSubmit loading={loading} loadingText={t("creatingAccount")}>
          {t("submitButton")}
        </AuthSubmit>

        <p className="text-center text-xs text-muted-foreground">
          {tf("terms")}
        </p>
      </form>

      <p className="mt-6 border-t border-border/60 pt-6 text-center text-sm text-muted-foreground">
        {t("alreadyHaveAccount")}{" "}
        <Link
          href={loginHref}
          className="font-medium text-primary transition hover:text-primary/80"
        >
          {t("loginLink")}
        </Link>
      </p>
    </AuthShell>
  );
}
