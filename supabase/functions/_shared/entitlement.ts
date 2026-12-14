/* Étudiant.OS — droit d'accès : abonnement Whop, ou accès offert aux comptes créés avant le lancement. Fonctions pures (testées). */
export type Access = "legacy" | "trial" | "active" | "none";

export interface Entitlement {
  access: Access;
  /** Statut Whop de l'abonnement retenu (trialing, active, past_due…), s'il y en a un. */
  status?: string;
  /** Fin de la période en cours (fin d'essai ou prochain renouvellement). */
  periodEnd?: string | null;
  /** L'abonnement s'arrêtera à la fin de la période. */
  cancelAtPeriodEnd?: boolean;
  /** Page Whop où l'abonné gère ou annule son abonnement. */
  manageUrl?: string | null;
  email: string;
}

/** Les champs de l'API Whop utilisés (Membership). */
export interface WhopMembership {
  status: string;
  cancel_at_period_end?: boolean;
  current_period_end?: string | null;
  manage_url?: string | null;
  product_id?: string | null;
  created_at?: string;
  /** Métadonnées posées à l'achat (uid = identifiant du compte Étudiant.OS). */
  metadata?: Record<string, unknown> | null;
  id?: string;
}

/** Compte créé avant la date de lancement de l'abonnement : accès gratuit conservé. */
export function isLegacy(createdAt: string | null | undefined, cutoff: string): boolean {
  const c = Date.parse(createdAt ?? ""), k = Date.parse(cutoff);
  return Number.isFinite(c) && Number.isFinite(k) && c < k;
}

/** `past_due` = délai de grâce après un paiement refusé : l'accès continue, Whop relance le paiement. */
const GRANTING = ["trialing", "active", "past_due"];

/** Choisit l'abonnement qui donne accès (essai ou payant), le plus récent d'abord ; sinon aucun. */
export function pickMembership(list: WhopMembership[]): Pick<Entitlement, "access" | "status" | "periodEnd" | "cancelAtPeriodEnd" | "manageUrl"> {
  const ok = list.filter((m) => GRANTING.includes(m.status))
    .sort((a, b) => (m2(b) - m2(a)));
  const best = ok.find((m) => m.status !== "past_due") ?? ok[0];
  if (!best) {
    const last = [...list].sort((a, b) => m2(b) - m2(a))[0];
    return { access: "none", ...(last ? { status: last.status, manageUrl: last.manage_url ?? null } : {}) };
  }
  return { access: best.status === "trialing" ? "trial" : "active", status: best.status, periodEnd: best.current_period_end ?? null, cancelAtPeriodEnd: !!best.cancel_at_period_end, manageUrl: best.manage_url ?? null };
}
const m2 = (m: WhopMembership) => Date.parse(m.created_at ?? "") || 0;

/** Décision finale : accès offert > abonnement Whop > aucun. */
export function decide(email: string, createdAt: string | null | undefined, cutoff: string, memberships: WhopMembership[]): Entitlement {
  if (isLegacy(createdAt, cutoff)) {
    const sub = pickMembership(memberships);
    // Un ancien compte qui s'abonne quand même garde son statut d'abonné (pour afficher « Gérer mon abonnement »).
    return sub.access === "none" ? { access: "legacy", email } : { ...sub, email };
  }
  return { ...pickMembership(memberships), email };
}
