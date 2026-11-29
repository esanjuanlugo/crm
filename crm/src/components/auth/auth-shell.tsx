"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Check, Eye, EyeOff, type LucideIcon } from "lucide-react";
import { ChatwiseMark } from "@/components/brand/chatwise-logo";
import { cn } from "@/lib/utils";

/**
 * Marco comun de las pantallas de acceso (iniciar sesion, registro,
 * recuperar contrasena y "Revisa tu correo"): fondo con brillo morado,
 * logo con el nombre arriba y la tarjeta centrada en la pantalla.
 */
export function AuthShell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-background px-4 py-10 sm:px-6">
      {/* Brillo morado superior */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-primary/15 to-transparent" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />

      <div className="relative w-full max-w-md">
        {/* Logo: "Chat" en el color del texto y "wise" en morado */}
        <div className="mb-6 flex items-center justify-center gap-3">
          <ChatwiseMark className="h-10 w-10" />
          <p className="text-xl font-semibold text-foreground">
            Chat<span className="text-primary">wise</span>
          </p>
        </div>

        <div
          className={cn(
            "rounded-3xl border border-border/60 bg-card/60 p-6 shadow-2xl shadow-black/20 backdrop-blur sm:p-10",
            className,
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** Titulo y subtitulo centrados de una tarjeta de acceso. */
export function AuthHeading({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        {title}
      </h1>
      {description && (
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

/** Aviso de error general (respuesta de Supabase) arriba del formulario. */
export function AuthAlert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400 light:text-red-600"
    >
      {children}
    </div>
  );
}

interface AuthFieldProps {
  id: string;
  label: string;
  icon: LucideIcon;
  type?: "text" | "email" | "password";
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  /** Error en linea debajo del campo. */
  error?: string | null;
  /** Check verde a la derecha (p. ej. las contrasenas coinciden). */
  valid?: boolean;
  /** Algo a la derecha de la etiqueta (p. ej. "¿Olvidaste tu contrasena?"). */
  labelAside?: ReactNode;
  /** Contenido extra debajo del campo (p. ej. la fuerza de la contrasena). */
  children?: ReactNode;
}

/**
 * Campo de los formularios de acceso: icono discreto a la izquierda, boton
 * de ojo en las contrasenas, check de valido y error en linea.
 * La clase `auth-input` (globals.css) evita el fondo azul del
 * autocompletado de Chrome.
 */
export function AuthField({
  id,
  label,
  icon: Icon,
  type = "text",
  value,
  onChange,
  onBlur,
  placeholder,
  autoComplete,
  required,
  error,
  valid,
  labelAside,
  children,
}: AuthFieldProps) {
  const t = useTranslations("AuthForm");
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-muted-foreground">
          {label}
        </label>
        {labelAside}
      </div>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
        <input
          id={id}
          type={isPassword && visible ? "text" : type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className={cn(
            "auth-input h-11 w-full rounded-xl border bg-muted pl-10 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:ring-4",
            isPassword || valid ? "pr-11" : "pr-4",
            isPassword && valid && "pr-[4.5rem]",
            error
              ? "border-red-500/60 focus:border-red-500 focus:ring-red-500/15"
              : "border-border focus:border-primary focus:ring-primary/15",
          )}
        />
        <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
          {valid && (
            <Check
              aria-hidden
              className="h-4 w-4 text-emerald-500"
              strokeWidth={3}
            />
          )}
          {isPassword && (
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              aria-label={visible ? t("hidePassword") : t("showPassword")}
              title={visible ? t("hidePassword") : t("showPassword")}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-background/60 hover:text-foreground"
            >
              {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>
      {error && (
        <p id={errorId} className="text-xs text-red-400 light:text-red-600">
          {error}
        </p>
      )}
      {children}
    </div>
  );
}

/** Boton principal de los formularios de acceso, con spinner al enviar. */
export function AuthSubmit({
  loading,
  disabled,
  children,
  loadingText,
}: {
  loading: boolean;
  /** Deshabilitado ademas de mientras envia (p. ej. formulario incompleto). */
  disabled?: boolean;
  children: ReactNode;
  loadingText: string;
}) {
  return (
    <button
      type="submit"
      disabled={loading || disabled}
      aria-busy={loading || undefined}
      className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition hover:bg-primary/90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading && (
        <span
          aria-hidden
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {loading ? loadingText : children}
    </button>
  );
}

/** Icono grande en un circulo con brillo suave (sobre, llave, check...). */
export function AuthIconBadge({
  icon: Icon,
  tone = "primary",
}: {
  icon: LucideIcon;
  tone?: "primary" | "success" | "danger";
}) {
  const tones = {
    primary: {
      glow: "bg-primary/25",
      ring: "border-primary/30 bg-primary/15",
      icon: "text-primary",
    },
    success: {
      glow: "bg-emerald-500/25",
      ring: "border-emerald-500/30 bg-emerald-500/15",
      icon: "text-emerald-500",
    },
    danger: {
      glow: "bg-red-500/25",
      ring: "border-red-500/30 bg-red-500/15",
      icon: "text-red-500",
    },
  }[tone];
  return (
    <div className="relative mx-auto mb-6 flex h-20 w-20 items-center justify-center">
      <div className={cn("absolute inset-0 rounded-full blur-xl", tones.glow)} />
      <div
        className={cn(
          "relative flex h-20 w-20 items-center justify-center rounded-full border",
          tones.ring,
        )}
      >
        <Icon className={cn("h-9 w-9", tones.icon)} />
      </div>
    </div>
  );
}

/**
 * Fuerza de la contrasena en 3 niveles (debil / media / fuerte); mientras
 * esta vacia muestra el minimo de caracteres.
 */
export function PasswordStrengthMeter({
  strength,
  minLength,
}: {
  strength: 0 | 1 | 2 | 3;
  minLength: number;
}) {
  const t = useTranslations("AuthForm");
  const label = ["", t("strengthWeak"), t("strengthMedium"), t("strengthStrong")][
    strength
  ];
  const color = ["", "bg-red-500", "bg-amber-500", "bg-emerald-500"][strength];
  return (
    <div className="mt-0.5 flex items-center gap-3">
      <div className="flex flex-1 gap-1" aria-hidden>
        {[1, 2, 3].map((level) => (
          <span
            key={level}
            className={cn(
              "h-1 flex-1 rounded-full transition-colors",
              strength >= level ? color : "bg-muted-foreground/20",
            )}
          />
        ))}
      </div>
      <span className="shrink-0 text-xs text-muted-foreground" aria-live="polite">
        {strength > 0 ? label : t("minChars", { min: minLength })}
      </span>
    </div>
  );
}
