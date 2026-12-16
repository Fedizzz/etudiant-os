/* Kardo — assistant IA : transforme les appels d'outils proposés par l'IA en actions de l'application (logique pure, testée),
 * et résume les données de l'utilisateur pour le contexte. Toute entrée de l'IA est validée : rien n'est appliqué à l'aveugle. */
import { addDays, iso, parseISO, toHHMM, toMin, todayISO, uid, weekday, norm, DAYS_LONG, type Action, type AppState, type Chore, type Habit, type HabitCat, type Priority, type Task, type Todo, type TodoKind } from "./core.ts";

export interface ToolCall { id?: string; name: string; input: Record<string, unknown> }
/** Résumé structuré d'une action appliquée : l'interface le met en forme dans la langue de l'utilisateur. */
export interface AppliedView { label: string; title: string; date?: string; time?: string; rec?: string; day?: number; detail?: string }
export type Applied = { ok: true; actions: Action[]; text: string; view: AppliedView; destructive?: boolean } | { ok: false; error: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const s = (v: unknown, max = 200) => typeof v === "string" ? v.trim().slice(0, max) : "";
const date = (v: unknown) => { const x = s(v, 10); return DATE.test(x) && !Number.isNaN(+parseISO(x)) && iso(parseISO(x)) === x ? x : ""; };
const time = (v: unknown) => { const x = s(v, 5); return TIME.test(x) ? x : ""; };
const int = (v: unknown, lo: number, hi: number, d: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const prio = (v: unknown): Priority => int(v, 1, 3, 2) as Priority;
const fmt = (d: string) => parseISO(d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });

/** Contexte (texte compact) envoyé à l'IA : identifiants et intitulés des éléments en cours, pour qu'elle puisse les désigner. */
export function assistantContext(st: AppState, now = new Date()): string {
  const today = iso(now), out: string[] = [];
  out.push(`Prénom : ${st.settings.name || "—"} · devise : ${st.settings.currency}`);
  out.push(`Cours : ${st.courses.slice(0, 20).map((c) => `${c.name} (${c.code})`).join(" ; ") || "aucun"}`);
  const tasks = st.tasks.filter((t) => t.status !== "done").sort((a, b) => (a.deadline || "9").localeCompare(b.deadline || "9")).slice(0, 40);
  out.push(`Devoirs/examens en cours (id | titre | type | échéance) :\n${tasks.map((t) => `${t.id} | ${t.title.slice(0, 80)} | ${t.kind} | ${t.deadline || "—"}`).join("\n") || "aucun"}`);
  const todos = (st.todos ?? []).filter((t) => !t.done).slice(0, 40);
  out.push(`Tâches perso à faire (id | texte | jour) :\n${todos.map((t) => `${t.id} | ${t.text.slice(0, 80)} | ${t.due ?? "—"}`).join("\n") || "aucune"}`);
  const chores = st.chores.filter((c) => !c.shared).slice(0, 30);
  out.push(`Corvées (id | nom | récurrence) :\n${chores.map((c) => `${c.id} | ${c.name.slice(0, 60)} | ${c.recurrence}${c.recurrence === "once" ? " " + (c.date ?? "") : c.recurrence === "daily" ? "" : " " + DAYS_LONG[c.day]}`).join("\n") || "aucune"}`);
  const horizon = iso(addDays(now, 14));
  const evs = st.events.filter((e) => e.date >= today && e.date <= horizon || e.recurrence !== "none").slice(0, 30);
  out.push(`Événements (id | titre | date | horaire) :\n${evs.map((e) => `${e.id} | ${e.title.slice(0, 60)} | ${e.date} | ${e.start}-${e.end}${e.recurrence !== "none" ? " (" + e.recurrence + ")" : ""}`).join("\n") || "aucun"}`);
  const habits = (st.habits ?? []).slice(0, 20);
  out.push(`Routines (id | nom) :\n${habits.map((h) => `${h.id} | ${h.emoji} ${h.name.slice(0, 60)}`).join("\n") || "aucune"}`);
  return out.join("\n\n");
}

const findCourse = (st: AppState, q: string) => { const k = norm(q); return k ? st.courses.find((c) => norm(c.code) === k || norm(c.name) === k) ?? st.courses.find((c) => norm(c.name).includes(k) || k.includes(norm(c.code))) : undefined; };

/** Valide et convertit un appel d'outil en actions du réducteur. `now` sert aux valeurs par défaut (aujourd'hui). */
export function applyCall(st: AppState, call: ToolCall, now = new Date()): Applied {
  const today = iso(now), a = call.input ?? {};
  switch (call.name) {
    case "add_todo": {
      const text = s(a.text); if (!text) return { ok: false, error: "intitulé manquant" };
      let due = date(a.due); const start = time(a.time); let end = time(a.end_time);
      if (start && !due) due = today;
      if (start && (!end || toMin(end) <= toMin(start))) end = toHHMM(toMin(start) + 30);
      const kinds: TodoKind[] = ["admin", "rdv", "appel", "achat", "santé", "perso", "autre"];
      const steps = Array.isArray(a.steps) ? a.steps.map((x) => s(x, 120)).filter(Boolean).slice(0, 12).map((t) => ({ id: uid(), text: t })) : [];
      const todo: Todo = { id: uid(), text, done: false, createdAt: today, priority: prio(a.priority), kind: kinds.includes(a.kind as TodoKind) ? a.kind as TodoKind : "perso",
        ...(due ? { due } : {}), ...(start ? { start, end } : {}), ...(s(a.note, 300) ? { note: s(a.note, 300) } : {}), ...(steps.length ? { steps } : {}) };
      return { ok: true, actions: [{ type: "todo/add", todo }], text: `Tâche « ${text} »${due ? ` · ${fmt(due)}` : ""}${start ? ` ${start}` : ""}`, view: { label: "Tâche ajoutée", title: text, ...(due ? { date: due } : {}), ...(start ? { time: start } : {}) } };
    }
    case "add_task": {
      const title = s(a.title); if (!title) return { ok: false, error: "intitulé manquant" };
      const kind = (["devoir", "examen", "projet", "perso"] as const).includes(a.kind as "devoir") ? a.kind as Task["kind"] : "devoir";
      const course = findCourse(st, s(a.course, 80));
      const deadline = date(a.deadline) || iso(addDays(now, 7));
      const task: Task = { id: uid(), title, courseId: course?.id ?? null, kind, status: "todo", deadline, estimate: int(a.estimate_minutes, 10, 1440, kind === "examen" ? 180 : 60), spent: 0, priority: prio(a.priority), createdAt: today };
      return { ok: true, actions: [{ type: "task/add", task }], text: `${kind === "examen" ? "Examen" : kind === "projet" ? "Projet" : "Devoir"} « ${title} »${course ? ` (${course.name})` : ""} · échéance ${fmt(deadline)}`, view: { label: kind === "examen" ? "Examen ajouté" : kind === "projet" ? "Projet ajouté" : "Devoir ajouté", title, date: deadline, ...(course ? { detail: course.name } : {}) } };
    }
    case "add_chore": {
      const name = s(a.name); if (!name) return { ok: false, error: "intitulé manquant" };
      const rec = (["once", "daily", "weekly", "biweekly"] as const).includes(a.recurrence as "once") ? a.recurrence as Chore["recurrence"] : "once";
      const d = date(a.date) || today, t = time(a.time);
      const day = rec === "once" ? weekday(parseISO(d)) : int(a.weekday, 0, 6, weekday(now));
      const chore: Chore = { id: uid(), name, recurrence: rec, day, ...(rec === "once" ? { date: d } : {}), minutes: int(a.minutes, 5, 480, 30), assignees: ["Moi"], done: [], ...(t ? { time: t } : {}) };
      return { ok: true, actions: [{ type: "chore/add", chore }], text: `Corvée « ${name} » · ${rec === "once" ? fmt(d) : rec === "daily" ? "chaque jour" : `${rec === "biweekly" ? "une semaine sur deux, " : "chaque "}${DAYS_LONG[day].toLowerCase()}`}`, view: { label: "Corvée ajoutée", title: name, ...(rec === "once" ? { date: d } : { rec, ...(rec !== "daily" ? { day } : {}) }), ...(t ? { time: t } : {}) } };
    }
    case "add_event": {
      const title = s(a.title), d = date(a.date), start = time(a.start); if (!title || !d || !start) return { ok: false, error: "titre, date ou heure invalide" };
      let end = time(a.end); if (!end || toMin(end) <= toMin(start)) end = toHHMM(toMin(start) + 60);
      const rec = (["none", "daily", "weekly", "biweekly", "monthly"] as const).includes(a.recurrence as "none") ? a.recurrence as "none" : "none";
      const until = rec !== "none" ? date(a.until) : "";
      return { ok: true, actions: [{ type: "event/add", event: { id: uid(), title, date: d, start, end, recurrence: rec, until: until || null } }], text: `Événement « ${title} » · ${fmt(d)} ${start}–${end}${rec !== "none" ? ` (${rec})` : ""}`, view: { label: "Événement ajouté", title, date: d, time: `${start}–${end}`, ...(rec !== "none" ? { rec } : {}) } };
    }
    case "add_habit": {
      const name = s(a.name, 80); if (!name) return { ok: false, error: "intitulé manquant" };
      const days = Array.isArray(a.days) && a.days.length ? [...new Set(a.days.map((x) => int(x, 0, 6, -1)).filter((x) => x >= 0))].sort() : [0, 1, 2, 3, 4, 5, 6];
      const cats: HabitCat[] = ["soin", "santé", "sport", "bien-être", "maison", "autre"], t = time(a.time);
      const habit: Habit = { id: uid(), name, emoji: [...s(a.emoji, 8)][0] || "✨", cat: cats.includes(a.cat as HabitCat) ? a.cat as HabitCat : "autre", days, done: [], stepsDone: {}, since: today, ...(t ? { time: t } : {}) };
      return { ok: true, actions: [{ type: "habit/add", habit }], text: `Routine « ${habit.emoji} ${name} »${t ? ` · ${t}` : ""}`, view: { label: "Routine ajoutée", title: `${habit.emoji} ${name}`, ...(t ? { time: t } : {}) } };
    }
    case "add_expense": {
      const amount = Math.round(Number(a.amount) * 100) / 100, label = s(a.label, 80); if (!(amount > 0) || amount > 1e6 || !label) return { ok: false, error: "montant ou libellé invalide" };
      const cat = ["Courses", "Logement", "Transport", "Études", "Restauration", "Loisirs", "Santé", "Autre"].includes(s(a.category)) ? s(a.category) : "Autre", d = date(a.date) || today;
      return { ok: true, actions: [{ type: "expense/add", expense: { id: uid(), date: d, amount, category: cat, label, source: "manuel" } }], text: `Dépense « ${label} » : ${amount.toLocaleString("fr-FR")} ${st.settings.currency} (${cat})`, view: { label: "Dépense ajoutée", title: label, date: d, detail: `${amount.toLocaleString()} ${st.settings.currency}` } };
    }
    case "add_groceries": {
      const aisles = ["Frais", "Fruits & légumes", "Épicerie", "Boissons", "Surgelés", "Hygiène", "Entretien"] as const;
      const items = (Array.isArray(a.items) ? a.items : []).slice(0, 40).map((x) => x as Record<string, unknown>).filter((x) => s(x.name, 80))
        .map((x) => ({ id: uid(), name: s(x.name, 80), aisle: (aisles as readonly string[]).includes(s(x.aisle)) ? s(x.aisle) as (typeof aisles)[number] : "Épicerie" as const, qty: s(x.qty, 20), checked: false, price: 0 }));
      if (!items.length) return { ok: false, error: "aucun article" };
      return { ok: true, actions: [{ type: "grocery/addMany", items }], text: `Courses : ${items.map((i) => i.name).join(", ")}`, view: { label: "Courses ajoutées", title: items.map((i) => i.name).join(", ") } };
    }
    case "complete_item": {
      const id = s(a.id, 40), d = date(a.date) || today;
      if (a.kind === "task") { const t = st.tasks.find((x) => x.id === id); if (!t) return { ok: false, error: "devoir introuvable" }; return t.status === "done" ? { ok: false, error: "déjà fait" } : { ok: true, actions: [{ type: "task/update", id, patch: { status: "done" } }], text: `Terminé : « ${t.title} »`, view: { label: "Terminé", title: t.title } }; }
      if (a.kind === "todo") { const t = (st.todos ?? []).find((x) => x.id === id); if (!t) return { ok: false, error: "tâche introuvable" }; return t.done ? { ok: false, error: "déjà faite" } : { ok: true, actions: [{ type: "todo/toggle", id }], text: `Terminé : « ${t.text} »`, view: { label: "Terminé", title: t.text } }; }
      if (a.kind === "chore") { const c = st.chores.find((x) => x.id === id && !x.shared); if (!c) return { ok: false, error: "corvée introuvable" }; return c.done.includes(d) ? { ok: false, error: "déjà faite" } : { ok: true, actions: [{ type: "chore/toggle", id, date: d, who: "Moi" }], text: `Corvée faite : « ${c.name} »`, view: { label: "Terminé", title: c.name } }; }
      if (a.kind === "habit") { const h = (st.habits ?? []).find((x) => x.id === id); if (!h) return { ok: false, error: "routine introuvable" }; return h.done.includes(d) ? { ok: false, error: "déjà faite" } : { ok: true, actions: [{ type: "habit/toggle", id, date: d }], text: `Routine faite : « ${h.name} »`, view: { label: "Terminé", title: h.name } }; }
      return { ok: false, error: "type inconnu" };
    }
    case "postpone_item": {
      const id = s(a.id, 40), to = date(a.to); if (!to) return { ok: false, error: "date invalide" };
      if (a.kind === "task") { const t = st.tasks.find((x) => x.id === id); return t ? { ok: true, actions: [{ type: "task/postpone", id, to }], text: `« ${t.title} » reporté au ${fmt(to)}`, view: { label: "Reporté", title: t.title, date: to } } : { ok: false, error: "devoir introuvable" }; }
      if (a.kind === "todo") { const t = (st.todos ?? []).find((x) => x.id === id); return t ? { ok: true, actions: [{ type: "todo/postpone", id, to }], text: `« ${t.text} » reporté au ${fmt(to)}`, view: { label: "Reporté", title: t.text, date: to } } : { ok: false, error: "tâche introuvable" }; }
      return { ok: false, error: "type inconnu" };
    }
    case "delete_item": {
      const id = s(a.id, 40);
      const hit = a.kind === "task" ? st.tasks.find((x) => x.id === id)?.title : a.kind === "todo" ? (st.todos ?? []).find((x) => x.id === id)?.text : a.kind === "chore" ? st.chores.find((x) => x.id === id && !x.shared)?.name : a.kind === "event" ? st.events.find((x) => x.id === id)?.title : a.kind === "habit" ? (st.habits ?? []).find((x) => x.id === id)?.name : undefined;
      if (!hit) return { ok: false, error: "élément introuvable" };
      const type = { task: "task/remove", todo: "todo/remove", chore: "chore/remove", event: "event/remove", habit: "habit/remove" }[a.kind as "task"] as "task/remove";
      return { ok: true, destructive: true, actions: [{ type, id } as Action], text: `Supprimé : « ${hit} »`, view: { label: "Supprimé", title: hit } };
    }
    default: return { ok: false, error: `outil inconnu : ${String(call.name).slice(0, 30)}` };
  }
}
export { todayISO };
