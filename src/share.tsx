/* Partage d'un emploi du temps par lien, sans serveur : les créneaux sont encodés dans le fragment de l'URL (#d=…),
 * jamais envoyés à un serveur. Page publique en lecture seule. */
import React, { useMemo } from "react";
import type { AppState } from "./core.ts";
import { DAYS_LONG, toMin } from "./core.ts";
import { Btn } from "./base.tsx";
import { LogoMark } from "./decor.tsx";
import { BASE } from "./supabase.ts";
import type { Route } from "./router.ts";

interface SharedSlot { d: number; s: string; e: string; t: string; r: string; k: string }
export interface SharedPlan { v: 1; n: string; slots: SharedSlot[] }

const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

/** Emploi du temps hebdomadaire (cours) → lien. Les tâches, notes et dépenses ne sont jamais incluses. */
export function planFromState(s: AppState): SharedPlan {
  const slots = s.classes.map((c) => { const co = s.courses.find((x) => x.id === c.courseId); return { d: c.day, s: c.start, e: c.end, t: (co?.name ?? "Cours").slice(0, 60), r: (c.room ?? "").slice(0, 30), k: co?.color ?? "#3448f0" }; });
  return { v: 1, n: s.settings.name === "Moi" ? "" : s.settings.name.slice(0, 40), slots };
}
export const shareUrl = (plan: SharedPlan): string => `${window.location.origin}${BASE}partage#d=${b64(JSON.stringify(plan))}`;
export function readShared(hash: string): SharedPlan | null {
  try {
    const m = /(?:^|[#&])d=([\w-]+)/.exec(hash); if (!m) return null;
    const p = JSON.parse(unb64(m[1])) as SharedPlan;
    if (p.v !== 1 || !Array.isArray(p.slots) || p.slots.length > 200) return null;
    const ok = (x: SharedSlot) => Number.isInteger(x.d) && x.d >= 0 && x.d < 7 && /^\d{2}:\d{2}$/.test(x.s) && /^\d{2}:\d{2}$/.test(x.e) && typeof x.t === "string" && /^#[0-9a-f]{6}$/i.test(x.k);
    return { v: 1, n: typeof p.n === "string" ? p.n.slice(0, 40) : "", slots: p.slots.filter(ok).map((x) => ({ d: x.d, s: x.s, e: x.e, t: String(x.t).slice(0, 60), r: typeof x.r === "string" ? x.r.slice(0, 30) : "", k: x.k })) };
  } catch { return null; }
}

export const SharePage: React.FC<{ go: (r: Route) => void }> = ({ go }) => {
  const plan = useMemo(() => readShared(window.location.hash), []);
  return (
    <div className="min-h-full bg-bg px-4 py-8 text-fg sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center gap-3"><LogoMark size={40} /><div><h1 className="font-display text-2xl font-extrabold">{plan?.n ? `Emploi du temps de ${plan.n}` : "Emploi du temps partagé"}</h1><p className="text-sm text-muted">Partagé avec Kardo · lecture seule</p></div></div>
        {!plan || !plan.slots.length ? <p className="inked rounded-2xl bg-panel p-6 text-sm text-muted">Ce lien de partage est invalide ou vide. Demande à ton ami de le recréer depuis Kardo.</p> : (
          <div className="flex flex-col gap-3">
            {DAYS_LONG.map((name, d) => { const day = plan.slots.filter((x) => x.d === d).sort((a, b) => toMin(a.s) - toMin(b.s)); if (!day.length) return null; return (
              <section key={d} className="inked rounded-[20px] bg-panel p-4"><h2 className="mb-2 font-display text-base font-bold">{name}</h2>
                <ul className="flex flex-col gap-2">{day.map((x, i) => (<li key={i} className="flex items-center gap-3 rounded-xl bg-sunken px-3 py-2 text-[13px]"><span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: x.k }} /><span className="font-mono text-[12px] tabular-nums text-muted">{x.s} – {x.e}</span><span className="min-w-0 flex-1 truncate font-semibold">{x.t}</span>{x.r && <span className="text-[12px] text-muted">{x.r}</span>}</li>))}</ul></section>); })}
          </div>)}
        <div className="mt-8 flex flex-wrap items-center gap-3"><Btn variant="primary" className="h-11 px-5 text-[15px]" onClick={() => go({ name: "landing" })}>Créer mon propre planning avec Kardo</Btn></div>
      </div>
    </div>
  );
};
