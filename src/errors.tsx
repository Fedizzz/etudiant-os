/* Filet de sécurité : une erreur d'affichage ne laisse plus une page blanche, et les dernières erreurs sont gardées
 * localement (jamais envoyées automatiquement) pour pouvoir les joindre à un signalement. */
import React from "react";
import { Btn } from "./base.tsx";
import { KardoPose } from "./illus.tsx";
import { BASE } from "./supabase.ts";

const KEY = "kardo/last-errors";
export interface CapturedError { t: string; msg: string; where: string; stack: string }

export function recordError(e: unknown, where: string) {
  try {
    const err = e instanceof Error ? e : new Error(typeof e === "string" ? e : "Erreur inconnue");
    const rec: CapturedError = { t: new Date().toISOString(), msg: err.message.slice(0, 300), where: where.slice(0, 80), stack: (err.stack ?? "").split("\n").slice(0, 6).join("\n").slice(0, 900) };
    const list = [...lastErrors(), rec].slice(-5);
    sessionStorage.setItem(KEY, JSON.stringify(list));
  } catch { /* stockage indisponible */ }
}
export function lastErrors(): CapturedError[] { try { return JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as CapturedError[]; } catch { return []; } }
/** Texte à joindre à un signalement (sans donnée personnelle : message, page, pile technique). */
export function errorReportText(): string {
  const l = lastErrors(); if (!l.length) return "";
  return "Erreurs récentes (détails techniques) :\n" + l.map((x) => `- ${x.t} · ${x.where} · ${x.msg}\n${x.stack}`).join("\n");
}
export function installErrorCapture() {
  window.addEventListener("error", (ev) => { if (ev.message && !/ResizeObserver|Script error/i.test(ev.message)) recordError(ev.error ?? ev.message, location.pathname); });
  window.addEventListener("unhandledrejection", (ev) => recordError(ev.reason, `${location.pathname} (promesse)`));
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) { recordError(error, `${location.pathname} (affichage)`); if (info.componentStack) recordError(new Error("composants: " + info.componentStack.split("\n").slice(0, 4).join(" ").trim()), "pile React"); }
  render() {
    if (!this.state.failed) return this.props.children;
    const copy = () => { void navigator.clipboard?.writeText(errorReportText()).catch(() => {}); };
    return (
      <div role="alert" className="grid min-h-full place-items-center bg-bg px-6 py-10 text-fg">
        <div className="inked max-w-md rounded-[24px] bg-panel p-8 text-center">
          <KardoPose pose="oops" className="mx-auto h-[110px] w-[120px]" />
          <h1 className="mt-3 font-display text-2xl font-extrabold">Oups, Kardo a trébuché</h1>
          <p className="mt-2 text-sm text-muted">Une erreur est survenue à l'affichage. Tes données sont intactes : recharge la page, ou signale le problème pour qu'on le corrige.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Btn variant="primary" onClick={() => location.reload()}>Recharger</Btn>
            <Btn onClick={() => { location.href = `${BASE}app/report-problem`; }}>Signaler le problème</Btn>
            <Btn variant="ghost" onClick={copy}>Copier les détails</Btn>
          </div>
        </div>
      </div>
    );
  }
}
