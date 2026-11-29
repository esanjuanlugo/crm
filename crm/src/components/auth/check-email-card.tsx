"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowLeft, ExternalLink, Loader2, Mail, RotateCw } from "lucide-react";
import { ChatwiseMark } from "@/components/brand/chatwise-logo";

/** Segundos de espera entre reenvios (Supabase tambien limita el envio). */
export const RESEND_COOLDOWN_SECONDS = 60;

interface CheckEmailCardProps {
  /** Correo al que se envio el enlace. */
  email: string;
  /** Registro (activar la cuenta) o restablecer la contrasena. */
  variant: "signup" | "reset";
  /** Reenvia el correo; devuelve el error de Supabase o null. */
  onResend: () => Promise<{ message: string } | null>;
  /** "¿Te equivocaste de correo?": vuelve al formulario. */
  onWrongEmail: () => void;
  /** Destino de "Volver a iniciar sesion". */
  loginHref: string;
}

/**
 * Pantalla "Revisa tu correo electronico" despues de registrarse o de
 * pedir el restablecimiento de contrasena. Mismo fondo, logo y tarjeta
 * que el inicio de sesion, centrada en la pantalla.
 */
export function CheckEmailCard({
  email,
  variant,
  onResend,
  onWrongEmail,
  loginHref,
}: CheckEmailCardProps) {
  const t = useTranslations("CheckEmail");
  // El correo se acaba de enviar: la primera espera empieza ya.
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    try {
      const error = await onResend();
      if (error) {
        toast.error(t("resendError"), { description: error.message });
      } else {
        toast.success(t("resendSuccess", { email }));
        setCooldown(RESEND_COOLDOWN_SECONDS);
      }
    } catch {
      toast.error(t("resendError"));
    } finally {
      setResending(false);
    }
  };

  const quickLink =
    "flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-muted/40 px-3 text-sm font-medium text-foreground transition hover:border-primary/40 hover:bg-muted";

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-4 py-10 sm:px-6">
      {/* Brillo morado de fondo, como el panel de inicio de sesion */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-primary/15 to-transparent" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />

      <div className="relative w-full max-w-md">
        {/* Logo */}
        <div className="mb-6 flex items-center justify-center gap-3">
          <ChatwiseMark className="h-10 w-10" />
          <p className="text-xl font-semibold text-foreground">
            Chat<span className="text-primary">wise</span>
          </p>
        </div>

        <div className="rounded-3xl border border-border/60 bg-card/60 p-6 text-center shadow-2xl shadow-black/20 backdrop-blur sm:p-10">
          {/* Icono de sobre en un circulo con brillo suave */}
          <div className="relative mx-auto mb-6 flex h-20 w-20 items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-primary/25 blur-xl" />
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-primary/30 bg-primary/15">
              <Mail className="h-9 w-9 text-primary" />
            </div>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {t("title")}
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">{t("sentTo")}</p>
          <p className="mt-1 break-all text-base font-semibold text-foreground">
            {email}
          </p>
          <p className="mt-3 text-sm text-muted-foreground">{variant === "signup" ? t("signupInstruction") : t("resetInstruction")}</p>

          {/* Acceso rapido al correo */}
          <div className="mt-6 grid grid-cols-2 gap-3">
            <a
              href="https://mail.google.com"
              target="_blank"
              rel="noopener noreferrer"
              className={quickLink}
            >
              {t("openGmail")}
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            </a>
            <a
              href="https://outlook.live.com"
              target="_blank"
              rel="noopener noreferrer"
              className={quickLink}
            >
              {t("openOutlook")}
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            </a>
          </div>

          {/* Reenviar con espera */}
          <div className="mt-6 rounded-2xl border border-border/60 bg-muted/20 px-4 py-4">
            <p className="text-sm text-muted-foreground">{t("notReceived")}</p>
            <button
              type="button"
              onClick={handleResend}
              disabled={cooldown > 0 || resending}
              className="mt-2 inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold text-primary transition hover:bg-primary/10 disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-transparent"
            >
              {resending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RotateCw className="h-4 w-4" />
              )}
              <span className="tabular-nums">
                {cooldown > 0
                  ? t("resendIn", { seconds: cooldown })
                  : t("resend")}
              </span>
            </button>
            <p className="mt-1 text-xs text-muted-foreground/80">
              {t("spamNote")}
            </p>
          </div>

          <p className="mt-6 text-sm text-muted-foreground">
            {t("wrongEmail")}{" "}
            <button
              type="button"
              onClick={onWrongEmail}
              className="font-medium text-primary transition hover:text-primary/80"
            >
              {variant === "signup" ? t("signUpAgain") : t("tryAgain")}
            </button>
          </p>

          <Link
            href={loginHref}
            className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("backToLogin")}
          </Link>
        </div>
      </div>
    </div>
  );
}
