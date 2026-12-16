/* Kardo — accès par abonnement (build publié chez Whop) : vérification du droit d'accès, écran d'abonnement. */
import { Coin3D, Star3D } from "./decor.tsx";
import React, { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { Btn, Check, AlertTriangle } from "./StudentOS.tsx";
import { Logo } from "./auth.tsx";
import { EntCtx, TrialBanner, type Entitlement } from "./entitlement.tsx";
import { BASE, ENTITLEMENT_URL, SB_KEY, supabase } from "./supabase.ts";

/** Liens de paiement Whop (produit « Kardo Premium » : accès à vie en paiement unique ; essai gratuit de 5 jours géré par le site). */
export const PLANS = [
  { key: "lifetime", title: "Accès à vie", price: "39,99 €", per: "une seule fois", note: "paiement unique · sans abonnement", url: "https://whop.com/checkout/plan_f13aUBj7XcFY3", best: true },
] as const;
export const TRIAL_DAYS = 5;

/** Lien de paiement propre au compte (retour sur le site après l'achat) ; repli sur le lien générique si le serveur ne répond pas. */
async function checkoutUrl(plan: (typeof PLANS)[number], token: string): Promise<string> {
  try {
    const r = await fetch(ENTITLEMENT_URL.replace(/entitlement(\/?)$/, "checkout$1"), { method: "POST", headers: { authorization: `Bearer ${token}`, apikey: SB_KEY, "content-type": "application/json" }, body: JSON.stringify({ plan: plan.key }), signal: AbortSignal.timeout(10000) });
    if (r.ok) { const j = await r.json() as { url?: string }; if (j.url && /^https:\/\/whop\.com\//.test(j.url)) return j.url; }
  } catch { /* repli */ }
  return plan.url;
}

const GRACE_MS = 7 * 24 * 3600_000; // hors ligne : le dernier accès vérifié reste valable une semaine
const cacheKey = (uid: string) => `etudiant-os/ent/${uid}`;
const readCache = (uid: string): { ent: Entitlement; ts: number } | null => { try { const j = JSON.parse(localStorage.getItem(cacheKey(uid)) ?? "null"); return j && j.ent && typeof j.ts === "number" ? j : null; } catch { return null; } };
const writeCache = (uid: string, ent: Entitlement) => { try { localStorage.setItem(cacheKey(uid), JSON.stringify({ ent, ts: Date.now() })); } catch { /* facultatif */ } };

type State = { phase: "loading" } | { phase: "ready"; ent: Entitlement; offline: boolean } | { phase: "error"; message: string; detail?: string };

async function fetchEntitlement(token: string): Promise<{ ent: Entitlement } | { status: number; detail?: string }> {
  const r = await fetch(ENTITLEMENT_URL, { headers: { authorization: `Bearer ${token}`, apikey: SB_KEY }, cache: "no-store", signal: AbortSignal.timeout(12000) });
  if (!r.ok) { const j = await r.json().catch(() => null) as { detail?: string } | null; return { status: r.status, detail: j?.detail }; }
  return { ent: (await r.json()) as Entitlement };
}

/** Garde de l'application : affiche l'écran d'abonnement tant qu'il n'y a ni essai, ni abonnement, ni accès offert. */
export function Paywall({ session, onSignOut, children }: { session: Session; onSignOut: () => void; children: React.ReactNode }) {
  const [st, setSt] = useState<State>({ phase: "loading" });
  const [busy, setBusy] = useState(false);
  const uid = session.user.id, token = useRef(session.access_token);
  token.current = session.access_token;
  const last = useRef(0);
  const paid = typeof location !== "undefined" && /[?&]paid=1\b/.test(location.search);

  const check = useCallback(async () => {
    setBusy(true);
    try {
      let res = await fetchEntitlement(token.current);
      if ("status" in res && res.status === 401 && supabase) { // jeton périmé : on le renouvelle une fois avant de conclure
        const { data } = await supabase.auth.refreshSession();
        if (data.session) { token.current = data.session.access_token; res = await fetchEntitlement(token.current); }
      }
      if ("ent" in res) { writeCache(uid, res.ent); setSt({ phase: "ready", ent: res.ent, offline: false }); }
      else if (res.status === 401) setSt({ phase: "error", message: "Session expirée : reconnecte-toi." });
      else if (res.status === 403) setSt({ phase: "error", message: "Confirme d'abord ton adresse e-mail (lien reçu par e-mail), puis actualise." });
      else throw new Error(`${res.status}${res.detail ? ` ${res.detail}` : ""}`);
    } catch (e) {
      // Serveur ou réseau indisponible : dernier état vérifié, valable une semaine ; sinon on demande de réessayer.
      const c = readCache(uid);
      if (c && c.ent.access !== "none" && Date.now() - c.ts < GRACE_MS) setSt({ phase: "ready", ent: c.ent, offline: true });
      else setSt({ phase: "error", message: "Impossible de vérifier ton accès pour l'instant. Vérifie ta connexion puis réessaie.", detail: String((e as Error)?.message ?? e).slice(0, 220) });
    } finally { last.current = Date.now(); setBusy(false); }
  }, [uid]);

  useEffect(() => { void check(); }, [check]);
  // Retour de Whop juste après un achat : l'abonnement peut mettre quelques secondes à apparaître, on revérifie un moment.
  useEffect(() => {
    if (!paid || st.phase !== "ready" || st.ent.access !== "none") return;
    let n = 0; const id = window.setInterval(() => { if (++n > 10) window.clearInterval(id); else void check(); }, 4000);
    return () => window.clearInterval(id);
  }, [paid, st, check]);
  // Revérifié au retour sur l'onglet (par exemple après le paiement) et toutes les 15 minutes.
  useEffect(() => {
    const vis = () => { if (document.visibilityState === "visible" && Date.now() - last.current > 20_000) void check(); };
    document.addEventListener("visibilitychange", vis); window.addEventListener("focus", vis);
    const id = window.setInterval(() => void check(), 15 * 60_000);
    return () => { document.removeEventListener("visibilitychange", vis); window.removeEventListener("focus", vis); window.clearInterval(id); };
  }, [check]);

  if (st.phase === "loading") return <Shell><p className="text-center text-[14px] text-muted" role="status">Vérification de ton accès…</p></Shell>;
  if (st.phase === "error") return (
    <Shell>
      <div role="alert" className="flex items-start gap-2 rounded-xl border-2 border-bad/40 bg-bad/8 px-3 py-2.5 text-[13px] text-bad"><AlertTriangle size={15} className="mt-0.5 shrink-0" /><div>{st.message}{st.detail && <p className="mt-1 break-all font-mono text-[11px] opacity-80" translate="no">{st.detail}</p>}</div></div>
      <div className="mt-4 flex flex-wrap gap-2"><Btn variant="primary" onClick={() => void check()} disabled={busy}>Réessayer</Btn><Btn variant="ghost" onClick={onSignOut}>Se déconnecter</Btn></div>
    </Shell>);
  if (st.ent.access === "none") return <SubscribeScreen ent={st.ent} token={session.access_token} paid={paid} busy={busy} onCheck={() => void check()} onSignOut={onSignOut} />;
  const checkout = () => { void checkoutUrl(PLANS[0], token.current).then((url) => window.location.assign(url.includes("/checkout/ch_") ? url : `${url}?email=${encodeURIComponent(st.ent.email)}`)); };
  return <EntCtx.Provider value={{ ent: st.ent, offline: st.offline, refresh: () => void check(), checkout }}>{children}<TrialBanner /></EntCtx.Provider>;
}

function Shell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  useEffect(() => { document.title = "Accès · Kardo"; }, []);
  return (
    <div className="min-h-full bg-bg px-4 py-6 sm:py-10" style={{ paddingLeft: "max(16px, env(safe-area-inset-left, 0px))", paddingRight: "max(16px, env(safe-area-inset-right, 0px))" }}>
      <div className="mx-auto flex max-w-4xl items-center justify-between"><Logo /></div>
      <main className={`relative mx-auto mt-8 ${wide ? "max-w-4xl" : "max-w-md"}`}>{wide && <><Coin3D size={64} className="absolute -left-10 -top-8 z-10 hidden lg:block" /><Star3D size={44} className="absolute -right-8 top-24 z-10 hidden lg:block" /></>}<div className="inked rounded-[24px] bg-panel p-6 text-fg sm:p-8 animate-pop">{children}</div></main>
    </div>
  );
}

function SubscribeScreen({ ent, token, paid, busy, onCheck, onSignOut }: { ent: Entitlement; token: string; paid: boolean; busy: boolean; onCheck: () => void; onSignOut: () => void }) {
  const [opened, setOpened] = useState(false);
  const [going, setGoing] = useState(false);
  const open = async (plan: (typeof PLANS)[number]) => { setGoing(true); setOpened(true); const url = await checkoutUrl(plan, token); window.location.assign(url.includes("/checkout/ch_") ? url : `${url}?email=${encodeURIComponent(ent.email)}`); };
  return (
    <Shell wide>
      {paid && <p role="status" className="mb-3 rounded-xl border-2 border-fg bg-hi px-3 py-2 text-[13px] font-semibold text-[rgb(24_22_46)]">Paiement reçu : vérification de ton accès en cours…</p>}
      <h1 className="font-display text-[28px] font-extrabold tracking-tight">{`Ton essai gratuit de ${TRIAL_DAYS} jours est terminé`}</h1>
      <p className="mt-1 text-[14px] text-muted">Planning, révisions, budget, ménage, focus et sommeil. Un seul paiement, et tu gardes Kardo pour toute la vie : pas d'abonnement, pas de renouvellement.</p>
      <div className="mt-6 grid gap-4">
        {PLANS.map((p) => (
          <div key={p.key} className="tint-4 mx-auto flex w-full max-w-md rotate-[1deg] flex-col rounded-2xl border-[3px] border-fg p-6 shadow-[7px_7px_0_0_rgb(var(--accent))]" data-testid={`plan-${p.key}`}>
            <div className="flex items-center justify-between"><h2 className="font-display text-[18px] font-extrabold">{p.title}</h2><span className="pulse3d rounded-full border-2 border-fg bg-hi px-2 py-0.5 text-[11px] font-bold text-[rgb(24_22_46)]">Paiement unique</span></div>
            <p className="mt-3 font-display text-[44px] font-extrabold leading-none">{p.price}<span className="ml-1.5 text-[14px] font-semibold text-muted">{p.per}</span></p>
            <p className="mt-1 text-[12px] text-muted">{p.note}</p>
            <ul className="mt-3 flex flex-col gap-1.5 text-[13px]">
              {["Accès à vie, sans abonnement", "Toutes les fonctions, sans limite", "Synchronisé sur tous tes appareils", "Mises à jour incluses"].map((t) => <li key={t} className="flex items-center gap-2"><Check size={13} strokeWidth={3} className="text-ok" />{t}</li>)}
            </ul>
            <Btn variant="primary" className="mt-4 w-full" onClick={() => void open(p)} disabled={going}>{going ? "Redirection…" : "Débloquer à vie"}</Btn>
          </div>))}
      </div>
      <p className="mt-4 text-[12px] text-muted"><b className="text-fg">Important :</b> au moment de payer chez Whop, utilise exactement la même adresse e-mail que ton compte : <b className="text-fg">{ent.email}</b>. Avec une autre adresse, ton achat ne sera pas reconnu. Le paiement est géré de façon sécurisée par Whop ; en cas de souci, écris-nous depuis la page Support.</p>
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <Btn variant="ghost" onClick={onCheck} disabled={busy} data-testid="paywall-check">{busy ? "Vérification…" : opened ? "J'ai terminé le paiement : vérifier" : "J'ai déjà payé : vérifier"}</Btn>
        <Btn variant="ghost" onClick={onSignOut}>Se déconnecter</Btn>
        <span className="ml-auto text-[11px] text-muted"><a className="underline" href={`${BASE}conditions`}>Conditions</a> · <a className="underline" href={`${BASE}confidentialite`}>Confidentialité</a></span>
      </div>
    </Shell>
  );
}
