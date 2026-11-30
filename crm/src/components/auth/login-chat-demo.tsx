"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Bot, CheckCheck, CreditCard, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Animacion del chat del login (panel de marca, abajo a la izquierda).
//
// Cuenta una venta de principio a fin, en bucle:
//   cliente pregunta el precio -> el agente de IA responde -> el cliente
//   acepta -> el agente manda la liga de pago -> el cliente paga -> aparece
//   la tarjeta "Venta ganada" (trofeo dorado, como en "Ultimas ganadas").
//
// - Cada mensaje entra con "escribiendo..." y un fade + slide.
// - Maximo 4 burbujas visibles: las viejas se desvanecen hacia arriba y la
//   caja tiene alto fijo, asi que la animacion no crece.
// - `compact`: burbujas y textos mas chicos para pantallas bajas.
// - prefers-reduced-motion: la conversacion completa, estatica.
// Keyframes (.login-chat-*) en globals.css.
// ---------------------------------------------------------------------------

type From = "in" | "out";
interface Step {
  from: From;
  text: string;
  pay?: boolean;
}

/** Burbujas visibles a la vez. */
const MAX_VISIBLE = 4;
/** Pausa al final antes de reiniciar. */
const END_PAUSE_MS = 3000;

function TypingDots() {
  return (
    <span className="flex h-4 items-center gap-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="login-chat-dot h-1.5 w-1.5 rounded-full bg-current"
          style={{ animationDelay: `${i * 160}ms` }}
        />
      ))}
    </span>
  );
}

