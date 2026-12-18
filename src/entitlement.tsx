/* Kardo — droit d'accès (abonnement) : types, contexte et carte « Mon abonnement » des Réglages.
 * Sans dépendance vers l'interface principale, pour pouvoir être importé partout. */
import React, { createContext, useContext, useState } from "react";
import { trialDaysLeft } from "./trial.ts";

export type Access = "legacy" | "trial" | "active" | "none";
export interface Entitlement { access: Access; status?: string; periodEnd?: string | null; cancelAtPeriodEnd?: boolean; manageUrl?: string | null; email: string }
export interface EntitlementCtx { ent: Entitlement; /** Données lues sur cet appareil faute de connexion. */ offline: boolean; refresh: () => void; /** Ouvre le paiement (prix réduit tant que l'essai court, décidé par le serveur). */ checkout?: () => void }
export const PRICE = "39,99 €", PROMO_PRICE = "29,99 €";

export const EntCtx = createContext<EntitlementCtx | null>(null);
export const useEntitlement = () => useContext(EntCtx);

const fmt = (iso?: string | null) => { const d = iso ? new Date(iso) : null; return d && !Number.isNaN(+d) ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : null; };

/** Résumé de l'abonnement ; n'affiche rien hors du site avec abonnement. */
export function SubscriptionCard() {
  const c = useEntitlement();
  if (!c) return null;
  const { ent, offline } = c, end = fmt(ent.periodEnd);
  const lifetime = ent.access === "active" && !ent.periodEnd && ent.status === "completed";
  const title = ent.access === "legacy" ? "Accès offert" : ent.access === "trial" ? "Essai gratuit en cours" : lifetime ? "Accès à vie" : "Abonnement actif";
  const detail = ent.access === "legacy" ? "Ton compte existait avant le lancement de l'abonnement : il reste gratuit, sans limite de durée."
    : lifetime ? "Merci ! Tu as débloqué Kardo pour toute la vie : aucun renouvellement, aucun autre paiement."
    : ent.cancelAtPeriodEnd ? `Annulé : l'accès continue jusqu'au ${end ?? "terme de la période"}, puis s'arrête.`
    : ent.status === "free_trial" ? `Ton essai gratuit se termine le ${end ?? "—"}. Paie avant cette date : 29,99 € au lieu de 39,99 €, une seule fois, accès à vie.`
    : ent.access === "trial" ? `L'essai se termine le ${end ?? "—"} ; le premier paiement a lieu ensuite, sauf si tu annules avant.`
    : ent.status === "past_due" ? "Le dernier paiement a échoué : mets à jour ton moyen de paiement pour garder l'accès."
    : `Prochain renouvellement le ${end ?? "—"}.`;
  return (
    <section className="rounded-2xl border-2 border-line bg-panel p-4" data-testid="subscription-card" aria-label="Mon accès">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-[17px] font-extrabold">Mon accès</h3>
        <span className="rounded-full border border-line bg-sunken px-2.5 py-0.5 text-[11px] font-semibold">{title}</span>
      </div>
      <p className="mt-2 text-[13px] text-muted">{detail}</p>
      {offline && <p className="mt-1 text-[12px] text-warn">Hors ligne : état enregistré sur cet appareil, il sera revérifié à la reconnexion.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {ent.manageUrl && <a href={ent.manageUrl} target="_blank" rel="noopener noreferrer" className="press rounded-xl border-2 border-fg bg-accent px-4 py-2 text-[13px] font-semibold text-onaccent">Gérer ou annuler mon abonnement</a>}
        {ent.status === "free_trial" && c.checkout && <button type="button" onClick={c.checkout} className="press rounded-xl border-2 border-fg bg-accent px-4 py-2 text-[13px] font-semibold text-onaccent">{`Débloquer à vie · ${PROMO_PRICE}`}</button>}
        <button type="button" onClick={c.refresh} className="press rounded-xl border-2 border-line px-4 py-2 text-[13px] font-semibold text-muted hover:text-fg">Actualiser</button>
      </div>
    </section>
  );
}

/** Compte à rebours de l'essai gratuit, affiché à chaque ouverture de l'application (masquable jusqu'à la prochaine visite). */
const BANNER_KEY = "kardo/trial-banner-hidden";
export function TrialBanner() {
  const c = useEntitlement();
  const [hidden, setHidden] = useState(() => { try { return sessionStorage.getItem(BANNER_KEY) === "1"; } catch { return false; } });
  const [going, setGoing] = useState(false);
  const left = c ? trialDaysLeft(c.ent) : null;
  if (!c || left === null || hidden) return null;
  const urgent = left <= 1;
  const title = left <= 1 ? "Dernier jour d'essai gratuit !" : `Il te reste ${left} jours d'essai gratuit`;
  const close = () => { try { sessionStorage.setItem(BANNER_KEY, "1"); } catch { /* facultatif */ } setHidden(true); };
  return (
    <div data-trial-banner role="status" className="inked fixed z-[65] rounded-[18px] bg-panel p-3.5 text-fg animate-pop sm:left-auto sm:max-w-sm"
      style={{ left: "max(12px, env(safe-area-inset-left, 0px))", right: "max(12px, env(safe-area-inset-right, 0px))", bottom: "calc(12px + var(--tabbar-h, 0px) + env(safe-area-inset-bottom, 0px))" }}>
      <div className="flex items-start gap-2.5">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border-2 border-fg text-[18px] ${urgent ? "bg-pink" : "bg-hi"}`} aria-hidden>{urgent ? "⏰" : "🎁"}</span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[15px] font-extrabold leading-tight">{title}</p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-muted">Paie avant la fin de ton essai et garde Kardo à vie avec une réduction.</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {c.checkout && <button type="button" disabled={going} onClick={() => { setGoing(true); c.checkout?.(); }} className="press min-h-[40px] rounded-xl border-2 border-fg bg-accent px-3.5 text-[13px] font-semibold text-onaccent">{going ? "Redirection…" : `Profiter de l'offre · ${PROMO_PRICE}`}</button>}
            <span className="text-[12px] text-muted line-through" aria-label="Prix normal">{PRICE}</span>
          </div>
        </div>
        <button type="button" onClick={close} aria-label="Fermer" className="-mr-1 -mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[20px] leading-none text-muted hover:bg-sunken">×</button>
      </div>
    </div>
  );
}
