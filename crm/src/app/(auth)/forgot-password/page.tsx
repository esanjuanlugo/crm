"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, Mail } from "lucide-react";
import { CheckEmailCard } from "@/components/auth/check-email-card";
import {
  AuthAlert,
  AuthField,
  AuthHeading,
  AuthShell,
  AuthSubmit,
} from "@/components/auth/auth-shell";
import { isValidEmail } from "@/lib/auth/password-strength";

export default function ForgotPasswordPage() {
  const t = useTranslations("ForgotPassword");
  const tf = useTranslations("AuthForm");

  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [touched, setTouched] = useState(false);

  const supabase = createClient();

  const emailError = touched && !isValidEmail(email) ? tf("emailInvalid") : null;

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setTouched(true);
    if (!isValidEmail(email)) return;
    setLoading(true);

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    setSuccess(true);
    setLoading(false);
  };

  if (success) {
    return (
      <CheckEmailCard
        email={email}
        variant="reset"
        onResend={async () => {
          const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
          });
          return error;
        }}
        onWrongEmail={() => setSuccess(false)}
        loginHref="/login"
      />
    );
  }

  return (
    <AuthShell>
      <AuthHeading title={t("title")} description={t("description")} />

      <form onSubmit={handleReset} noValidate className="flex flex-col gap-4">
        {error && <AuthAlert>{error}</AuthAlert>}

        <AuthField
          id="email"
          label={t("email")}
          icon={Mail}
          type="email"
          value={email}
          onChange={setEmail}
          onBlur={() => setTouched(true)}
          placeholder={t("emailPlaceholder")}
          autoComplete="email"
          required
          error={emailError}
        />

        <AuthSubmit loading={loading} loadingText={t("sending")}>
          {t("sendResetLink")}
        </AuthSubmit>
      </form>

      <Link
        href="/login"
        className="mt-6 flex items-center justify-center gap-2 border-t border-border/60 pt-6 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("backToSignIn")}
      </Link>
    </AuthShell>
  );
}