export function LoginChatDemo({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("LoginChatDemo");

  const steps: Step[] = [
    { from: "in", text: t("customerAsk") },
    { from: "out", text: t("agentPrice") },
    { from: "in", text: t("customerYes") },
    { from: "out", text: t("agentLink"), pay: true },
    { from: "in", text: t("customerPaid") },
  ];

  const [reduced, setReduced] = useState(false);
  // Mensajes ya enviados (indice en `steps`).
  const [shown, setShown] = useState(0);
  const [typing, setTyping] = useState<From | null>(null);
  // Salientes leidos: los que tienen indice < readUpTo.
  const [readUpTo, setReadUpTo] = useState(0);
  const [won, setWon] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const isReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let cancelled = false;
    const timers = new Set<number>();
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = window.setTimeout(() => {
          timers.delete(id);
          resolve();
        }, ms);
        timers.add(id);
      });

    // Sin animacion: la conversacion terminada, sin bucle.
    if (isReduced) {
      setReduced(true);
      setShown(steps.length);
      setReadUpTo(steps.length);
      setWon(true);
      return;
    }

    // Solo se necesita la forma del guion (quien habla y cuanto texto).
    const script = steps.map((s) => ({ from: s.from, len: s.text.length }));

    (async () => {
      while (!cancelled) {
        setShown(0);
        setTyping(null);
        setReadUpTo(0);
        setWon(false);
        setLeaving(false);
        await wait(700);

        for (let i = 0; i < script.length && !cancelled; i++) {
          const { from, len } = script[i];
          // El cliente "lee" el mensaje anterior del agente al empezar a escribir.
          if (from === "in") setReadUpTo(i);
          setTyping(from);
          await wait(from === "in" ? 1100 : 1500);
          setTyping(null);
          setShown(i + 1);
          // Tiempo de lectura proporcional al largo del mensaje.
          await wait(Math.min(2600, 700 + len * 18));
        }
        setReadUpTo(script.length);
        await wait(400);

        setWon(true);
        await wait(END_PAUSE_MS);

        setLeaving(true);
        await wait(600);
      }
    })();

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
    // Los textos solo cambian con el idioma.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t]);

  const bubble = compact
    ? "px-3 py-1.5 text-xs leading-snug"
    : "px-4 py-2.5 text-sm xl:text-base 3xl:px-6 3xl:py-4 3xl:text-xl";
  const icon = compact ? "h-3.5 w-3.5" : "h-4 w-4 3xl:h-6 3xl:w-6";
  const visibleFrom = Math.max(0, shown - MAX_VISIBLE);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative w-full transition-all duration-500 ease-out",
        compact
          ? "max-w-sm"
          : "max-w-sm xl:max-w-md 2xl:max-w-lg 3xl:max-w-2xl",
        leaving ? "-translate-y-1 opacity-0" : "translate-y-0 opacity-100",
      )}
    >
      {/* Conversacion: alto fijo, lo nuevo abajo; lo viejo sale por arriba. */}
      <div
        className={cn(
          "flex flex-col justify-end",
          compact ? "gap-1.5" : "gap-2 xl:gap-3 3xl:gap-4",
          !reduced &&
            (compact
              ? "login-chat-window h-52 overflow-hidden"
              : "login-chat-window h-72 overflow-hidden xl:h-80 3xl:h-[28rem]"),
        )}
      >
        {steps.slice(0, shown).map((step, i) => {
          const old = i < visibleFrom;
          const isOut = step.from === "out";
          return (
            <div
              key={i}
              className={cn(
                "flex w-fit max-w-[85%] shrink-0 flex-col gap-1 transition-all duration-500",
                isOut ? "ml-auto items-end" : "items-start",
                old && "-translate-y-3 opacity-0",
              )}
            >
              <div
                className={cn(
                  "login-chat-in rounded-2xl",
                  bubble,
                  isOut
                    ? "origin-bottom-right rounded-br-md bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                    : "origin-bottom-left rounded-bl-md border border-border/60 bg-card/60 text-foreground backdrop-blur",
                )}
              >
                <span className={cn(isOut && "flex items-start gap-2")}>
                  <span>{step.text}</span>
                  {isOut && (
                    <Bot className={cn("mt-0.5 shrink-0 opacity-80", icon)} />
                  )}
                </span>
                {step.pay && (
                  <span
                    className={cn(
                      "mt-2 flex items-center justify-center gap-2 rounded-xl bg-white/95 font-semibold text-primary shadow-sm",
                      compact ? "px-2.5 py-1.5 text-[11px]" : "px-3 py-2 text-xs xl:text-sm 3xl:text-lg",
                    )}
                  >
                    <CreditCard className={icon} />
                    {t("payButton")}
                  </span>
                )}
              </div>
              {isOut && (
                <CheckCheck
                  className={cn(
                    "transition-colors duration-500",
                    compact ? "h-3 w-3" : "h-3.5 w-3.5",
                    i < readUpTo ? "text-primary" : "text-muted-foreground/50",
                  )}
                />
              )}
            </div>
          );
        })}

        {/* "Escribiendo..." */}
        {typing === "in" && (
          <div className="login-chat-in w-fit shrink-0 origin-bottom-left rounded-2xl rounded-bl-md border border-border/60 bg-card/60 px-3.5 py-2.5 text-muted-foreground backdrop-blur">
            <TypingDots />
          </div>
        )}
        {typing === "out" && (
          <div className="login-chat-in ml-auto flex w-fit shrink-0 origin-bottom-right items-center gap-2 rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-primary-foreground shadow-lg shadow-primary/20">
            <TypingDots />
            <Bot className="login-chat-bot h-4 w-4 shrink-0 opacity-80" />
          </div>
        )}
      </div>

      {/* Cierre: notificacion flotante de venta ganada */}
      {won && (
        <div
          className={cn(
            "login-chat-toast flex items-center gap-3 rounded-2xl border border-amber-400/30 bg-card/95 shadow-2xl shadow-black/40 backdrop-blur",
            compact ? "px-3 py-2" : "px-4 py-3 3xl:gap-4 3xl:px-6 3xl:py-4",
            // Flota sobre la parte de arriba (lo mas viejo) a todo el ancho.
            reduced ? "mt-3" : "absolute inset-x-0 top-0",
          )}
        >
          <span
            className={cn(
              "flex shrink-0 items-center justify-center rounded-xl bg-amber-400/10 text-amber-400",
              compact ? "h-8 w-8" : "h-10 w-10 3xl:h-14 3xl:w-14",
            )}
          >
            <Trophy className={compact ? "h-4 w-4" : "h-5 w-5 3xl:h-7 3xl:w-7"} />
          </span>
          <span className="min-w-0">
            <span
              className={cn(
                "block font-semibold text-foreground",
                compact ? "text-xs" : "text-sm xl:text-base 3xl:text-xl",
              )}
            >
              {t("wonTitle")}
            </span>
            <span
              className={cn(
                "block text-muted-foreground",
                compact ? "text-[11px]" : "text-xs xl:text-sm 3xl:text-lg",
              )}
            >
              {t("wonSubtitle")}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
