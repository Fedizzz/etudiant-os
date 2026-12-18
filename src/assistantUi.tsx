/* Kardo — assistant IA : bouton flottant + conversation (texte ou voix). L'IA propose des actions, l'application les exécute et
 * les affiche avec un bouton « Annuler ». Disponible dans la version avec compte (serveur Whop). */
import React, { useCallback, useEffect, useRef, useState } from "react";
import type { Action, AppState } from "./core.ts";
import { applyCall, assistantContext, type AppliedView, type ToolCall } from "./assistant.ts";
import { getLang, LANGS } from "./i18n.tsx";
import { ENTITLEMENT_URL, SB_KEY, supabase } from "./supabase.ts";

interface Msg { role: "user" | "assistant"; text: string; /** Message de l'application (traduisible), par opposition au texte de l'IA ou de l'utilisateur. */ sys?: boolean; applied?: { view?: AppliedView; error?: string }[]; undo?: () => void }
interface SR { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }
const SPEECH_LANG = { fr: "fr-FR", en: "en-US", es: "es-ES", ar: "ar-SA" } as const;
const getSR = (): (new () => SR) | null => { const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }; return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null; };
const locale = () => LANGS.find((l) => l.k === getLang())?.locale ?? "fr-FR";
const REC: Record<string, string> = { daily: "chaque jour", weekly: "chaque semaine", biweekly: "une semaine sur deux", monthly: "chaque mois" };
function AppliedLine({ v }: { v: AppliedView }) {
  const loc = locale(), d = v.date ? new Date(`${v.date}T12:00:00`).toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short" }) : "";
  const wd = v.day !== undefined ? new Date(2026, 0, 5 + v.day).toLocaleDateString(loc, { weekday: "long" }) : "";
  return <p className="mt-1 text-[13px] font-semibold">✓ <span>{v.label}</span> <span translate="no">« {v.title} »</span>{(d || v.time || v.rec || v.detail) && <span translate="no" className="font-normal"> · {[d, v.time, v.detail, wd].filter(Boolean).join(" · ")}</span>}{v.rec && <span className="font-normal"> · {REC[v.rec] ?? v.rec}</span>}</p>;
}
const ASSISTANT_URL = ENTITLEMENT_URL.replace(/entitlement(\/?)$/, "assistant$1");
const EXAMPLES = ["Ajoute : appeler la banque demain à 14h", "Ménage de la salle de bain tous les samedis", "J'ai dépensé 12 € au resto hier", "Rappelle-moi de rendre mon rapport vendredi"];

