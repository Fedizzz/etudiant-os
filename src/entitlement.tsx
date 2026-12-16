/* Étudiant.OS — droit d'accès (abonnement) : types, contexte et carte « Mon abonnement » des Réglages.
 * Sans dépendance vers l'interface principale, pour pouvoir être importé partout. */
import React, { createContext, useContext } from "react";

export type Access = "legacy" | "trial" | "active" | "none";
export interface Entitlement { access: Access; status?: string; periodEnd?: string | null; cancelAtPeriodEnd?: boolean; manageUrl?: string | null; email: string }
export interface EntitlementCtx { ent: Entitlement; /** Données lues sur cet appareil faute de connexion. */ offline: boolean; refresh: () => void }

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
    : lifetime ? "Merci ! Tu as débloqué Étudiant.OS pour toute la vie : aucun renouvellement, aucun autre paiement."
    : ent.cancelAtPeriodEnd ? `Annulé : l'accès continue jusqu'au ${end ?? "terme de la période"}, puis s'arrête.`
    : ent.status === "free_trial" ? `Ton essai gratuit se termine le ${end ?? "—"}. Ensuite, un paiement unique de 39,99 € te garde l'accès à vie.`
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
        {ent.status === "free_trial" && <a href="https://whop.com/checkout/plan_f13aUBj7XcFY3" target="_blank" rel="noopener noreferrer" className="press rounded-xl border-2 border-fg bg-accent px-4 py-2 text-[13px] font-semibold text-onaccent">Débloquer à vie · 39,99 €</a>}
        <button type="button" onClick={c.refresh} className="press rounded-xl border-2 border-line px-4 py-2 text-[13px] font-semibold text-muted hover:text-fg">Actualiser</button>
      </div>
    </section>
  );
}
