/* Démo interactive de la landing : on coche des tâches, on règle ses heures disponibles, et le planning se recalcule en direct. */
import React, { useMemo, useState } from "react";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";

const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven"];
const TASKS = [
  { id: "tp", label: "Rapport de TP", hours: 3, due: 2, color: "#3448f0" },
  { id: "rev", label: "Réviser l'algèbre", hours: 4, due: 4, color: "#ec4f8e" },
  { id: "lec", label: "Fiche de lecture", hours: 1, due: 1, color: "#0f9d76" },
  { id: "oral", label: "Préparer l'oral", hours: 2, due: 3, color: "#d9822b" },
];

export function planDemo(on: string[], cap: number) {
  const left = DAYS.map(() => cap), days: { id: string; n: number }[][] = DAYS.map(() => []);
  const over: string[] = [];
  for (const t of [...TASKS].filter((x) => on.includes(x.id)).sort((a, b) => a.due - b.due)) {
    for (let h = 0; h < t.hours; h++) {
      const d = left.findIndex((l, i) => l > 0 && i <= t.due);
      if (d < 0) { if (!over.includes(t.id)) over.push(t.id); continue; }
      left[d]--; days[d].push({ id: t.id, n: h });
    }
  }
  return { days, over };
}

export const PlannerDemo: React.FC = () => {
  const [on, setOn] = useState<string[]>(["tp", "rev", "lec"]);
  const [cap, setCap] = useState(3);
  const reduce = useReducedMotion();
  const { days, over } = useMemo(() => planDemo(on, cap), [on, cap]);
  const toggle = (id: string) => setOn((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  return (
    <div className="inked rounded-[26px] bg-panel p-5 sm:p-7" data-testid="planner-demo">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,320px)_1fr]">
        <div>
          <p className="font-display text-lg font-bold">1. Choisis tes tâches</p>
          <ul className="mt-3 flex flex-col gap-2">
            {TASKS.map((t) => { const checked = on.includes(t.id); return (
              <li key={t.id}><label className="inked flex cursor-pointer items-center gap-3 rounded-xl bg-panel px-3 py-2 text-[13px]" style={{ boxShadow: "2px 2px 0 0 rgb(var(--ink))" }}>
                <input type="checkbox" checked={checked} onChange={() => toggle(t.id)} className="h-4 w-4" style={{ accentColor: t.color }} />
                <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: t.color }} />
                <span className="min-w-0 flex-1 truncate font-semibold">{t.label}</span>
                <span className="shrink-0 font-mono text-[11px] text-muted">{t.hours} h · pour {DAYS[t.due].toLowerCase()}.</span>
              </label></li>); })}
          </ul>
          <p className="mt-5 font-display text-lg font-bold">2. Règle ton temps libre</p>
          <label className="mt-2 flex items-center gap-3 text-[13px]"><span className="w-28 shrink-0">{cap} h par jour</span>
            <input type="range" min={1} max={6} value={cap} onChange={(e) => setCap(Number(e.target.value))} aria-label="Heures disponibles par jour" className="w-full" style={{ accentColor: "rgb(var(--accent))" }} /></label>
        </div>
        <div>
          <p className="font-display text-lg font-bold">3. Kardo planifie</p>
          <LayoutGroup>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {DAYS.map((d, i) => (
                <div key={d} className="min-h-[170px] rounded-xl border-2 border-dashed border-line bg-sunken/60 p-1.5">
                  <p className="mb-1.5 text-center font-mono text-[11px] font-bold uppercase text-muted">{d}</p>
                  <div className="flex flex-col gap-1">
                    {days[i].map((b) => { const t = TASKS.find((x) => x.id === b.id)!; return (
                      <motion.div key={`${b.id}-${b.n}`} layout={!reduce} initial={reduce ? false : { opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 34 }}
                        className="truncate rounded-lg border-2 border-fg px-1.5 py-1 text-[10px] font-bold text-white sm:text-[11px]" style={{ background: t.color }} title={t.label}>{t.label}</motion.div>); })}
                  </div>
                </div>))}
            </div>
          </LayoutGroup>
          <p className={`mt-3 text-[13px] font-semibold ${over.length ? "text-bad" : "text-ok"}`} aria-live="polite">
            {over.length ? `Surcharge : ${over.map((id) => TASKS.find((t) => t.id === id)!.label).join(", ")} ne tien${over.length > 1 ? "nent" : "t"} pas avant l'échéance. Ajoute des heures ou décoche une tâche.` : on.length ? "Tout tient avant les échéances. Rien n'est en retard." : "Coche au moins une tâche pour voir le planning."}
          </p>
        </div>
      </div>
    </div>
  );
};