export function Assistant({ state, dispatch }: { state: AppState; dispatch: React.Dispatch<Action> }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [available, setAvailable] = useState(false);
  const rec = useRef<SR | null>(null), end = useRef<HTMLDivElement>(null), stateRef = useRef(state);
  stateRef.current = state;
  // L'assistant n'apparaît que si le serveur l'a activé (clé IA configurée) et que le compte y a droit.
  useEffect(() => {
    if (!supabase) return; let alive = true;
    void (async () => {
      try {
        const { data } = await supabase!.auth.getSession(); const t = data.session?.access_token; if (!t) return;
        const r = await fetch(ASSISTANT_URL, { method: "POST", headers: { authorization: `Bearer ${t}`, apikey: SB_KEY, "content-type": "application/json" }, body: JSON.stringify({ ping: true }), signal: AbortSignal.timeout(10000) });
        if (alive && r.ok) setAvailable(true);
      } catch { /* hors ligne ou serveur sans assistant : bouton masqué */ }
    })();
    return () => { alive = false; };
  }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, busy, open]);
  useEffect(() => () => { try { rec.current?.stop(); } catch { /* déjà arrêté */ } }, []);

  const send = useCallback(async (raw: string) => {
    const q = raw.trim(); if (!q || busy || !supabase) return;
    setNote(null); setText(""); setBusy(true);
    const history = msgs.map((m) => ({ role: m.role, content: m.text || "(fait)" }));
    setMsgs((m) => [...m.map((x) => ({ ...x, undo: undefined })), { role: "user", text: q }]);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token; if (!token) throw new Error("session");
      const now = new Date(), prev = stateRef.current;
      const r = await fetch(ASSISTANT_URL, { method: "POST", headers: { authorization: `Bearer ${token}`, apikey: SB_KEY, "content-type": "application/json" }, signal: AbortSignal.timeout(35000),
        body: JSON.stringify({ messages: [...history, { role: "user", content: q }], context: assistantContext(prev, now), lang: getLang(), today: `${now.toISOString().slice(0, 10)} (${now.toLocaleDateString("fr-FR", { weekday: "long" })})` }) });
      const j = await r.json().catch(() => ({})) as { reply?: string; calls?: ToolCall[]; error?: string; remaining?: number | null; limit?: number };
      if (!r.ok) {
        const e = j.error === "daily_limit" ? `Limite du jour atteinte (${j.limit ?? 30} messages). Reviens demain !` : j.error === "subscription_required" ? "Ton accès a expiré : débloque Kardo pour utiliser l'assistant."
          : j.error === "assistant_unavailable" ? "L'assistant n'est pas encore activé sur ce site." : "L'assistant est indisponible pour l'instant. Réessaie dans un moment.";
        setMsgs((m) => [...m, { role: "assistant", text: e, sys: true }]); return;
      }
      const applied: { view?: AppliedView; error?: string }[] = []; let changed = false;
      for (const c of j.calls ?? []) {
        const res = applyCall(stateRef.current, { name: c.name, input: (c.input ?? {}) as Record<string, unknown> }, now);
        if (res.ok) { res.actions.forEach((a) => dispatch(a)); applied.push({ view: res.view }); changed = true; } else applied.push({ error: res.error });
      }
      setMsgs((m) => [...m, { role: "assistant", text: j.reply || (applied.length ? "" : "Je n'ai rien compris, peux-tu reformuler ?"), sys: !j.reply, applied, ...(changed ? { undo: () => { dispatch({ type: "replace", state: prev }); setMsgs((x) => [...x.map((y): Msg => ({ ...y, undo: undefined })), { role: "assistant", text: "C'est annulé.", sys: true }]); } } : {}) }]);
      if (typeof j.remaining === "number" && j.remaining <= 5) setNote(`Il te reste ${j.remaining} message${j.remaining > 1 ? "s" : ""} aujourd'hui.`);
    } catch { setMsgs((m) => [...m, { role: "assistant", text: "Connexion impossible. Vérifie ta connexion puis réessaie.", sys: true }]); }
    finally { setBusy(false); }
  }, [busy, msgs, dispatch]);

  const toggleMic = () => {
    if (listening) { try { rec.current?.stop(); } catch { /* ok */ } return; }
    const C = getSR(); if (!C) { setNote("La dictée vocale n'est pas disponible sur ce navigateur : écris ton message."); return; }
    const r = new C(); rec.current = r; r.lang = SPEECH_LANG[getLang()]; r.interimResults = true; r.continuous = false;
    let finalText = "";
    r.onresult = (e) => { let t = ""; for (let i = 0; i < e.results.length; i++) { t += e.results[i][0].transcript; if (e.results[i].isFinal) finalText = t; } setText(t); };
    r.onerror = (e) => { setListening(false); if (e.error === "not-allowed" || e.error === "service-not-allowed") setNote("Autorise le micro dans ton navigateur pour parler à l'assistant."); };
    r.onend = () => { setListening(false); const t = finalText.trim(); if (t) void send(t); };
    try { r.start(); setListening(true); setNote(null); } catch { setListening(false); }
  };

  if (!supabase || !available) return null;
  return (
    <>
      {open && (
        <div role="dialog" aria-label="Assistant" className="inked fixed z-[68] flex max-h-[80dvh] flex-col rounded-[22px] bg-panel text-fg animate-pop sm:w-[390px]"
          style={{ left: "max(12px, env(safe-area-inset-left, 0px))", right: "max(12px, env(safe-area-inset-right, 0px))", bottom: "calc(84px + var(--tabbar-h, 0px) + env(safe-area-inset-bottom, 0px))" }}>
          <header className="flex items-center justify-between gap-2 border-b-2 border-dashed border-line px-4 py-3">
            <div className="min-w-0"><p className="font-display text-[16px] font-extrabold leading-tight">Assistant Kardo <span className="ml-1 rounded-full border border-line bg-hi/60 px-2 py-0.5 align-middle font-sans text-[10px] font-bold uppercase tracking-wide text-[#18162e]">bêta</span></p>
              <p className="text-[12px] text-muted">Dis-moi quoi ajouter, cocher ou reporter.</p></div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fermer" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[20px] leading-none text-muted hover:bg-sunken">×</button>
          </header>
          <div className="min-h-[140px] flex-1 space-y-2.5 overflow-y-auto px-4 py-3" aria-live="polite">
            {!msgs.length && <div className="space-y-2"><p className="text-[13px] text-muted">Écris ou utilise le micro 🎙️ :</p>
              {EXAMPLES.map((x) => <button key={x} type="button" onClick={() => void send(x)} className="block w-full rounded-xl border border-line bg-sunken px-3 py-2 text-left text-[13px] hover:border-fg/60">{x}</button>)}</div>}
            {msgs.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div translate={m.sys ? undefined : "no"} className={`max-w-[88%] rounded-2xl border-2 px-3 py-2 text-[14px] leading-snug ${m.role === "user" ? "border-fg bg-accent text-onaccent" : "border-line bg-sunken"}`}>
                  {m.text && <p>{m.text}</p>}
                  {m.applied?.map((a, k) => a.view ? <AppliedLine key={k} v={a.view} /> : <p key={k} className="mt-1 text-[13px] text-bad">⚠ <span>{a.error}</span></p>)}
                  {m.undo && <button type="button" onClick={m.undo} className="mt-1.5 text-[12px] font-semibold underline">Annuler</button>}
                </div>
              </div>))}
            {busy && <p className="text-[13px] text-muted" role="status">Je réfléchis…</p>}
            <div ref={end} />
          </div>
          {note && <p className="px-4 pb-1 text-[12px] text-muted" role="status">{note}</p>}
          <form onSubmit={(e) => { e.preventDefault(); void send(text); }} className="flex items-center gap-2 border-t-2 border-dashed border-line p-3">
            <button type="button" onClick={toggleMic} aria-label={listening ? "Arrêter l'écoute" : "Parler"} aria-pressed={listening} className={`press grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-fg text-[18px] ${listening ? "bg-pink text-white animate-pulse" : "bg-hi text-[#18162e]"}`}>🎙️</button>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder={listening ? "Je t'écoute…" : "Écris ton message…"} maxLength={500} enterKeyHint="send" className="min-h-[44px] min-w-0 flex-1 rounded-xl border-2 border-line bg-bg px-3 text-[15px] outline-none focus:border-fg" />
            <button type="submit" disabled={busy || !text.trim()} className="press min-h-[44px] shrink-0 rounded-xl border-2 border-fg bg-accent px-3.5 text-[14px] font-semibold text-onaccent disabled:opacity-50">Envoyer</button>
          </form>
        </div>)}
      <button type="button" onClick={() => setOpen(!open)} aria-label="Assistant" aria-expanded={open}
        className="press fixed z-[69] grid h-14 w-14 place-items-center rounded-2xl border-[3px] border-fg bg-pink text-[24px] text-white shadow-[4px_4px_0_0_rgb(var(--ink))]"
        style={{ right: "max(16px, env(safe-area-inset-right, 0px))", bottom: "calc(16px + var(--tabbar-h, 0px) + env(safe-area-inset-bottom, 0px))" }}>{open ? "×" : "✨"}</button>
    </>
  );
}
