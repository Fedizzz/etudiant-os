/* Administration : modération des avis d'étudiants (approuver, refuser, masquer). */
import React, { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Btn, Card, Empty, Pill, Select, Sparkles } from "./StudentOS.tsx";
import { adminReviews, adminSetReview, type AdminReview } from "./reviewsApi.ts";
import { supportError } from "./supportApi.ts";

const TONE = { pending: "warn", approved: "ok", rejected: "bad", hidden: "muted" } as const;
const LABEL = { pending: "En attente", approved: "Approuvé", rejected: "Refusé", hidden: "Masqué" } as const;

export const ReviewsAdmin: React.FC<{ sb: SupabaseClient }> = ({ sb }) => {
  const [status, setStatus] = useState("pending");
  const [rows, setRows] = useState<AdminReview[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(() => { setErr(null); adminReviews(sb, status || undefined).then(setRows).catch((e) => setErr(supportError(e))); }, [sb, status]);
  useEffect(load, [load]);
  const decide = async (id: string, to: AdminReview["status"]) => { setBusy(id); try { await adminSetReview(sb, id, to); load(); } catch (e) { setErr(supportError(e)); } finally { setBusy(null); } };
  return (
    <div className="flex flex-col gap-4" data-testid="reviews-admin">
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Filtrer par statut" value={status} onChange={(e) => setStatus(e.target.value)} className="w-48"><option value="pending">En attente</option><option value="approved">Approuvés</option><option value="hidden">Masqués</option><option value="rejected">Refusés</option><option value="">Tous</option></Select>
        <Btn size="sm" variant="ghost" onClick={load}>Actualiser</Btn>
      </div>
      {err && <p role="alert" className="rounded-xl bg-bad/10 p-3 text-sm text-bad">{err}</p>}
      {rows === null ? <p className="text-sm text-muted">Chargement…</p> : !rows.length ? <Empty icon={<Sparkles size={22} />} title="Aucun avis ici" hint="Les avis envoyés par les étudiants apparaissent ici pour validation." /> : (
        <ul className="flex flex-col gap-3">{rows.map((r) => (
          <li key={r.id}><Card>
            <div className="flex flex-wrap items-center gap-2"><span aria-label={`${r.rating} sur 5`} className="font-display text-lg tracking-tight text-warn">{"★".repeat(r.rating)}<span className="text-line">{"★".repeat(5 - r.rating)}</span></span>
              <Pill tone={TONE[r.status]}>{LABEL[r.status]}</Pill><span className="text-xs text-muted">{new Date(r.created_at).toLocaleDateString("fr-FR")} · {r.email ?? "compte supprimé"}</span></div>
            <p className="mt-2 text-[14px] leading-relaxed">« {r.body} »</p>
            <p className="mt-1 text-[13px] font-semibold">{r.display_name}{r.school ? <span className="font-normal text-muted"> · {r.school}</span> : null}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {r.status !== "approved" && <Btn size="sm" variant="primary" disabled={busy === r.id} onClick={() => void decide(r.id, "approved")}>Approuver</Btn>}
              {r.status !== "rejected" && <Btn size="sm" disabled={busy === r.id} onClick={() => void decide(r.id, "rejected")}>Refuser</Btn>}
              {r.status === "approved" && <Btn size="sm" variant="ghost" disabled={busy === r.id} onClick={() => void decide(r.id, "hidden")}>Masquer</Btn>}
            </div>
          </Card></li>))}</ul>)}
    </div>
  );
};
