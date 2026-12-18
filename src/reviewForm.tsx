/* Formulaire « Laisser un avis » (Réglages) et invitation unique sur le tableau de bord. L'avis est modéré avant d'apparaître sur la landing. */
import React, { useEffect, useState } from "react";
import { Btn, Field, Input } from "./base.tsx";
import { supabase } from "./supabase.ts";
import { deleteMyReview, myReview, submitReview, type MyReview } from "./reviewsApi.ts";
import { supportError } from "./supportApi.ts";

const STATUS_TEXT: Record<MyReview["status"], string> = {
  pending: "Merci ! Ton avis est en cours de relecture : il s'affichera sur le site une fois validé.",
  approved: "Ton avis est publié sur le site. Merci !",
  rejected: "Ton avis n'a pas été retenu. Tu peux le modifier et le renvoyer.",
  hidden: "Ton avis n'est plus affiché sur le site. Tu peux le modifier et le renvoyer.",
};

const Card: React.FC<{ title: string; className?: string; children: React.ReactNode }> = ({ title, className, children }) => (
  <section className={`inked min-w-0 rounded-[20px] bg-panel ${className ?? ""}`}><h3 className="px-5 pt-4 font-display text-[15px] font-bold">{title}</h3><div className="p-5 pt-3">{children}</div></section>
);
export const ReviewCard: React.FC<{ name: string; onDone?: () => void }> = ({ name, onDone }) => {
  const sb = supabase;
  const [mine, setMine] = useState<MyReview | null | undefined>(undefined);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [f, setF] = useState({ rating: 5, body: "", display_name: name.trim() && name.trim() !== "Moi" ? name.trim() : "", school: "", consent: false });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (!sb) { setSignedIn(false); return; }
    sb.auth.getSession().then(({ data }) => {
      setSignedIn(!!data.session);
      if (!data.session) return;
      myReview(sb).then((r) => { setMine(r); if (r) setF({ rating: r.rating, body: r.body, display_name: r.display_name, school: r.school ?? "", consent: true }); }).catch(() => setMine(null));
    });
  }, [sb]);
  if (!sb || signedIn === false) return <Card title="Laisser un avis"><p className="text-xs text-muted">Connecte-toi à ton compte Kardo pour laisser un avis.</p></Card>;
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(null); setBusy(true);
    try { await submitReview(sb, f); setMine({ ...f, school: f.school || null, status: "pending" }); setMsg({ ok: true, text: STATUS_TEXT.pending }); onDone?.(); }
    catch (er) { setMsg({ ok: false, text: supportError(er) === "Action non autorisée." ? String((er as { message?: string }).message ?? "") || "Action non autorisée." : supportError(er) }); }
    finally { setBusy(false); }
  };
  const remove = async () => { setBusy(true); try { await deleteMyReview(sb); setMine(null); setF((x) => ({ ...x, body: "", consent: false })); setMsg({ ok: true, text: "Avis supprimé." }); } catch (er) { setMsg({ ok: false, text: supportError(er) }); } finally { setBusy(false); } };
  return (
    <Card title="Laisser un avis" className="lg:col-span-2">
      <p className="text-xs text-muted">Ton avis aide d'autres étudiants à choisir. Il est relu avant d'être affiché sur le site, avec uniquement le prénom et la filière que tu indiques.</p>
      {mine && <p className="mt-2 rounded-xl bg-sunken p-2.5 text-[13px] font-semibold">{STATUS_TEXT[mine.status]}</p>}
      <form onSubmit={send} className="mt-3 grid gap-3 sm:grid-cols-2">
        <fieldset className="sm:col-span-2"><legend className="mb-1 text-[11px] font-medium uppercase tracking-wider text-muted">Ta note</legend>
          <div className="flex gap-1" role="radiogroup" aria-label="Note sur 5">{[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={f.rating === n} aria-label={`${n} sur 5`} onClick={() => setF({ ...f, rating: n })} className={`press text-3xl leading-none ${n <= f.rating ? "text-warn" : "text-line"}`}>★</button>))}</div></fieldset>
        <Field label="Ton avis (20 à 400 caractères)" htmlFor="rv-body" className="sm:col-span-2"><textarea id="rv-body" required minLength={20} maxLength={400} rows={4} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} className="w-full rounded-xl border-2 border-line bg-panel px-3 py-2 text-[13px] outline-none focus:border-accent" placeholder="Ce que Kardo t'apporte au quotidien…" /></Field>
        <Field label="Prénom affiché" htmlFor="rv-name"><Input id="rv-name" required maxLength={40} value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} /></Field>
        <Field label="Filière (facultatif)" htmlFor="rv-school"><Input id="rv-school" maxLength={60} placeholder="L2 Éco, Lyon" value={f.school} onChange={(e) => setF({ ...f, school: e.target.value })} /></Field>
        <label className="flex items-start gap-2 text-[13px] sm:col-span-2"><input type="checkbox" required checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} className="mt-0.5 h-4 w-4 accent-[rgb(var(--accent))]" />J'accepte que mon avis, mon prénom et ma filière soient affichés publiquement sur le site Kardo.</label>
        {msg && <p role="status" className={`text-[13px] font-semibold sm:col-span-2 ${msg.ok ? "text-ok" : "text-bad"}`}>{msg.text}</p>}
        <div className="flex flex-wrap gap-2 sm:col-span-2"><Btn type="submit" variant="primary" disabled={busy}>{mine ? "Mettre à jour mon avis" : "Envoyer mon avis"}</Btn>{mine && <Btn type="button" variant="ghost" disabled={busy} onClick={() => void remove()}>Supprimer mon avis</Btn>}</div>
      </form>
    </Card>
  );
};
