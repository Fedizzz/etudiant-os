/* Kardo — essai gratuit : jours restants (fonction pure, testée). */
/** Jours entiers restants de l'essai gratuit (le jour en cours compte), null hors essai gratuit. */
export function trialDaysLeft(ent: { status?: string; periodEnd?: string | null }, now = Date.now()): number | null {
  const end = ent.status === "free_trial" && ent.periodEnd ? Date.parse(ent.periodEnd) : NaN;
  return Number.isFinite(end) ? Math.max(0, Math.ceil((end - now) / 86_400_000)) : null;
}
