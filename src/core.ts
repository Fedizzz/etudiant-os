/* Kardo — logique métier partagée (sans React).
 * Types, calculs, reducer, stockage : une seule source de vérité, testée dans tests/.
 */
import { sameProduct } from "./receipt.ts";

// ---------------------------------------------------------------- Types
export type ID = string;
export type TaskStatus = "todo" | "doing" | "review" | "done";
export type TaskKind = "devoir" | "examen" | "projet" | "perso";
/** Échéance « sans date » (devoir perso) : très loin dans le futur, jamais en retard. */
export const NO_DEADLINE = "9999-12-31";
export type Priority = 1 | 2 | 3;
export type Recurrence = "daily" | "weekly" | "biweekly" | "once";
export type Aisle = "Frais" | "Fruits & légumes" | "Épicerie" | "Boissons" | "Surgelés" | "Hygiène" | "Entretien";
export type ViewKey = "dashboard" | "planning" | "academic" | "focus" | "groceries" | "budget" | "chores" | "flat" | "todos" | "routines" | "sleep" | "settings";
/** Catégories intégrées ; l'utilisateur peut en ajouter (settings.customCats). */
export type ExpenseCat = "Courses" | "Logement" | "Transport" | "Études" | "Restauration" | "Loisirs" | "Santé" | "Autre" | (string & {});

export interface Grade { id: ID; label: string; score: number; weight: number }
/** target : moyenne visée pour le module (facultatif). */
export interface Course { id: ID; name: string; code: string; coef: number; color: string; grades: Grade[]; target?: number | null;
  /** Numéro de la tentative en cours (absent = 1re). Un module non validé reste dans la liste : on le « repasse » sans rien perdre. */
  attempt?: number; /** Résultats des tentatives précédentes (notes archivées). */ history?: CourseAttempt[] }
export interface CourseAttempt { attempt: number; avg: number | null; date: string; grades: Grade[] }
export interface ClassSession { id: ID; courseId: ID; day: number; start: string; end: string; room: string; /** Périodes où le cours a lieu (dates incluses) ; absent = toutes les semaines. */ dates?: [string, string][] }
/** Le cours a-t-il lieu à cette date ? (même jour de semaine, dans une de ses périodes si elles sont précisées) */
export const classOn = (c: ClassSession, date: string) => c.day === weekday(parseISO(date)) && (!c.dates?.length || c.dates.some(([a, b]) => date >= a && date <= b));
export interface Task {
  id: ID; title: string; courseId: ID | null; kind: TaskKind; status: TaskStatus;
  deadline: string; estimate: number; spent: number; priority: Priority; createdAt: string; doneAt?: string; doneTime?: string;
  /** Créneau précis choisi par l'utilisateur (sinon : réparti automatiquement selon l'estimation). */
  slot?: { date: string; start: string; end: string };
  /** Jours où l'on veut travailler (devoir, projet) ou réviser (examen) ; vide = réparti automatiquement jusqu'à l'échéance. */
  doDates?: string[];
  /** true : pas de do date du tout, la tâche n'est jamais placée dans le planning. */
  noPlan?: boolean;
  /** Checklist (sous-étapes cochables). */
  steps?: Step[];
  /** Moment préféré pour faire la tâche (« HH:MM ») : matin, midi, après-midi, soir ou une heure choisie. Absent = pas de préférence. Pour un examen : heure de l'épreuve. */
  dueTime?: string;
  /** Moment préféré pour travailler / réviser (« HH:MM » : matin 09:00, midi 12:00, après-midi 15:00, soir 20:00, ou heure choisie). Le planning y place le travail en priorité. */
  prefer?: string;
  /** Ne pas afficher l'heure de fin du créneau (seul le début est montré). */
  hideEnd?: boolean;
  /** Historique des reports d'échéance : les retards passés ne sont jamais effacés. */
  postponed?: Postponement[];
  /** Plan de révision détaillé (examen) : séances datées avec thème et durée. */
  revision?: RevisionSession[];
}
export interface Postponement { from: string; to: string; at: string }
/** start : heure de début choisie (« HH:MM ») = créneau fixe de `minutes` minutes ; absent = placé automatiquement dans les créneaux libres. */
export const DEFAULT_MEALS = { lunch: { from: "12:15", to: "13:00" }, dinner: { from: "19:45", to: "20:30" } };
export interface RevisionSession { id: ID; date: string; topic: string; minutes: number; start?: string; done?: boolean }
export interface Recipe { id: ID; name: string; servings?: number; ingredients: string[]; steps: string[] }
/** Étape d'une checklist. Pour une corvée, `done` n'est pas utilisé : l'avancement est noté par date dans `stepsDone`. */
export interface Step { id: ID; text: string; done?: boolean }
export interface GroceryItem { id: ID; name: string; aisle: Aisle; qty: string; checked: boolean; price: number }
/** received === false : achat commandé / en livraison, pas encore reçu (donc pas encore « à la maison »). */
/** source et recurringId permettent de savoir d'où vient une dépense et d'éviter les doublons. */
export interface Expense { id: ID; received?: boolean; date: string; amount: number; category: ExpenseCat; label: string; source?: "manuel" | "courses" | "recurrente" | "ticket" | "colocation"; recurringId?: ID; /** Ma part d'une dépense de la colocation, ajoutée à l'affichage seulement (jamais enregistrée dans l'état personnel). */ shared?: boolean; items?: string[]; /** Empreinte « date|centimes » d'un ticket lu par le scanner (détecte un ticket déjà enregistré). */ ticket?: string }
/** Dépense récurrente mensuelle (loyer, abonnement…) : ajoutée une seule fois par mois, au jour indiqué. */
export interface RecurringExpense { id: ID; label: string; amount: number; category: ExpenseCat; day: number; active: boolean; since: string; skipMonths?: string[] }
/** Argent reçu (paye, bourse, famille, ami…). */
export interface Income { id: ID; date: string; amount: number; source: string; label: string }
/** Mouvement d'épargne : montant > 0 = mis de côté, < 0 = retiré de l'épargne. */
export interface SavingMove { id: ID; date: string; amount: number; label: string }
export interface Budget {
  monthly: number; limits: Partial<Record<ExpenseCat, number>>; expenses: Expense[]; recurring: RecurringExpense[];
  incomes?: Income[]; savings?: SavingMove[]; savingsGoal?: { name: string; target: number } | null;
  /** Argent de poche : enveloppe pour les dépenses « plaisir » (par semaine ou par mois), prise sur le budget mensuel. */
  pocket?: PocketCfg | null;
  /** Prêts et emprunts entre personnes (amis, famille…), pas seulement la colocation. */
  debts?: Debt[];
}
/** Argent prêté (« lent » : on me doit) ou emprunté (« borrowed » : je dois), avec remboursements partiels. Hors budget des dépenses. */
export interface Debt { id: ID; person: string; amount: number; direction: "lent" | "borrowed"; label: string; date: string; due?: string; repaid: { date: string; amount: number }[] }
export const debtRemaining = (d: Debt) => Math.max(0, Math.round((d.amount - d.repaid.reduce((n, r) => n + r.amount, 0)) * 100) / 100);
export interface PocketCfg { amount: number; period: "week" | "month"; cats: string[] }
/** done : dates faites · doneBy : qui l'a faite ce jour-là · skipped : dates reportées. */
/** recurrence « once » : une seule fois, le jour `date`. */
export interface Chore { id: ID; name: string; /** Corvée de la colocation (base de données) fusionnée dans l'affichage ; jamais enregistrée dans l'état personnel ni comptée dans vos statistiques. */ shared?: boolean; recurrence: Recurrence; date?: string; day: number; minutes: number; assignees: string[]; done: string[]; doneBy?: Record<string, string>; skipped?: string[]; /** Heure fixe « HH:MM » (sinon placée automatiquement dans un créneau libre). */ time?: string; /** Checklist, et étapes cochées par date. */ steps?: Step[]; stepsDone?: Record<string, ID[]>; /** Jour où chaque occurrence a été cochée. */ doneOn?: Record<string, string>; /** Heure fixée par le planning pour une date (le bloc ne bouge plus ensuite). */ pinned?: Record<string, string>; /** Heure où chaque occurrence a été cochée. */ doneTime?: Record<string, string>; /** Occurrence déplacée : date d'origine → copie créée et nouvelle date. */ movedTo?: Record<string, { id: ID; date: string }> }
/** Calendrier externe abonné (lien .ics Celcat, iCloud, Google…). */
export interface CalFeed { id: ID; name: string; url: string; color: string; lastSync: string | null; lastError: string | null; count?: number }
/** Occurrence importée d'un calendrier abonné (remplacée à chaque actualisation). */
export interface FeedEvent { feedId: ID; uid: string; title: string; room: string; date: string; start: string; end: string; allDay: boolean }
export type EventRecurrence = "none" | "daily" | "weekly" | "biweekly" | "monthly";
/** Événement personnel du planning (rendez-vous, sport, job…) à heure précise, ponctuel ou récurrent. */
export interface PlanEvent { id: ID; title: string; date: string; start: string; end: string; recurrence: EventRecurrence; until: string | null; color?: string; skipped?: string[]; /** Lieu, note, checklist et rappel (minutes avant le début) de l'événement. */ place?: string; note?: string; steps?: Step[]; remind?: number }
/** bedOk / wakeOk : couché / levé à l'heure prévue (coché par l'utilisateur ; absent = non renseigné). */
export type HabitCat = "soin" | "santé" | "sport" | "bien-être" | "maison" | "autre";
/** Routine quotidienne : days = jours de la semaine (0 = lundi) ; done = dates faites ; stepsDone = étapes cochées par date. */
export interface Habit { id: ID; name: string; emoji: string; cat: HabitCat; time?: string; days: number[]; done: string[]; steps?: Step[]; stepsDone?: Record<string, ID[]>; note?: string; /** Afficher dans le calendrier (créneau à l'heure de la routine, ou dans un créneau libre sans heure). */ inCalendar?: boolean; /** Durée (min) du créneau calendrier. */ duration?: number; since: string; /** Jour et heure où chaque occurrence a été cochée. */ doneOn?: Record<string, string>; doneTime?: Record<string, string>; /** Tous les N jours (depuis « since »). */ every?: number; /** Chaque mois, ce jour-là (1-31). */ monthDay?: number }
export type TodoKind = "admin" | "rdv" | "appel" | "achat" | "santé" | "perso" | "autre";
/** Tâche perso ponctuelle : due = jour prévu ; start/end = horaire précis (« HH:MM ») ; priority 1 basse → 3 haute. */
export interface Todo { id: ID; text: string; done: boolean; due?: string; /** Moment préféré (« HH:MM ») : matin, midi, après-midi, soir ou une heure choisie ; sans horaire de travail. */ dueTime?: string; hideEnd?: boolean; postponed?: Postponement[]; /** Rappel : minutes avant `start` (ou `dueTime`). */ remind?: number; start?: string; end?: string; priority?: Priority; kind?: TodoKind; note?: string; steps?: Step[]; doneAt?: string; doneTime?: string; createdAt: string }
export interface SleepLog { date: string; bed: string; wake: string; quality: 1 | 2 | 3 | 4 | 5; bedOk?: boolean; wakeOk?: boolean }
/** id = identifiant de session : un même id n'est jamais enregistré deux fois. */
export interface FocusEntry { id?: ID; date: string; minutes: number; taskId: ID | null; courseId?: ID | null; interrupted?: boolean }
export type Phase = "work" | "short" | "long";
/** Minuteur global : persiste entre pages et actualisations (endAt = horodatage de fin si en cours). */
export interface TimerState { phase: Phase; running: boolean; endAt: number | null; remaining: number; cycles: number; taskId: ID | null; sessionId: ID; courseId?: ID | null }
export interface Unavailability { id: ID; day: number; start: string; end: string; label: string }
export interface PomodoroCfg { work: number; short: number; long: number; longEvery: number }
export interface SettingsState {
  name: string; sleepGoal: number; wakeDefault: string; bedDefault: string; prepMinutes: number;
  fallAsleep: number; maxBlock: number; theme: "system" | "light" | "dark" | "auto"; pomodoro: PomodoroCfg;
  onboarded: boolean; roommates: string[]; currency: string;
  accent: string; hiddenViews: ViewKey[]; quickExpenses: QuickExpense[];
  /** « À l'heure » : jugé sur l'heure du créneau (« time », défaut) ou seulement sur le jour prévu (« day »). */
  onTimeMode?: "time" | "day";
  /** Système de notation choisi (id de GRADE_SCALES) ; absent = sur 20. Les notes restent stockées sur 20. */
  gradeScale?: string;
  /** Rappels : activés ou non, heure du rappel du soir (échéances et examens), et rappel du coucher. */
  reminders?: { on: boolean; time: string; bed: boolean };
  /** Tableau de bord personnalisé : ordre des cartes et cartes masquées (identifiants). */
  dashLayout?: { order: string[]; hidden: string[] };
  /** Objectif de moyenne générale, objectif de focus quotidien (min), indisponibilités hebdomadaires. */
  gradeTarget: number | null; focusGoal: number; unavailable: Unavailability[];
  /** Catégories de dépenses ajoutées par l'utilisateur. */
  customCats?: string[];
  /** Calendriers abonnés (.ics). */
  feeds?: CalFeed[];
  /** Couleurs choisies pour les cours d'un calendrier abonné (clé : intitulé normalisé). */
  feedColors?: Record<string, string>;
  /** Occurrences de calendriers abonnés masquées par l'utilisateur (clé « uid|date »). */
  hiddenFeed?: string[];
  /** Thème automatique (theme = « auto ») : nuit de `from` à `to` (heure locale). */
  autoDark?: { from: string; to: string };
  /** Horaires du déjeuner et du dîner (réservés dans le planning, aucune tâche automatique dessus). */
  meals?: { lunch: { from: string; to: string }; dinner: { from: string; to: string } };
  /** Tutoriel de premier lancement : false = à montrer, true = terminé ou passé. */
  tutorialDone?: boolean;
}
export interface QuickExpense { label: string; amount: number; category: ExpenseCat }
export interface TemplateItem { name: string; aisle: Aisle; qty: string; price: number }
export interface GroceryTemplate { id: ID; name: string; items: TemplateItem[] }
/** Base produits apprise : dernier prix payé, rayon, nombre d'achats. */
export interface Product { name: string; aisle: Aisle; price: number; count: number; last: string }
export interface AppState {
  version: 1; courses: Course[]; classes: ClassSession[]; tasks: Task[]; groceries: GroceryItem[];
  chores: Chore[]; sleep: SleepLog[]; focus: FocusEntry[]; budget: Budget; settings: SettingsState;
  events: PlanEvent[];
  /** Événements des calendriers abonnés (cache synchronisé, fenêtre de quelques mois). */
  feedEvents?: FeedEvent[];
  /** Routines du quotidien (soins, médicaments, habitudes). */
  habits?: Habit[];
  /** Tâches perso ponctuelles (hors cours) : appeler la banque, rendez-vous… */
  todos?: Todo[];
  /** Bloc-notes de l'onglet Académique : texte libre et dessin (PNG, Apple Pencil / doigt). */
  notes?: { text: string; ink?: string };
  /** Achats (clé « idDépense|n° ») marqués comme consommés dans « À la maison ». */
  pantryUsed?: string[];
  /** Recettes (mode cuisine). */
  recipes?: Recipe[];
  /** Compagnon de série : grandit avec les jours actifs. */
  pet?: Pet | null;
  /** Jours manqués « restaurés » (3 par mois) : ils comptent comme actifs ; `at` = jour où la restauration a été faite. */
  restores?: { date: string; at: string }[];
  templates: GroceryTemplate[]; products: Product[]; timer: TimerState;
}

// ---------------------------------------------------------------- Utilitaires date / temps
export const uid = (): ID => Math.random().toString(36).slice(2, 10);
export const pad = (n: number) => String(n).padStart(2, "0");
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseISO = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const todayISO = () => iso(new Date());
export const toMin = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
export const toHHMM = (min: number) => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
export const fmtDur = (min: number) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h} h${m ? ` ${pad(m)}` : ""}` : `${m} min`; };
export const daysBetween = (a: string, b: string) => Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86400000);
export const weekday = (d: Date) => (d.getDay() + 6) % 7; // 0 = lundi
export const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
export const DAYS_LONG = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
export const fmtDate = (s: string) => parseISO(s).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
export const isoWeek = (d: Date) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - y0.getTime()) / 86400000 + 1) / 7);
};
export const sleepMinutes = (bed: string, wake: string) => { let d = toMin(wake) - toMin(bed); if (d <= 0) d += 1440; return d; };
export const money = (n: number, cur = "€") => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${cur}`;
export const parseAmount = (v: string) => Number(v.replace(/\s/g, "").replace(",", "."));
export const monthKey = (s: string) => s.slice(0, 7);
export const daysInMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// ---------------------------------------------------------------- Données initiales réalistes
export function seed(): AppState {
  const t = new Date();
  const d = (n: number) => iso(addDays(t, n));
  const courses: Course[] = [
    { id: "c-alg", name: "Algèbre linéaire", code: "MATH201", coef: 4, color: "#2f6fed", grades: [{ id: uid(), label: "Partiel", score: 13.5, weight: 40 }, { id: uid(), label: "TD noté", score: 16, weight: 20 }] },
    { id: "c-algo", name: "Algorithmique avancée", code: "INFO210", coef: 5, color: "#0f9d76", grades: [{ id: uid(), label: "Projet 1", score: 15, weight: 30 }] },
    { id: "c-eco", name: "Microéconomie", code: "ECO120", coef: 3, color: "#d9822b", grades: [{ id: uid(), label: "QCM", score: 11, weight: 25 }] },
    { id: "c-ang", name: "Anglais scientifique", code: "LANG105", coef: 2, color: "#c2417a", grades: [{ id: uid(), label: "Oral", score: 14, weight: 50 }] },
    { id: "c-phy", name: "Physique statistique", code: "PHYS230", coef: 4, color: "#7a5af5", grades: [] },
  ];
  const cls = (courseId: ID, day: number, start: string, end: string, room: string): ClassSession => ({ id: uid(), courseId, day, start, end, room });
  const classes: ClassSession[] = [
    cls("c-alg", 0, "08:30", "10:30", "Amphi B"), cls("c-algo", 0, "13:30", "16:30", "Salle 214"),
    cls("c-eco", 1, "10:00", "12:00", "Amphi C"), cls("c-phy", 1, "14:00", "16:00", "Labo 3"),
    cls("c-algo", 2, "08:00", "11:00", "Salle 214"), cls("c-ang", 2, "14:00", "15:30", "Salle 102"),
    cls("c-alg", 3, "09:00", "12:00", "Amphi B"), cls("c-phy", 3, "13:30", "15:30", "Amphi A"),
    cls("c-eco", 4, "08:30", "10:30", "Amphi C"), cls("c-ang", 4, "11:00", "12:30", "Salle 102"),
  ];
  const task = (title: string, courseId: ID, kind: TaskKind, status: TaskStatus, dl: number, estimate: number, priority: Priority, spent = 0): Task =>
    ({ id: uid(), title, courseId, kind, status, deadline: d(dl), estimate, spent, priority, createdAt: d(-5) });
  const tasks: Task[] = [
    task("Feuille d'exercices 6 — diagonalisation", "c-alg", "devoir", "doing", 2, 150, 2, 60),
    task("Partiel d'algorithmique (graphes, DP)", "c-algo", "examen", "todo", 6, 480, 3),
    task("Projet : moteur de recherche (indexation)", "c-algo", "projet", "doing", 9, 720, 3, 180),
    task("Fiche de lecture — théorie du consommateur", "c-eco", "devoir", "review", 3, 90, 1, 70),
    task("Essay: AI and scientific writing", "c-ang", "devoir", "todo", 5, 120, 2),
    task("TP Ising — rapport", "c-phy", "projet", "todo", 4, 240, 2),
    task("Révisions chapitre 3 — espaces euclidiens", "c-alg", "examen", "todo", 11, 300, 2),
    task("Exposé oral — préparation slides", "c-ang", "projet", "done", -1, 120, 1, 130),
    task("Exercices élasticité-prix", "c-eco", "devoir", "done", -2, 60, 1, 55),
  ];
  tasks[7].doneAt = d(-1); tasks[8].doneAt = d(-3);
  const g = (name: string, aisle: Aisle, qty: string, checked = false, price = 0): GroceryItem => ({ id: uid(), name, aisle, qty, checked, price });
  const groceries: GroceryItem[] = [
    g("Yaourts nature", "Frais", "x8", false, 2.1), g("Œufs", "Frais", "x12", false, 3.4), g("Emmental râpé", "Frais", "200 g", true, 2.3),
    g("Bananes", "Fruits & légumes", "1 kg", false, 1.9), g("Épinards", "Fruits & légumes", "500 g", false, 2.5), g("Oignons", "Fruits & légumes", "x3", false, 1.2),
    g("Pâtes complètes", "Épicerie", "2 paquets", false, 2.6), g("Riz basmati", "Épicerie", "1 kg", false, 3.2), g("Café moulu", "Épicerie", "250 g", false, 4.5),
    g("Eau pétillante", "Boissons", "6 x 1 L", false, 2.9), g("Petits pois", "Surgelés", "1 sachet", false, 1.8),
    g("Dentifrice", "Hygiène", "x1", false, 2.4), g("Liquide vaisselle", "Entretien", "x1", false, 1.7), g("Sacs poubelle 30 L", "Entretien", "1 rouleau", false, 2.2),
  ];
  const chore = (name: string, recurrence: Recurrence, day: number, minutes: number, assignees: string[]): Chore => ({ id: uid(), name, recurrence, day, minutes, assignees, done: [] });
  const chores: Chore[] = [
    chore("Vaisselle", "daily", 0, 15, ["Moi", "Inès", "Hugo"]),
    chore("Sortir les poubelles", "weekly", 1, 10, ["Hugo", "Moi", "Inès"]),
    chore("Aspirateur parties communes", "weekly", 5, 30, ["Inès", "Hugo", "Moi"]),
    chore("Salle de bain", "weekly", 6, 40, ["Moi", "Inès", "Hugo"]),
    chore("Lessive draps", "biweekly", 6, 20, ["Moi"]),
    chore("Frigo : tri & nettoyage", "biweekly", 3, 25, ["Inès", "Hugo", "Moi"]),
  ];
  const sl: [string, string, 1 | 2 | 3 | 4 | 5][] = [
    ["00:40", "07:10", 2], ["23:30", "07:30", 4], ["01:15", "08:00", 2], ["23:50", "07:00", 3],
    ["00:20", "09:30", 4], ["23:10", "07:20", 5], ["00:05", "06:50", 3], ["23:40", "07:15", 4],
    ["01:00", "07:00", 2], ["23:20", "07:30", 4], ["00:30", "07:10", 3], ["23:45", "07:00", 3], ["00:10", "07:20", 4],
  ];
  const sleep: SleepLog[] = sl.map(([bed, wake, quality], i) => ({ date: d(-(sl.length - i)), bed, wake, quality }));
  const focus: FocusEntry[] = [];
  [95, 140, 60, 175, 120, 30, 150, 110, 85, 160, 45, 130, 100].forEach((m, i) => focus.push({ id: `seed-${i}`, date: d(-(13 - i)), minutes: m, taskId: null }));
  const ex = (n: number, amount: number, category: ExpenseCat, label: string): Expense => ({ id: uid(), date: d(-n), amount, category, label });
  const day = t.getDate();
  const expenses: Expense[] = [
    ex(Math.min(day - 1, 2), 38.4, "Courses", "Supermarché"), ex(Math.min(day - 1, 6), 24.9, "Courses", "Marché + boulangerie"),
    ex(Math.min(day - 1, 3), 3.3, "Restauration", "Resto U"), ex(Math.min(day - 1, 1), 3.3, "Restauration", "Resto U"), ex(Math.min(day - 1, 4), 12, "Loisirs", "Cinéma"),
    ex(Math.min(day - 1, 8), 25, "Transport", "Pass mensuel"), ex(Math.min(day - 1, 5), 17.5, "Études", "Photocopies + classeur"), ex(0, 4.2, "Restauration", "Café + viennoiserie"),
  ];
  return {
    version: 1, courses, classes, tasks, groceries, chores, sleep, focus, events: [],
    budget: { monthly: 750, limits: { Courses: 180, Restauration: 60, Loisirs: 50, Transport: 30 }, expenses, recurring: [{ id: "rec-loyer", label: "Loyer (part)", amount: 420, category: "Logement", day: 1, active: true, since: d(-40) }] }, templates: [], products: [], timer: newTimer(DEFAULT_SETTINGS.pomodoro),
    settings: { ...DEFAULT_SETTINGS, name: "Camille", roommates: ["Inès", "Hugo"] },
  };
}
export const DEFAULT_SETTINGS: SettingsState = {
  name: "", sleepGoal: 8, wakeDefault: "07:30", bedDefault: "23:30", prepMinutes: 50, fallAsleep: 14,
  maxBlock: 90, theme: "system", pomodoro: { work: 50, short: 10, long: 25, longEvery: 3 }, onboarded: false, roommates: [], currency: "€",
  accent: "cobalt", hiddenViews: [], gradeTarget: null, focusGoal: 180, unavailable: [],
  quickExpenses: [
    { label: "Resto U", amount: 3.3, category: "Restauration" }, { label: "Café", amount: 1.5, category: "Restauration" },
    { label: "Ticket transport", amount: 2.1, category: "Transport" }, { label: "Boulangerie", amount: 2.4, category: "Courses" },
  ],
};
/** Espace vierge personnalisé : rien d'inventé, seulement les réglages de l'utilisateur. */
export function blank(settings: Partial<SettingsState>, monthly: number): AppState {
  return {
    version: 1, courses: [], classes: [], tasks: [], groceries: [], chores: [], sleep: [], focus: [], events: [],
    budget: { monthly, limits: {}, expenses: [], recurring: [] }, settings: { ...DEFAULT_SETTINGS, onboarded: true, ...settings }, templates: [], products: [], timer: newTimer(DEFAULT_SETTINGS.pomodoro),
  };
}

// ---------------------------------------------------------------- Store (reducer + context)
export type Action =
  | { type: "replace"; state: AppState }
  | { type: "task/add"; task: Task } | { type: "task/update"; id: ID; patch: Partial<Task> } | { type: "task/remove"; id: ID }
  | { type: "course/add"; course: Course } | { type: "course/update"; id: ID; patch: Partial<Course> } | { type: "course/remove"; id: ID }
  | { type: "course/retake"; id: ID; date: string }
  | { type: "class/add"; session: ClassSession } | { type: "class/remove"; id: ID }
  | { type: "grocery/add"; item: GroceryItem } | { type: "grocery/update"; id: ID; patch: Partial<GroceryItem> } | { type: "grocery/checkout"; amount: number; date: string; ticket?: string; pending?: boolean } | { type: "grocery/fromReceipt"; lines: ReceiptLine[] } | { type: "pantry/use"; key: string } | { type: "pantry/restore"; key: string } | { type: "grocery/toggle"; id: ID } | { type: "grocery/remove"; id: ID } | { type: "grocery/clearChecked" }
  | { type: "chore/add"; chore: Chore } | { type: "chore/toggle"; id: ID; date: string; who?: string } | { type: "chore/remove"; id: ID }
  | { type: "sleep/upsert"; log: SleepLog } | { type: "sleep/remove"; date: string }
  | { type: "focus/log"; entry: FocusEntry }
  | { type: "expense/add"; expense: Expense } | { type: "expense/remove"; id: ID } | { type: "budget/set"; patch: Partial<Omit<Budget, "expenses">> }
  | { type: "settings"; patch: Partial<SettingsState> }
  | { type: "template/save"; template: GroceryTemplate } | { type: "template/remove"; id: ID }
  | { type: "grocery/addMany"; items: GroceryItem[] }
  | { type: "product/upsert"; product: Omit<Product, "count" | "last"> } | { type: "product/remove"; name: string }
  | { type: "class/addMany"; sessions: ClassSession[]; courses: Course[] }
  | { type: "expense/update"; id: ID; patch: Partial<Expense> }
  | { type: "recurring/save"; item: RecurringExpense } | { type: "recurring/remove"; id: ID } | { type: "recurring/sync"; today: string }
  | { type: "chore/skip"; id: ID; date: string; to?: { id: ID; date: string } }
  | { type: "chore/update"; id: ID; patch: Partial<Chore> } | { type: "chore/pin"; id: ID; date: string; time: string } | { type: "chore/step"; id: ID; date: string; stepId: ID }
  | { type: "task/step"; id: ID; stepId: ID }
  | { type: "task/postpone"; id: ID; to: string } | { type: "todo/postpone"; id: ID; to: string }
  | { type: "expense/received"; id: ID } | { type: "event/step"; id: ID; stepId: ID }
  | { type: "streak/restore"; date: string; today: string } | { type: "pet/adopt"; pet: Pet } | { type: "pet/feed"; date: string } | { type: "pet/release" }
  | { type: "debt/save"; debt: Debt } | { type: "debt/remove"; id: ID } | { type: "debt/repay"; id: ID; amount: number; date: string }
  | { type: "recipe/save"; recipe: Recipe } | { type: "recipe/remove"; id: ID }
  | { type: "notes/set"; patch: { text?: string; ink?: string | undefined } }
  | { type: "todo/add"; todo: Todo } | { type: "todo/toggle"; id: ID } | { type: "todo/remove"; id: ID } | { type: "todo/update"; id: ID; patch: Partial<Todo> } | { type: "todo/clearDone" }
  | { type: "habit/add"; habit: Habit } | { type: "habit/update"; id: ID; patch: Partial<Habit> } | { type: "habit/remove"; id: ID }
  | { type: "habit/toggle"; id: ID; date: string } | { type: "habit/step"; id: ID; date: string; stepId: ID }
  | { type: "feed/add"; feed: CalFeed } | { type: "feed/remove"; id: ID } | { type: "feed/update"; id: ID; patch: Partial<CalFeed> }
  | { type: "feed/synced"; id: ID; events: FeedEvent[]; at: string }
  | { type: "event/update"; id: ID; patch: Partial<PlanEvent> }
  | { type: "income/add"; income: Income } | { type: "income/remove"; id: ID } | { type: "saving/add"; move: SavingMove } | { type: "saving/remove"; id: ID }
  | { type: "event/add"; event: PlanEvent } | { type: "event/remove"; id: ID } | { type: "event/skip"; id: ID; date: string }
  | { type: "timer/start"; now: number } | { type: "timer/pause"; now: number } | { type: "timer/reset" }
  | { type: "timer/phase"; phase: Phase } | { type: "timer/task"; taskId: ID | null } | { type: "timer/course"; courseId: ID | null }
  | { type: "timer/finish"; now: number; secondsDone?: number; date: string }
  | { type: "timer/sync"; cfg: PomodoroCfg };

/** Retire les corvées de la colocation (affichage seulement) avant d'enregistrer ou d'exporter l'état personnel. */
export const withoutShared = (s: AppState): AppState => {
  const ch = s.chores.some((c) => c.shared), ex = s.budget.expenses.some((e) => e.shared);
  if (!ch && !ex) return s;
  return { ...s, ...(ch ? { chores: s.chores.filter((c) => !c.shared) } : {}), ...(ex ? { budget: { ...s.budget, expenses: s.budget.expenses.filter((e) => !e.shared) } } : {}) };
};
export const norm = (x: string) => x.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export function learnProduct(list: Product[], p: Omit<Product, "count" | "last">, bought = false): Product[] {
  const k = norm(p.name); if (!k) return list;
  const prev = list.find((x) => norm(x.name) === k);
  const next: Product = { name: prev?.name ?? p.name.trim(), aisle: p.aisle, price: p.price > 0 ? Math.round(p.price * 100) / 100 : prev?.price ?? 0,
    count: (prev?.count ?? 0) + (bought ? 1 : 0), last: bought ? todayISO() : prev?.last ?? "" };
  return [next, ...list.filter((x) => norm(x.name) !== k)];
}

export function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case "replace": return withoutShared(a.state);
    case "task/add": return { ...s, tasks: [a.task, ...s.tasks] };
    case "task/update": return {
      ...s, tasks: s.tasks.map((t) => {
        if (t.id !== a.id) return t;
        const next = { ...t, ...a.patch };
        if (a.patch.status === "done" && t.status !== "done") { next.doneAt = todayISO(); next.doneTime = nowHHMM(); }
        if (a.patch.status && a.patch.status !== "done") delete next.doneAt;
        return next;
      }),
    };
    case "task/remove": return { ...s, tasks: s.tasks.filter((t) => t.id !== a.id), timer: s.timer.taskId === a.id ? { ...s.timer, taskId: null } : s.timer };
    case "task/postpone": return { ...s, tasks: s.tasks.map((t) => (t.id !== a.id || a.to === t.deadline ? t : { ...t, deadline: a.to, postponed: [...(t.postponed ?? []), { from: t.deadline, to: a.to, at: todayISO() }].slice(-30) })) };
    case "todo/postpone": return { ...s, todos: (s.todos ?? []).map((t) => (t.id !== a.id || a.to === t.due ? t : { ...t, due: a.to, postponed: [...(t.postponed ?? []), { from: t.due ?? t.createdAt, to: a.to, at: todayISO() }].slice(-30) })) };
    case "expense/received": return { ...s, budget: { ...s.budget, expenses: s.budget.expenses.map((e) => (e.id === a.id ? { ...e, received: true } : e)) } };
    case "event/step": return { ...s, events: (s.events ?? []).map((e) => (e.id !== a.id ? e : { ...e, steps: (e.steps ?? []).map((x) => (x.id === a.stepId ? { ...x, done: !x.done } : x)) })) };
    case "streak/restore": return restorableDays(s, a.today).includes(a.date) && restoresLeft(s, a.today) > 0 ? { ...s, restores: [...(s.restores ?? []), { date: a.date, at: a.today }].slice(-120) } : s;
    case "pet/adopt": return { ...s, pet: a.pet };
    case "pet/feed": return s.pet && !s.pet.fed.includes(a.date) ? { ...s, pet: { ...s.pet, fed: [...s.pet.fed, a.date].slice(-400) } } : s;
    case "pet/release": return { ...s, pet: null };
    case "debt/save": return { ...s, budget: { ...s.budget, debts: [...(s.budget.debts ?? []).filter((d) => d.id !== a.debt.id), a.debt] } };
    case "debt/remove": return { ...s, budget: { ...s.budget, debts: (s.budget.debts ?? []).filter((d) => d.id !== a.id) } };
    case "debt/repay": return { ...s, budget: { ...s.budget, debts: (s.budget.debts ?? []).map((d) => (d.id === a.id && a.amount > 0 ? { ...d, repaid: [...d.repaid, { date: a.date, amount: Math.min(a.amount, debtRemaining(d)) }] } : d)) } };
    case "recipe/save": return { ...s, recipes: [...(s.recipes ?? []).filter((r) => r.id !== a.recipe.id), a.recipe] };
    case "recipe/remove": return { ...s, recipes: (s.recipes ?? []).filter((r) => r.id !== a.id) };
    case "course/add": return { ...s, courses: [...s.courses, a.course] };
    case "course/retake": return { ...s, courses: s.courses.map((c) => {
      if (c.id !== a.id) return c;
      const n = c.attempt ?? 1;
      return { ...c, attempt: n + 1, grades: [], history: [...(c.history ?? []), { attempt: n, avg: courseStats(c).avg, date: a.date, grades: c.grades }] };
    }) };
    case "course/update": return { ...s, courses: s.courses.map((c) => (c.id === a.id ? { ...c, ...a.patch } : c)) };
    case "course/remove": return {
      ...s, courses: s.courses.filter((c) => c.id !== a.id), classes: s.classes.filter((c) => c.courseId !== a.id),
      tasks: s.tasks.map((t) => (t.courseId === a.id ? { ...t, courseId: null } : t)),
    };
    case "class/add": return { ...s, classes: [...s.classes, a.session] };
    case "class/remove": return { ...s, classes: s.classes.filter((c) => c.id !== a.id) };
    case "grocery/add": return {
      ...s, groceries: [...s.groceries, a.item],
      products: a.item.price > 0 ? learnProduct(s.products, { name: a.item.name, aisle: a.item.aisle, price: a.item.price }) : s.products,
    };
    case "grocery/fromReceipt": return { ...s, groceries: applyReceiptToGroceries(s.groceries, a.lines, uid).groceries };
    case "pantry/use": return (s.pantryUsed ?? []).includes(a.key) ? s : { ...s, pantryUsed: [...(s.pantryUsed ?? []), a.key].slice(-2000) };
    case "pantry/restore": return { ...s, pantryUsed: (s.pantryUsed ?? []).filter((k) => k !== a.key) };
    case "grocery/toggle": return { ...s, groceries: s.groceries.map((g) => (g.id === a.id ? { ...g, checked: !g.checked } : g)) };
    case "grocery/remove": return { ...s, groceries: s.groceries.filter((g) => g.id !== a.id) };
    case "grocery/update": return { ...s, groceries: s.groceries.map((g) => (g.id === a.id ? { ...g, ...a.patch } : g)) };
    case "grocery/checkout": {
      const n = s.groceries.filter((g) => g.checked).length;
      if (!n || !(a.amount > 0)) return s; // rien de coché ou montant invalide : aucune dépense (évite les doublons)
      const bought = s.groceries.filter((g) => g.checked);
      const expense: Expense = { id: uid(), date: a.date, amount: Math.round(a.amount * 100) / 100, category: "Courses", label: `Courses (${n} article${n > 1 ? "s" : ""})`, source: "courses", ...(a.pending ? { received: false } : {}), items: bought.map((g) => g.name), ...(a.ticket ? { ticket: a.ticket } : {}) };
      const products = bought.reduce((ps, g) => learnProduct(ps, { name: g.name, aisle: g.aisle, price: g.price }, true), s.products);
      return { ...s, groceries: s.groceries.filter((g) => !g.checked), budget: { ...s.budget, expenses: [...s.budget.expenses, expense] }, products };
    }
    case "expense/add": return { ...s, budget: { ...s.budget, expenses: [...s.budget.expenses, a.expense] } };
    case "expense/remove": {
      const gone = s.budget.expenses.find((e) => e.id === a.id);
      // Supprimer une échéance récurrente générée : elle n'est pas recréée ce mois-ci.
      const recurring = gone?.recurringId ? s.budget.recurring.map((r) => (r.id === gone.recurringId ? { ...r, skipMonths: [...(r.skipMonths ?? []), monthKey(gone.date)] } : r)) : s.budget.recurring;
      return { ...s, budget: { ...s.budget, expenses: s.budget.expenses.filter((e) => e.id !== a.id), recurring } };
    }
    case "budget/set": return { ...s, budget: { ...s.budget, ...a.patch } };
    case "grocery/clearChecked": return { ...s, groceries: s.groceries.filter((g) => !g.checked) };
    case "chore/add": return { ...s, chores: [...s.chores, a.chore] };
    case "feed/add": return { ...s, settings: { ...s.settings, feeds: [...(s.settings.feeds ?? []), a.feed] } };
    case "feed/remove": return { ...s, settings: { ...s.settings, feeds: (s.settings.feeds ?? []).filter((f) => f.id !== a.id) }, feedEvents: (s.feedEvents ?? []).filter((e) => e.feedId !== a.id) };
    case "feed/update": return { ...s, settings: { ...s.settings, feeds: (s.settings.feeds ?? []).map((f) => (f.id === a.id ? { ...f, ...a.patch } : f)) } };
    case "feed/synced":
      if (!(s.settings.feeds ?? []).some((f) => f.id === a.id)) return s; // flux supprimé entre-temps
      return { ...s, feedEvents: [...(s.feedEvents ?? []).filter((e) => e.feedId !== a.id), ...a.events],
        settings: { ...s.settings, feeds: (s.settings.feeds ?? []).map((f) => (f.id === a.id ? { ...f, lastSync: a.at, lastError: null, count: a.events.length } : f)) } };
    case "income/add": return { ...s, budget: { ...s.budget, incomes: [...(s.budget.incomes ?? []), a.income] } };
    case "income/remove": return { ...s, budget: { ...s.budget, incomes: (s.budget.incomes ?? []).filter((x) => x.id !== a.id) } };
    case "saving/add": return { ...s, budget: { ...s.budget, savings: [...(s.budget.savings ?? []), a.move] } };
    case "saving/remove": return { ...s, budget: { ...s.budget, savings: (s.budget.savings ?? []).filter((x) => x.id !== a.id) } };
    case "event/update": return { ...s, events: (s.events ?? []).map((e) => (e.id === a.id ? { ...e, ...a.patch } : e)) };
    case "event/add": return { ...s, events: [...(s.events ?? []), a.event] };
    case "event/remove": return { ...s, events: (s.events ?? []).filter((e) => e.id !== a.id) };
    case "event/skip": return { ...s, events: (s.events ?? []).map((e) => e.id === a.id ? { ...e, skipped: [...(e.skipped ?? []).filter((d) => d !== a.date), a.date] } : e) };
    case "chore/toggle": return {
      ...s, chores: s.chores.map((c) => {
        if (c.id !== a.id) return c;
        const was = c.done.includes(a.date);
        const doneBy = { ...(c.doneBy ?? {}) };
        if (was) delete doneBy[a.date]; else doneBy[a.date] = a.who ?? choreAssignee(c, parseISO(a.date));
        // Date réelle où la case a été cochée (une corvée cochée après son jour = faite en retard).
        const doneOn = { ...(c.doneOn ?? {}) };
        if (was) delete doneOn[a.date]; else doneOn[a.date] = todayISO();
        const doneTime = { ...(c.doneTime ?? {}) };
        if (was) delete doneTime[a.date]; else doneTime[a.date] = nowHHMM();
        return { ...c, done: was ? c.done.filter((x) => x !== a.date) : [...c.done, a.date], doneBy, doneOn, doneTime, skipped: (c.skipped ?? []).filter((x) => x !== a.date) };
      }),
    };
    case "notes/set": return { ...s, notes: { text: "", ...s.notes, ...a.patch } };
    case "todo/add": return { ...s, todos: [a.todo, ...(s.todos ?? [])] };
    case "todo/toggle": return { ...s, todos: (s.todos ?? []).map((t) => (t.id !== a.id ? t : t.done ? (({ doneAt: _, ...x }) => ({ ...x, done: false }))(t) : { ...t, done: true, doneAt: todayISO(), doneTime: nowHHMM() })) };
    case "todo/remove": return { ...s, todos: (s.todos ?? []).filter((t) => t.id !== a.id) };
    case "todo/update": return { ...s, todos: (s.todos ?? []).map((t) => (t.id === a.id ? { ...t, ...a.patch } : t)) };
    case "todo/clearDone": return { ...s, todos: (s.todos ?? []).filter((t) => !t.done) };
    case "habit/add": return { ...s, habits: [...(s.habits ?? []), a.habit] };
    case "habit/update": return { ...s, habits: (s.habits ?? []).map((h) => (h.id === a.id ? { ...h, ...a.patch } : h)) };
    case "habit/remove": return { ...s, habits: (s.habits ?? []).filter((h) => h.id !== a.id) };
    case "habit/toggle": return { ...s, habits: (s.habits ?? []).map((h) => (h.id !== a.id ? h : (() => {
      const was = h.done.includes(a.date), doneOn = { ...(h.doneOn ?? {}) }, doneTime = { ...(h.doneTime ?? {}) };
      if (was) { delete doneOn[a.date]; delete doneTime[a.date]; } else { doneOn[a.date] = todayISO(); doneTime[a.date] = nowHHMM(); }
      return { ...h, done: was ? h.done.filter((d) => d !== a.date) : [...h.done, a.date].sort(), doneOn, doneTime };
    })())) };
    case "habit/step": return { ...s, habits: (s.habits ?? []).map((h) => {
      if (h.id !== a.id) return h;
      const cur = h.stepsDone?.[a.date] ?? [];
      return { ...h, stepsDone: { ...h.stepsDone, [a.date]: cur.includes(a.stepId) ? cur.filter((x) => x !== a.stepId) : [...cur, a.stepId] } };
    }) };
    // time vide = retirer l'heure figée (la corvée est replacée automatiquement).
    case "chore/pin": return { ...s, chores: s.chores.map((c) => (c.id !== a.id ? c : { ...c, pinned: { ...Object.fromEntries(Object.entries(c.pinned ?? {}).filter(([k]) => k >= iso(addDays(new Date(), -30)) && k !== a.date)), ...(a.time ? { [a.date]: a.time } : {}) } })) };
    case "chore/update": return { ...s, chores: s.chores.map((c) => (c.id === a.id ? { ...c, ...a.patch } : c)) };
    case "chore/step": return { ...s, chores: s.chores.map((c) => {
      if (c.id !== a.id) return c;
      const cur = c.stepsDone?.[a.date] ?? [];
      const next = cur.includes(a.stepId) ? cur.filter((x) => x !== a.stepId) : [...cur, a.stepId];
      return { ...c, stepsDone: { ...c.stepsDone, [a.date]: next } };
    }) };
    case "task/step": return { ...s, tasks: s.tasks.map((t) => (t.id === a.id ? { ...t, steps: (t.steps ?? []).map((x) => (x.id === a.stepId ? { ...x, done: !x.done } : x)) } : t)) };
    case "chore/remove": return { ...s, chores: s.chores.filter((c) => c.id !== a.id) };
    case "sleep/upsert": return { ...s, sleep: [...s.sleep.filter((l) => l.date !== a.log.date), a.log].sort((x, y) => x.date.localeCompare(y.date)) };
    case "sleep/remove": return { ...s, sleep: s.sleep.filter((l) => l.date !== a.date) };
    case "focus/log": return logFocus(s, a.entry);
    case "expense/update": return { ...s, budget: { ...s.budget, expenses: s.budget.expenses.map((e) => (e.id === a.id ? { ...e, ...a.patch } : e)) } };
    case "recurring/save": return { ...s, budget: { ...s.budget, recurring: [...s.budget.recurring.filter((r) => r.id !== a.item.id), a.item] } };
    case "recurring/remove": return { ...s, budget: { ...s.budget, recurring: s.budget.recurring.filter((r) => r.id !== a.id) } };
    case "recurring/sync": return applyRecurring(s, a.today);
    case "chore/skip": {
      const src = s.chores.find((c) => c.id === a.id);
      const unskip = !!src && (src.skipped ?? []).includes(a.date);
      // Annuler le report d'une occurrence déplacée supprime aussi la copie créée au nouveau jour.
      const copy = unskip ? src?.movedTo?.[a.date]?.id : undefined;
      return {
        ...s, chores: s.chores.filter((c) => c.id !== copy).map((c) => {
          if (c.id !== a.id) return c;
          const sk = c.skipped ?? [];
          const mv = Object.fromEntries(Object.entries(c.movedTo ?? {}).filter(([k]) => k !== a.date));
          const movedTo = a.to && !unskip ? { ...mv, [a.date]: a.to } : mv;
          return { ...c, skipped: unskip ? sk.filter((x) => x !== a.date) : [...sk, a.date], done: c.done.filter((x) => x !== a.date), movedTo: Object.keys(movedTo).length ? movedTo : undefined };
        }),
      };
    }
    case "timer/start": return { ...s, timer: timerStart(s.timer, a.now) };
    case "timer/pause": return { ...s, timer: timerPause(s.timer, a.now) };
    case "timer/reset": return { ...s, timer: { ...newTimer(s.settings.pomodoro), cycles: s.timer.cycles, taskId: s.timer.taskId, phase: s.timer.phase, remaining: phaseSeconds(s.settings.pomodoro, s.timer.phase) } };
    case "timer/phase": return { ...s, timer: { ...s.timer, phase: a.phase, running: false, endAt: null, remaining: phaseSeconds(s.settings.pomodoro, a.phase), sessionId: uid() } };
    case "timer/task": return { ...s, timer: { ...s.timer, taskId: a.taskId, courseId: a.taskId ? s.tasks.find((t) => t.id === a.taskId)?.courseId ?? null : s.timer.courseId ?? null } };
    case "timer/course": return { ...s, timer: { ...s.timer, courseId: a.courseId, taskId: a.courseId && s.timer.taskId && s.tasks.find((t) => t.id === s.timer.taskId)?.courseId !== a.courseId ? null : s.timer.taskId } };
    case "timer/finish": return timerFinish(s, a.now, a.date, a.secondsDone);
    case "timer/sync": return s.timer.running ? s : { ...s, timer: { ...s.timer, remaining: phaseSeconds(a.cfg, s.timer.phase) } };
    case "settings": {
      const settings = { ...s.settings, ...a.patch };
      // Durées Pomodoro modifiées : le minuteur à l'arrêt prend la nouvelle durée.
      const timer = a.patch.pomodoro && !s.timer.running ? { ...s.timer, remaining: phaseSeconds(settings.pomodoro, s.timer.phase) } : s.timer;
      return { ...s, settings, timer };
    }
    case "template/save": return { ...s, templates: [...s.templates.filter((t) => t.id !== a.template.id), a.template] };
    case "template/remove": return { ...s, templates: s.templates.filter((t) => t.id !== a.id) };
    case "grocery/addMany": return { ...s, groceries: [...s.groceries, ...a.items] };
    case "product/upsert": return { ...s, products: learnProduct(s.products, a.product) };
    case "product/remove": return { ...s, products: s.products.filter((x) => norm(x.name) !== norm(a.name)) };
    case "class/addMany": return { ...s, courses: [...s.courses, ...a.courses], classes: [...s.classes, ...a.sessions] };
  }
}

export const STORAGE_KEY = "kardo/v1";
export const BACKUP_KEY = STORAGE_KEY + ":backup";
export const CORRUPT_KEY = STORAGE_KEY + ":corrupt";
export interface LoadResult { state: AppState; notice: string | null }
/**
 * Lecture sûre : une sauvegarde illisible n'est JAMAIS écrasée silencieusement.
 * Elle est copiée dans CORRUPT_KEY avant de repartir d'un espace vierge, et l'utilisateur est prévenu.
 */
export function loadState(storage: Pick<Storage, "getItem" | "setItem"> | null = typeof localStorage === "undefined" ? null : localStorage): LoadResult {
  let raw: string | null = null;
  try { raw = storage?.getItem(STORAGE_KEY) ?? null; } catch { return { state: blank({ onboarded: false }, 600), notice: "Le stockage du navigateur est indisponible : vos données ne seront pas conservées après fermeture." }; }
  if (!raw) return { state: blank({ onboarded: false }, 600), notice: null };
  try {
    const r = validateState(JSON.parse(raw));
    if (r.ok) return { state: r.state, notice: r.repaired ? `Données réparées au chargement : ${r.repaired}.` : null };
  } catch { /* JSON illisible : traité ci-dessous */ }
  try { storage?.setItem(CORRUPT_KEY, raw); } catch { /* quota */ }
  return { state: blank({ onboarded: false }, 600), notice: "Vos données enregistrées étaient illisibles. Une copie a été conservée (Réglages → Sauvegarde) avant de repartir de zéro." };
}
export function isAppState(x: unknown): x is AppState {
  const o = x as AppState;
  return !!o && typeof o === "object" && o.version === 1 && Array.isArray(o.tasks) && Array.isArray(o.courses) && Array.isArray(o.classes)
    && Array.isArray(o.groceries) && Array.isArray(o.chores) && Array.isArray(o.sleep) && Array.isArray(o.focus) && !!o.settings && typeof o.settings === "object";
}
const isNum = (x: unknown): x is number => typeof x === "number" && isFinite(x);
const isStr = (x: unknown): x is string => typeof x === "string";
const isDate = (x: unknown): x is string => isStr(x) && /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(parseISO(x).getTime());
const isTime = (x: unknown): x is string => isStr(x) && /^\d{1,2}:\d{2}$/.test(x) && toMin(x) < 1440;
/**
 * Valide et répare une sauvegarde (chargement ou import) : les éléments invalides sont écartés
 * plutôt que de casser l'application, et le nombre d'éléments retirés est signalé.
 * Compatible avec les sauvegardes des versions précédentes (champs ajoutés complétés).
 */
const cleanPostponed = (v: unknown): Postponement[] => (Array.isArray(v) ? (v as Postponement[]).filter((x) => x && isDate(x.from) && isDate(x.to) && isDate(x.at)).slice(-30).map((x) => ({ from: x.from, to: x.to, at: x.at })) : []);
function cleanTaskExtra(t: Task): Task {
  const { dueTime, prefer, hideEnd, postponed, revision, ...rest } = t;
  const rev = Array.isArray(revision) ? revision.filter((r) => r && isStr(r.id) && isDate(r.date) && isNum(r.minutes) && r.minutes > 0).slice(0, 120).map((r) => ({ id: r.id, date: r.date, topic: isStr(r.topic) ? r.topic.slice(0, 120) : "", minutes: Math.min(600, Math.round(r.minutes)), ...(isTime(r.start) ? { start: r.start } : {}), ...(r.done ? { done: true } : {}) })) : [];
  const pp = cleanPostponed(postponed);
  return { ...rest, ...(isTime(dueTime) ? { dueTime } : {}), ...(isTime(prefer) ? { prefer } : {}), ...(hideEnd === true ? { hideEnd: true } : {}), ...(pp.length ? { postponed: pp } : {}), ...(rev.length ? { revision: rev } : {}) };
}
export function validateState(x: unknown): { ok: true; state: AppState; repaired: string | null } | { ok: false; error: string } {
  if (!isAppState(x)) return { ok: false, error: "Ce fichier n'est pas une sauvegarde Kardo (version 1)." };
  const p = x as AppState & Record<string, unknown>;
  const dropped: string[] = [];
  const keep = <T,>(label: string, arr: unknown[], ok: (v: T) => boolean): T[] => { const out = (arr as T[]).filter((v) => { try { return !!v && ok(v); } catch { return false; } }); if (out.length < arr.length) dropped.push(`${arr.length - out.length} ${label}`); return out; };
  const settings: SettingsState = { ...DEFAULT_SETTINGS, ...(p.settings as Partial<SettingsState>) };
  settings.pomodoro = { ...DEFAULT_SETTINGS.pomodoro, ...(settings.pomodoro ?? {}) };
  for (const k of ["work", "short", "long", "longEvery"] as const) if (!isNum(settings.pomodoro[k]) || settings.pomodoro[k] < 1) settings.pomodoro[k] = DEFAULT_SETTINGS.pomodoro[k];
  if (!isNum(settings.sleepGoal) || settings.sleepGoal < 3 || settings.sleepGoal > 14) settings.sleepGoal = DEFAULT_SETTINGS.sleepGoal;
  if (!isTime(settings.wakeDefault)) settings.wakeDefault = DEFAULT_SETTINGS.wakeDefault;
  if (!isTime(settings.bedDefault)) settings.bedDefault = DEFAULT_SETTINGS.bedDefault;
  settings.roommates = Array.isArray(settings.roommates) ? settings.roommates.filter(isStr) : [];
  if (settings.onTimeMode !== "day") delete settings.onTimeMode;
  settings.hiddenFeed = Array.isArray(settings.hiddenFeed) ? settings.hiddenFeed.filter((x) => isStr(x) && x.length < 600).slice(-500) : [];
  if (!["system", "light", "dark", "auto"].includes(settings.theme)) settings.theme = "system";
  { const ad = settings.autoDark as { from?: unknown; to?: unknown } | undefined; if (ad && isTime(ad.from) && isTime(ad.to)) settings.autoDark = { from: ad.from, to: ad.to }; else delete settings.autoDark; }
  { const m = settings.meals as { lunch?: { from?: unknown; to?: unknown }; dinner?: { from?: unknown; to?: unknown } } | undefined;
    const ok = (x?: { from?: unknown; to?: unknown }) => !!x && isTime(x.from) && isTime(x.to) && toMin(x.to as string) > toMin(x.from as string);
    if (m && ok(m.lunch) && ok(m.dinner)) settings.meals = { lunch: { from: m.lunch!.from as string, to: m.lunch!.to as string }, dinner: { from: m.dinner!.from as string, to: m.dinner!.to as string } }; else delete settings.meals; }
  if (typeof settings.tutorialDone !== "boolean") delete settings.tutorialDone;
  settings.hiddenViews = Array.isArray(settings.hiddenViews) ? settings.hiddenViews : [];
  { const dl = settings.dashLayout as unknown as { order?: unknown; hidden?: unknown } | undefined; const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter(isStr))].slice(0, 40) : []);
    if (dl && typeof dl === "object") settings.dashLayout = { order: ids(dl.order), hidden: ids(dl.hidden) }; else delete settings.dashLayout; }
  settings.quickExpenses = Array.isArray(settings.quickExpenses) ? settings.quickExpenses.filter((q) => q && isStr(q.label) && isNum(q.amount)) : DEFAULT_SETTINGS.quickExpenses;
  settings.feeds = Array.isArray(settings.feeds) ? settings.feeds.filter((f) => f && isStr(f.id) && isStr(f.url)).map((f) => ({ id: f.id, name: isStr(f.name) ? f.name.slice(0, 40) : "Calendrier", url: f.url.slice(0, 2000), color: isStr(f.color) ? f.color : "#2f6fed", lastSync: isStr(f.lastSync) ? f.lastSync : null, lastError: isStr(f.lastError) ? f.lastError : null, ...(isNum(f.count) ? { count: f.count } : {}) })) : [];
  settings.feedColors = settings.feedColors && typeof settings.feedColors === "object" ? Object.fromEntries(Object.entries(settings.feedColors).filter(([k, v]) => isStr(k) && isStr(v) && /^#[0-9a-f]{6}$/i.test(v)).slice(0, 300)) : {};
  settings.customCats = Array.isArray(settings.customCats) ? [...new Set(settings.customCats.filter((c) => isStr(c) && c.trim()).map((c) => c.trim().slice(0, 24)))].slice(0, 30) : [];
  settings.unavailable = Array.isArray(settings.unavailable) ? settings.unavailable.filter((u) => u && isTime(u.start) && isTime(u.end) && isNum(u.day)) : [];
  if (!isNum(settings.focusGoal) || settings.focusGoal < 0) settings.focusGoal = DEFAULT_SETTINGS.focusGoal;
  if (settings.gradeTarget !== null && !(isNum(settings.gradeTarget) && settings.gradeTarget >= 0 && settings.gradeTarget <= 20)) settings.gradeTarget = null;
  if (typeof settings.onboarded !== "boolean") settings.onboarded = false;
  const b = (p.budget ?? {}) as Partial<Budget>;
  const courses = keep<Course>("modules", p.courses, (c) => isStr(c.id) && isStr(c.name)).map((c) => ({
    ...c, coef: isNum(c.coef) && c.coef >= 0 ? c.coef : 1, code: isStr(c.code) ? c.code : "", color: isStr(c.color) ? c.color : "#2f6fed",
    grades: Array.isArray(c.grades) ? c.grades.filter((g) => g && isNum(g.score) && isNum(g.weight)) : [], target: isNum(c.target) ? c.target : null,
    ...(isNum(c.attempt) && c.attempt >= 2 ? { attempt: Math.floor(c.attempt) } : { attempt: undefined }),
    ...(Array.isArray(c.history) ? { history: c.history.filter((h) => h && isNum(h.attempt) && isStr(h.date)).map((h) => ({ attempt: h.attempt, avg: isNum(h.avg) ? h.avg : null, date: h.date, grades: Array.isArray(h.grades) ? h.grades.filter((g) => g && isNum(g.score) && isNum(g.weight)) : [] })) } : {}),
  }));
  const state: AppState = {
    version: 1, courses,
    classes: keep<ClassSession>("créneaux", p.classes, (c) => isStr(c.id) && isNum(c.day) && isTime(c.start) && isTime(c.end)).map(({ dates, ...c }) => {
      const ok = Array.isArray(dates) ? dates.filter((r) => Array.isArray(r) && isDate(r[0]) && isDate(r[1]) && r[0] <= r[1]) : [];
      return ok.length ? { ...c, dates: ok } : c;
    }),
    tasks: keep<Task>("tâches", p.tasks, (t) => isStr(t.id) && isStr(t.title) && isDate(t.deadline)).map((t) => ({ ...t, estimate: isNum(t.estimate) && t.estimate > 0 ? t.estimate : 60, spent: isNum(t.spent) && t.spent >= 0 ? t.spent : 0, priority: ([1, 2, 3].includes(t.priority) ? t.priority : 2) as Priority, status: (["todo", "doing", "review", "done"].includes(t.status) ? t.status : "todo") as TaskStatus, slot: t.slot && isDate(t.slot.date) && isTime(t.slot.start) && isTime(t.slot.end) && toMin(t.slot.end) > toMin(t.slot.start) ? t.slot : undefined })).map(({ slot, steps, doDates, ...t }) => { const st = cleanSteps(steps, true); const dd = Array.isArray(doDates) ? [...new Set(doDates.filter(isDate))].sort().slice(0, 60) : []; return { ...t, ...(slot ? { slot } : {}), ...(st.length ? { steps: st } : {}), ...(dd.length ? { doDates: dd } : {}), ...(t.noPlan === true ? { noPlan: true } : {}) }; }).map((t) => cleanTaskExtra(t)),
    groceries: keep<GroceryItem>("articles", p.groceries, (g) => isStr(g.id) && isStr(g.name)).map((g) => ({ ...g, price: isNum(g.price) && g.price >= 0 ? g.price : 0, checked: !!g.checked, qty: isStr(g.qty) ? g.qty : "" })),
    chores: keep<Chore>("corvées", p.chores, (c) => isStr(c.id) && isStr(c.name) && Array.isArray(c.assignees) && (c.recurrence !== "once" || isDate(c.date))).map((c) => {
      const { time, steps, stepsDone, doneOn: dOn, pinned: pin, doneTime: dT, ...rest } = c;
      const doneTime = dT && typeof dT === "object" ? Object.fromEntries(Object.entries(dT).filter(([k, v]) => isDate(k) && isTime(v)).slice(-400)) : {};
      const pinned = pin && typeof pin === "object" ? Object.fromEntries(Object.entries(pin).filter(([k, v]) => isDate(k) && isTime(v)).slice(-60)) : {};
      const doneOn = dOn && typeof dOn === "object" ? Object.fromEntries(Object.entries(dOn).filter(([k, v]) => isDate(k) && isDate(v)).slice(-400)) : {};
      const st = cleanSteps(steps, false);
      const sd = stepsDone && typeof stepsDone === "object" ? Object.fromEntries(Object.entries(stepsDone).filter(([k, v]) => isDate(k) && Array.isArray(v)).map(([k, v]) => [k, (v as unknown[]).filter(isStr)]).slice(-120)) : {};
      return { ...rest, doneOn, pinned, doneTime, ...(st.length ? { steps: st, stepsDone: sd } : {}), done: Array.isArray(c.done) ? c.done.filter(isDate) : [], skipped: Array.isArray(c.skipped) ? c.skipped.filter(isDate) : [], doneBy: c.doneBy && typeof c.doneBy === "object" ? c.doneBy : {}, ...(isTime(time) ? { time } : {}) };
    }),
    notes: p.notes && typeof p.notes === "object" ? { text: isStr((p.notes as { text?: unknown }).text) ? (p.notes as { text: string }).text.slice(0, 20000) : "",
      ...((() => { const ink = (p.notes as { ink?: unknown }).ink; return isStr(ink) && ink.startsWith("data:image/png;base64,") && ink.length < 900_000 ? { ink } : {}; })()) } : undefined,
    todos: keep<Todo>("tâches perso", Array.isArray(p.todos) ? p.todos : [], (t) => isStr(t.id) && isStr(t.text) && t.text.trim() !== "").map((t) => ({
      id: t.id, text: t.text.slice(0, 200), done: !!t.done, createdAt: isDate(t.createdAt) ? t.createdAt : todayISO(),
      ...(isDate(t.due) ? { due: t.due } : {}), ...(t.done && isDate(t.doneAt) ? { doneAt: t.doneAt } : {}), ...(t.done && isTime(t.doneTime) ? { doneTime: t.doneTime } : {}),
      // « time » (ancienne version) devient l'heure de début.
      ...((() => { const st = isTime(t.start) ? t.start : isTime((t as { time?: unknown }).time) ? (t as unknown as { time: string }).time : undefined; return st ? { start: st, ...(isTime(t.end) && toMin(t.end) > toMin(st) ? { end: t.end } : {}) } : {}; })()),
      ...(isTime(t.dueTime) ? { dueTime: t.dueTime } : {}), ...(isNum(t.remind) && t.remind >= 0 && t.remind <= 10080 ? { remind: Math.round(t.remind) } : {}), ...(t.hideEnd === true ? { hideEnd: true } : {}), ...(cleanPostponed(t.postponed).length ? { postponed: cleanPostponed(t.postponed) } : {}),
      ...([1, 2, 3].includes(t.priority as number) ? { priority: t.priority } : {}), ...(TODO_KINDS.some((k) => k.k === t.kind) ? { kind: t.kind } : {}),
      ...(isStr(t.note) && t.note.trim() ? { note: t.note.slice(0, 300) } : {}), ...((() => { const st = cleanSteps(t.steps, true); return st.length ? { steps: st } : {}; })()) })),
    habits: keep<Habit>("routines", Array.isArray(p.habits) ? p.habits : [], (h) => isStr(h.id) && isStr(h.name) && Array.isArray(h.done)).map((h) => {
      const st = cleanSteps(h.steps, false);
      const days = Array.isArray(h.days) ? [...new Set(h.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [];
      const sd = h.stepsDone && typeof h.stepsDone === "object" ? Object.fromEntries(Object.entries(h.stepsDone).filter(([k, v]) => isDate(k) && Array.isArray(v)).map(([k, v]) => [k, (v as unknown[]).filter(isStr)]).slice(-120)) : {};
      return { id: h.id, name: h.name.slice(0, 80), emoji: isStr(h.emoji) ? h.emoji.slice(0, 8) : "✨", cat: (HABIT_CATS.some((c) => c.k === h.cat) ? h.cat : "autre") as HabitCat,
        ...(isNum(h.every) && h.every >= 2 && h.every <= 60 ? { every: Math.round(h.every) } : {}), ...(isNum(h.monthDay) && h.monthDay >= 1 && h.monthDay <= 31 ? { monthDay: Math.round(h.monthDay) } : {}),
        doneOn: h.doneOn && typeof h.doneOn === "object" ? Object.fromEntries(Object.entries(h.doneOn).filter(([k, v]) => isDate(k) && isDate(v)).slice(-400)) : {},
        doneTime: h.doneTime && typeof h.doneTime === "object" ? Object.fromEntries(Object.entries(h.doneTime).filter(([k, v]) => isDate(k) && isTime(v)).slice(-400)) : {},
        days: days.length ? days : [0, 1, 2, 3, 4, 5, 6], done: h.done.filter(isDate), since: isDate(h.since) ? h.since : todayISO(),
        ...(isTime(h.time) ? { time: h.time } : {}), ...(h.inCalendar === true ? { inCalendar: true } : {}), ...(isNum(h.duration) && h.duration >= 5 && h.duration <= 480 ? { duration: Math.round(h.duration) } : {}), ...(st.length ? { steps: st, stepsDone: sd } : {}), ...(isStr(h.note) && h.note.trim() ? { note: h.note.slice(0, 200) } : {}) };
    }),
    recipes: Array.isArray(p.recipes) ? keep<Recipe>("recettes", p.recipes, (r) => isStr(r.id) && isStr(r.name) && r.name.trim() !== "").map((r) => ({ id: r.id, name: r.name.slice(0, 80), ...(isNum(r.servings) && r.servings > 0 ? { servings: Math.round(r.servings) } : {}),
      ingredients: Array.isArray(r.ingredients) ? r.ingredients.filter(isStr).map((x) => x.slice(0, 120)).slice(0, 80) : [], steps: Array.isArray(r.steps) ? r.steps.filter(isStr).map((x) => x.slice(0, 400)).slice(0, 80) : [] })).slice(0, 200) : [],
    pet: p.pet && typeof p.pet === "object" && isStr((p.pet as Pet).name) && isDate((p.pet as Pet).born) ? { name: (p.pet as Pet).name.trim().slice(0, 20) || "Mon compagnon", kind: PET_KINDS.some((k) => k.k === (p.pet as Pet).kind) ? (p.pet as Pet).kind : "chat", born: (p.pet as Pet).born, fed: Array.isArray((p.pet as Pet).fed) ? (p.pet as Pet).fed.filter(isDate).slice(-400) : [] } : null,
    restores: Array.isArray(p.restores) ? (p.restores as { date: string; at: string }[]).filter((r) => r && isDate(r.date) && isDate(r.at)).slice(-120).map((r) => ({ date: r.date, at: r.at })) : [],
    pantryUsed: Array.isArray(p.pantryUsed) ? (p.pantryUsed as unknown[]).filter(isStr).slice(-2000) : [],
    feedEvents: Array.isArray(p.feedEvents) ? (p.feedEvents as FeedEvent[]).filter((e) => e && isStr(e.feedId) && isDate(e.date) && isTime(e.start) && isTime(e.end)).slice(0, 5000) : [],
    events: keep<PlanEvent>("événements", Array.isArray(p.events) ? p.events : [], (e) => isStr(e.id) && isStr(e.title) && isDate(e.date) && isTime(e.start) && isTime(e.end))
      .map((e) => ({ ...e, recurrence: (["none", "daily", "weekly", "biweekly", "monthly"].includes(e.recurrence) ? e.recurrence : "none") as EventRecurrence, until: isDate(e.until) ? e.until : null, skipped: Array.isArray(e.skipped) ? e.skipped.filter(isDate) : [], ...((() => { const st = cleanSteps(e.steps, true); return st.length ? { steps: st } : { steps: undefined }; })()), ...(isNum(e.remind) && e.remind >= 0 && e.remind <= 10080 ? { remind: Math.round(e.remind) } : { remind: undefined }) })),
    sleep: keep<SleepLog>("nuits", p.sleep, (l) => isDate(l.date) && isTime(l.bed) && isTime(l.wake)).map(({ bedOk, wakeOk, ...l }) => ({ ...l, ...(typeof bedOk === "boolean" ? { bedOk } : {}), ...(typeof wakeOk === "boolean" ? { wakeOk } : {}) })),
    focus: keep<FocusEntry>("sessions de focus", p.focus, (f) => isDate(f.date) && isNum(f.minutes) && f.minutes > 0 && f.minutes < 24 * 60).map((f, i) => ({ ...f, id: f.id ?? `legacy-${i}-${f.date}` })),
    budget: {
      monthly: isNum(b.monthly) && b.monthly >= 0 ? b.monthly : 600, limits: b.limits && typeof b.limits === "object" ? b.limits : {},
      expenses: keep<Expense>("dépenses", Array.isArray(b.expenses) ? b.expenses : [], (e) => isStr(e.id) && isDate(e.date) && isNum(e.amount)),
      recurring: keep<RecurringExpense>("dépenses récurrentes", Array.isArray(b.recurring) ? b.recurring : [], (r) => isStr(r.id) && isNum(r.amount) && isNum(r.day)),
      incomes: keep<Income>("revenus", Array.isArray(b.incomes) ? b.incomes : [], (x) => isStr(x.id) && isDate(x.date) && isNum(x.amount) && x.amount > 0).map((x) => ({ ...x, source: isStr(x.source) ? x.source : "Autre", label: isStr(x.label) ? x.label : "" })),
      savings: keep<SavingMove>("épargne", Array.isArray(b.savings) ? b.savings : [], (x) => isStr(x.id) && isDate(x.date) && isNum(x.amount) && x.amount !== 0).map((x) => ({ ...x, label: isStr(x.label) ? x.label : "" })),
      pocket: b.pocket && isNum(b.pocket.amount) && b.pocket.amount > 0 && (b.pocket.period === "week" || b.pocket.period === "month") ? { amount: b.pocket.amount, period: b.pocket.period, cats: Array.isArray(b.pocket.cats) ? b.pocket.cats.filter(isStr).slice(0, 40) : [] } : null,
      debts: keep<Debt>("dettes", Array.isArray(b.debts) ? b.debts : [], (d) => isStr(d.id) && isStr(d.person) && d.person.trim() !== "" && isNum(d.amount) && d.amount > 0 && (d.direction === "lent" || d.direction === "borrowed")).map((d) => ({
        id: d.id, person: d.person.trim().slice(0, 60), amount: Math.round(d.amount * 100) / 100, direction: d.direction, label: isStr(d.label) ? d.label.slice(0, 120) : "", date: isDate(d.date) ? d.date : todayISO(), ...(isDate(d.due) ? { due: d.due } : {}),
        repaid: Array.isArray(d.repaid) ? d.repaid.filter((r) => r && isDate(r.date) && isNum(r.amount) && r.amount > 0).slice(-100).map((r) => ({ date: r.date, amount: r.amount })) : [] })),
      savingsGoal: b.savingsGoal && isStr(b.savingsGoal.name) && isNum(b.savingsGoal.target) && b.savingsGoal.target > 0 ? { name: b.savingsGoal.name.slice(0, 40), target: b.savingsGoal.target } : null,
    },
    settings,
    templates: Array.isArray(p.templates) ? keep<GroceryTemplate>("listes", p.templates, (t) => isStr(t.name) && Array.isArray(t.items)) : [],
    products: Array.isArray(p.products) ? keep<Product>("produits", p.products, (x) => isStr(x.name)) : [],
    timer: newTimer(settings.pomodoro),
  };
  const t = p.timer as TimerState | undefined;
  if (t && (t.phase === "work" || t.phase === "short" || t.phase === "long") && isNum(t.remaining)) {
    state.timer = { ...state.timer, ...t, endAt: isNum(t.endAt) ? t.endAt : null, running: !!t.running && isNum(t.endAt), taskId: t.taskId && state.tasks.some((x) => x.id === t.taskId) ? t.taskId : null, sessionId: isStr(t.sessionId) ? t.sessionId : uid() };
  }
  return { ok: true, state, repaired: dropped.length ? dropped.join(", ") + " invalides écartés" : null };
}
/** Compatibilité : complète une sauvegarde plus ancienne (utilisé par l'ancien code d'import). */
export function migrate(p: AppState): AppState { const r = validateState(p); return r.ok ? r.state : blank({ onboarded: false }, 600); }



// ---------------------------------------------------------------- Focus : minuteur et journal (une seule source)
export const phaseSeconds = (cfg: PomodoroCfg, p: Phase) => (p === "work" ? cfg.work : p === "short" ? cfg.short : cfg.long) * 60;
export function newTimer(cfg: PomodoroCfg): TimerState {
  return { phase: "work", running: false, endAt: null, remaining: cfg.work * 60, cycles: 0, taskId: null, sessionId: uid() };
}
/** Secondes restantes à l'instant `now`, que le minuteur tourne ou non. */
export const timerLeft = (t: TimerState, now: number) => (t.running && t.endAt ? Math.max(0, Math.round((t.endAt - now) / 1000)) : t.remaining);
export function timerStart(t: TimerState, now: number): TimerState {
  if (t.running) return t;
  return { ...t, running: true, endAt: now + t.remaining * 1000 };
}
export function timerPause(t: TimerState, now: number): TimerState {
  if (!t.running) return t;
  return { ...t, running: false, endAt: null, remaining: timerLeft(t, now) };
}
/** Enregistre une session de focus et met à jour la tâche liée, en une seule opération. Un id déjà présent est ignoré. */
export function logFocus(s: AppState, entry: FocusEntry): AppState {
  if (entry.minutes < 1 || (entry.id && s.focus.some((f) => f.id === entry.id))) return s;
  const task = entry.taskId ? s.tasks.find((t) => t.id === entry.taskId) : undefined;
  const e: FocusEntry = { ...entry, id: entry.id ?? uid(), courseId: task?.courseId ?? entry.courseId ?? null };
  return {
    ...s, focus: [...s.focus, e],
    tasks: task ? s.tasks.map((t) => (t.id === task.id ? { ...t, spent: t.spent + e.minutes, status: t.status === "todo" ? "doing" : t.status } : t)) : s.tasks,
  };
}
/**
 * Termine la phase en cours. Travail : enregistre les minutes réellement faites
 * (session complète, ou partielle si secondsDone est fourni = interruption), puis passe à la pause.
 * Pause : revient au travail. Rejouer la même fin ne crée pas de doublon (sessionId).
 */
export function timerFinish(s: AppState, now: number, date: string, secondsDone?: number): AppState {
  const t = s.timer, cfg = s.settings.pomodoro;
  if (t.phase !== "work") return { ...s, timer: { ...t, phase: "work", running: false, endAt: null, remaining: phaseSeconds(cfg, "work"), sessionId: uid() } };
  const full = phaseSeconds(cfg, "work");
  const done = secondsDone ?? (full - timerLeft(t, now));
  const minutes = Math.floor(Math.min(done, full) / 60);
  let next = minutes >= 1 ? logFocus(s, { id: t.sessionId, date, minutes, taskId: t.taskId, courseId: t.courseId ?? undefined, interrupted: done < full - 1 }) : s;
  const completed = done >= full - 1;
  const cycles = completed ? t.cycles + 1 : t.cycles;
  const phase: Phase = completed ? (cycles % cfg.longEvery === 0 ? "long" : "short") : "work";
  next = { ...next, timer: { ...t, phase, cycles, running: false, endAt: null, remaining: phaseSeconds(cfg, phase), sessionId: uid() } };
  return next;
}
export interface FocusStats {
  today: number; week: number; prevWeek: number; byDay: { date: string; minutes: number }[];
  byCourse: { courseId: ID | null; minutes: number }[]; byTask: { taskId: ID; minutes: number }[]; sessionsToday: number; streak: number;
}
export function focusStats(focus: FocusEntry[], today: string): FocusStats {
  const days = (n: number, off = 0) => Array.from({ length: n }, (_, i) => iso(addDays(parseISO(today), i - n + 1 - off)));
  const sum = (ds: string[]) => focus.filter((f) => ds.includes(f.date)).reduce((n, f) => n + f.minutes, 0);
  const week = days(7);
  const byCourse = new Map<ID | null, number>(), byTask = new Map<ID, number>();
  focus.filter((f) => week.includes(f.date)).forEach((f) => {
    byCourse.set(f.courseId ?? null, (byCourse.get(f.courseId ?? null) ?? 0) + f.minutes);
    if (f.taskId) byTask.set(f.taskId, (byTask.get(f.taskId) ?? 0) + f.minutes);
  });
  let streak = 0;
  for (let i = 0; i < 365; i++) { const d = iso(addDays(parseISO(today), -i)); if (focus.some((f) => f.date === d)) streak++; else if (i > 0) break; }
  return {
    today: sum([today]), week: sum(week), prevWeek: sum(days(7, 7)), byDay: week.map((d) => ({ date: d, minutes: sum([d]) })),
    byCourse: [...byCourse.entries()].map(([courseId, minutes]) => ({ courseId, minutes })).sort((a, b) => b.minutes - a.minutes),
    byTask: [...byTask.entries()].map(([taskId, minutes]) => ({ taskId, minutes })).sort((a, b) => b.minutes - a.minutes),
    sessionsToday: focus.filter((f) => f.date === today).length, streak,
  };
}

// ---------------------------------------------------------------- Académique : moyennes et objectifs
export interface CourseStats { avg: number | null; weightSum: number; count: number; normalized: boolean; invalid: number }
/** Moyenne pondérée des notes valides (0–20, pondération > 0). normalized = les pondérations ne totalisent pas 100 %. */
export function courseStats(c: Course): CourseStats {
  const ok = c.grades.filter((g) => isFinite(g.score) && g.score >= 0 && g.score <= 20 && isFinite(g.weight) && g.weight > 0);
  const w = ok.reduce((n, g) => n + g.weight, 0);
  return { avg: w ? ok.reduce((n, g) => n + g.score * g.weight, 0) / w : null, weightSum: w, count: ok.length, normalized: w > 0 && Math.abs(w - 100) > 0.01, invalid: c.grades.length - ok.length };
}
/** Note de validation d'un module (sur 20). */
export const PASS_MARK = 10;
/** « validated » : moyenne ≥ 10 ; « failed » : < 10 ; null : pas encore noté. */
export function courseResult(c: Course, pass = PASS_MARK): "validated" | "failed" | null { const a = courseStats(c).avg; return a === null ? null : a >= pass - 1e-9 ? "validated" : "failed"; }

// ---------------------------------------------------------------- Systèmes de notation
/** Un système éducatif : plage de notes, seuil de validation, éventuellement inversé (1 = meilleure) ou en lettres. Les notes sont toujours stockées sur 20. */
export interface GradeScale { id: string; label: string; min: number; max: number; pass: number; inverted?: boolean; letters?: boolean; unit?: string; decimals?: number }
export const GRADE_SCALES: GradeScale[] = [
  { id: "20", label: "Sur 20 — France, Belgique, Maroc, Algérie, Tunisie…", min: 0, max: 20, pass: 10, decimals: 1 },
  { id: "10", label: "Sur 10 — Espagne, Turquie, Pologne…", min: 0, max: 10, pass: 5, decimals: 1 },
  { id: "100", label: "Sur 100 / pourcentage — États-Unis, Moyen-Orient, Asie…", min: 0, max: 100, pass: 50, unit: " %", decimals: 0 },
  { id: "30", label: "Sur 30 — Italie", min: 0, max: 30, pass: 18, decimals: 0 },
  { id: "4", label: "GPA 0–4 — États-Unis, Canada", min: 0, max: 4, pass: 2, decimals: 2 },
  { id: "letters", label: "Lettres A–F — États-Unis, Canada", min: 0, max: 100, pass: 60, letters: true },
  { id: "uk", label: "Pourcentage britannique — Royaume-Uni (validé à 40 %)", min: 0, max: 100, pass: 40, unit: " %", decimals: 0 },
  { id: "6", label: "1 à 6 (6 = meilleure) — Suisse", min: 1, max: 6, pass: 4, decimals: 1 },
  { id: "de", label: "1,0 à 5,0 (1 = meilleure) — Allemagne, Autriche", min: 1, max: 5, pass: 4, inverted: true, decimals: 1 },
];
export const LETTER_GRADES: { l: string; pct: number }[] = [{ l: "A", pct: 95 }, { l: "B", pct: 85 }, { l: "C", pct: 75 }, { l: "D", pct: 65 }, { l: "F", pct: 30 }];
export function gradeScaleOf(id?: string | null): GradeScale { return GRADE_SCALES.find((x) => x.id === id) ?? GRADE_SCALES[0]; }
/** Note du système choisi → note sur 20 (stockage). */
export function toInternal(sc: GradeScale, v: number): number { const r = (v - sc.min) / (sc.max - sc.min); return (sc.inverted ? 1 - r : r) * 20; }
/** Note sur 20 → note du système choisi. */
export function fromInternal(sc: GradeScale, n: number): number { const r = n / 20; return sc.min + (sc.inverted ? 1 - r : r) * (sc.max - sc.min); }
/** Seuil de validation exprimé sur 20. */
export function passInternal(sc: GradeScale): number { return toInternal(sc, sc.pass); }
export function letterOf(n: number): string { const pct = n * 5; return pct >= 90 ? "A" : pct >= 80 ? "B" : pct >= 70 ? "C" : pct >= 60 ? "D" : "F"; }
/** Affichage d'une note stockée sur 20 dans le système choisi (« 7,5/10 », « 75 % », « B », « 2,3 »). */
export function fmtGrade(sc: GradeScale, n: number | null, withMax = true): string {
  if (n === null) return "—";
  if (sc.letters) return letterOf(n);
  const v = fromInternal(sc, n).toFixed(sc.decimals ?? 1).replace(".", ",");
  return sc.unit ? `${v}${sc.unit}` : withMax && !sc.inverted && sc.min === 0 ? `${v}/${sc.max}` : v;
}
/** Texte saisi → note sur 20 (ou null si invalide / hors plage). */
export function parseGradeInput(sc: GradeScale, txt: string): number | null {
  if (sc.letters) { const l = LETTER_GRADES.find((x) => x.l === txt.trim().toUpperCase()); return l ? l.pct / 5 : null; }
  const v = parseFloat(txt.replace(",", ".")); if (!isFinite(v) || v < sc.min || v > sc.max) return null;
  return toInternal(sc, v);
}
export interface OverallStats { avg: number | null; coefSum: number; included: Course[]; noGrades: Course[]; zeroCoef: Course[] }
/** Moyenne générale = Σ(moyenne module × coef) / Σ coef, sur les modules notés de coefficient > 0. */
export function overallStats(courses: Course[]): OverallStats {
  const zeroCoef = courses.filter((c) => !(c.coef > 0));
  const noGrades = courses.filter((c) => c.coef > 0 && courseStats(c).avg === null);
  const included = courses.filter((c) => c.coef > 0 && courseStats(c).avg !== null);
  const coefSum = included.reduce((n, c) => n + c.coef, 0);
  return { avg: coefSum ? included.reduce((n, c) => n + courseStats(c).avg! * c.coef, 0) / coefSum : null, coefSum, included, noGrades, zeroCoef };
}
/**
 * Note à obtenir sur la prochaine évaluation (pondération `weight`) pour que la moyenne du module atteigne `target`.
 * nouvelle moyenne = (Σ wᵢ·nᵢ + weight·x) / (Σ wᵢ + weight)  ⇒  x = (target·(W + weight) − Σ wᵢ·nᵢ) / weight
 */
export function neededGrade(c: Course, target: number, weight: number): { grade: number; status: "ok" | "impossible" | "acquis" } | null {
  if (!(weight > 0) || !isFinite(target)) return null;
  const st = courseStats(c);
  const sum = st.avg === null ? 0 : st.avg * st.weightSum;
  const x = (target * (st.weightSum + weight) - sum) / weight;
  return { grade: x, status: x > 20 ? "impossible" : x <= 0 ? "acquis" : "ok" };
}
/** Moyenne à obtenir sur les modules pas encore notés pour atteindre l'objectif général. */
export function neededOnUngraded(courses: Course[], target: number): number | null {
  const o = overallStats(courses);
  const rest = o.noGrades.reduce((n, c) => n + c.coef, 0);
  if (!rest) return null;
  return (target * (o.coefSum + rest) - (o.avg ?? 0) * o.coefSum) / rest;
}
export function courseAverage(c: Course): number | null { return courseStats(c).avg; }
export function overallAverage(courses: Course[]): number | null { return overallStats(courses).avg; }

// ---------------------------------------------------------------- Sommeil
export interface SleepStats { avg7: number | null; avg14: number | null; nights7: number; nights14: number; debt7: number; onGoal7: number; bedSpread: number | null; wakeSpread: number | null; avgBed: number | null; avgWake: number | null }
const circ = (m: number) => (m < 720 ? m + 1440 : m); // coucher après minuit compté comme 24 h + …
const std = (xs: number[]) => { if (xs.length < 2) return null; const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((n, x) => n + (x - m) ** 2, 0) / xs.length); };
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
/** Statistiques sur les nuits saisies uniquement (une nuit non saisie n'est jamais comptée comme 0 h). */
export function sleepStats(logs: SleepLog[], goalHours: number, today: string): SleepStats {
  const win = (n: number) => { const from = iso(addDays(parseISO(today), -n + 1)); return logs.filter((l) => l.date >= from && l.date <= today); };
  const l7 = win(7), l14 = win(14), goal = goalHours * 60;
  const dur = (ls: SleepLog[]) => ls.map((l) => sleepMinutes(l.bed, l.wake));
  const beds14 = l14.map((l) => circ(toMin(l.bed))), wakes14 = l14.map((l) => toMin(l.wake));
  const ab = mean(beds14);
  return {
    avg7: mean(dur(l7)), avg14: mean(dur(l14)), nights7: l7.length, nights14: l14.length,
    debt7: dur(l7).reduce((n, m) => n + (goal - m), 0), onGoal7: dur(l7).filter((m) => m >= goal - 15).length,
    bedSpread: std(beds14), wakeSpread: std(wakes14), avgBed: ab === null ? null : ab % 1440, avgWake: mean(wakes14),
  };
}
export function sleepDebt(state: AppState, days = 7): number {
  const goal = state.settings.sleepGoal * 60, today = todayISO();
  return state.sleep.filter((l) => daysBetween(l.date, today) < days && l.date <= today).reduce((n, l) => n + (goal - sleepMinutes(l.bed, l.wake)), 0);
}
export function sleepRegularity(logs: SleepLog[]): number { return std(logs.map((l) => circ(toMin(l.bed)))) ?? 0; }

// ---------------------------------------------------------------- Budget
/** Ajoute une fois par mois les dépenses récurrentes dont le jour est atteint (idempotent : id déterministe). */
export function applyRecurring(s: AppState, today: string): AppState {
  const mk = monthKey(today), day = Number(today.slice(8, 10));
  const add: Expense[] = [];
  for (const r of s.budget.recurring) {
    if (!r.active || !(r.amount > 0)) continue;
    const dim = daysInMonth(parseISO(today));
    const due = Math.min(Math.max(1, r.day), dim);
    const id = `rec-${r.id}-${mk}`;
    if (day < due || s.budget.expenses.some((e) => e.id === id) || (r.since && monthKey(r.since) > mk) || (r.skipMonths ?? []).includes(mk)) continue;
    add.push({ id, date: `${mk}-${pad(due)}`, amount: r.amount, category: r.category, label: r.label, source: "recurrente", recurringId: r.id });
  }
  return add.length ? { ...s, budget: { ...s.budget, expenses: [...s.budget.expenses, ...add] } } : s;
}
export interface BudgetStats {
  spent: number; remaining: number; income: number; saved: number; savingsTotal: number; daily: number[]; byCat: { cat: ExpenseCat; spent: number; limit?: number; over: boolean }[];
  recurringPlanned: number; recurringPaid: number; variable: number; projection: number | null; perDayLeft: number | null; elapsed: number; dim: number; overCats: ExpenseCat[];
}
/**
 * Statistiques d'un mois (yyyy-mm). Projection = récurrentes du mois (prévues) + dépenses variables extrapolées au rythme actuel.
 * Les dépenses récurrentes ne sont pas extrapolées : le loyer n'est payé qu'une fois.
 */
export function budgetStats(b: Budget, month: string, today: string, cats: ExpenseCat[]): BudgetStats {
  const exp = b.expenses.filter((e) => monthKey(e.date) === month && isFinite(e.amount));
  const ref = parseISO(month + "-01"), dim = daysInMonth(ref);
  const isCur = monthKey(today) === month, isPast = month < monthKey(today);
  const elapsed = isCur ? Number(today.slice(8, 10)) : isPast ? dim : 0;
  const spent = exp.reduce((n, e) => n + e.amount, 0);
  const recurringPaid = exp.filter((e) => e.recurringId).reduce((n, e) => n + e.amount, 0);
  const recurringPlanned = b.recurring.filter((r) => r.active && (!r.since || monthKey(r.since) <= month)).reduce((n, r) => n + r.amount, 0);
  const variable = spent - recurringPaid;
  const projection = !elapsed ? null : isPast ? spent : Math.max(recurringPlanned, recurringPaid) + (variable / elapsed) * dim;
  const byCat = cats.map((cat) => { const v = exp.filter((e) => e.category === cat).reduce((n, e) => n + e.amount, 0); const limit = b.limits[cat]; return { cat, spent: v, limit, over: !!limit && v > limit }; });
  // Revenus du mois (paye, bourse…) et épargne : le reste disponible = budget + revenus − dépenses − mis de côté.
  const income = (b.incomes ?? []).filter((x) => monthKey(x.date) === month).reduce((n, x) => n + x.amount, 0);
  const saved = (b.savings ?? []).filter((x) => monthKey(x.date) === month).reduce((n, x) => n + x.amount, 0);
  const savingsTotal = (b.savings ?? []).filter((x) => monthKey(x.date) <= month).reduce((n, x) => n + x.amount, 0);
  const remaining = b.monthly + income - spent - saved;
  return { income, saved, savingsTotal,
    spent, remaining, daily: Array.from({ length: dim }, (_, i) => exp.filter((e) => Number(e.date.slice(8, 10)) === i + 1).reduce((n, e) => n + e.amount, 0)),
    byCat, recurringPlanned, recurringPaid, variable, projection, elapsed, dim,
    perDayLeft: isCur ? (remaining - Math.max(0, recurringPlanned - recurringPaid)) / (dim - elapsed + 1) : null,
    overCats: byCat.filter((c) => c.over).map((c) => c.cat),
  };
}

// ---------------------------------------------------------------- Ménage : historique et équité
export function choreHistory(chores: Chore[], people: string[], today: string, weeks = 4) {
  const from = iso(addDays(parseISO(today), -weeks * 7 + 1));
  const rows = people.map((p) => ({ person: p, done: 0, minutes: 0, assigned: 0, skipped: 0 }));
  const row = (p: string) => rows.find((r) => r.person === p);
  for (const c of chores) {
    for (let i = 0; i < weeks * 7; i++) {
      const d = addDays(parseISO(from), i), k = iso(d);
      if (k > today || !choreScheduledOn(c, d)) continue;
      const who = choreAssignee(c, d);
      const r = row(who); if (r) r.assigned++;
      if ((c.skipped ?? []).includes(k) && r) r.skipped++;
    }
    for (const k of c.done) { if (k < from || k > today) continue; const r = row(c.doneBy?.[k] ?? choreAssignee(c, parseISO(k))); if (r) { r.done++; r.minutes += c.minutes; } }
  }
  return rows;
}

// ---------------------------------------------------------------- Moteur de planification
export interface Block { start: number; end: number; kind: "class" | "task" | "chore" | "meal" | "sleep" | "busy" | "event" | "habit"; /** Ne pas afficher l'heure de fin. */ noEnd?: boolean; label: string; color?: string; refId?: ID; /** Bloc venant d'un calendrier abonné. */ feedId?: ID }
export interface Conflict { a: string; b: string; start: number; end: number }
export interface DayPlan {
  date: string; wake: number; bed: number; blocks: Block[]; classMin: number; taskMin: number; choreMin: number;
  awakeMin: number; load: number; overflow: { task: Task; minutes: number }[]; level: "calme" | "équilibré" | "chargé" | "surcharge";
  busyMin: number; conflicts: Conflict[]; overdue: Task[]; past: boolean; habitMin?: number;
}
/** Jours de rattrapage pour une tâche en retard : son reste est réparti sur cette fenêtre au lieu d'être tout mis aujourd'hui. */
export const OVERDUE_SPREAD = 3;

/** Colonnes pour afficher côte à côte les blocs qui se chevauchent : lane (0…) et nombre de colonnes du groupe. */
export function layoutLanes<T extends { start: number; end: number }>(blocks: T[]): { lane: number; lanes: number }[] {
  const order = blocks.map((b, i) => i).sort((a, b) => blocks[a].start - blocks[b].start || blocks[b].end - blocks[a].end);
  const out = blocks.map(() => ({ lane: 0, lanes: 1 }));
  let group: number[] = [], laneEnds: number[] = [], groupEnd = -1;
  const close = () => { for (const i of group) out[i].lanes = laneEnds.length; group = []; laneEnds = []; };
  for (const i of order) {
    const b = blocks[i];
    if (b.start >= groupEnd) close();
    let lane = laneEnds.findIndex((e) => e <= b.start);
    if (lane < 0) { lane = laneEnds.length; laneEnds.push(b.end); } else laneEnds[lane] = b.end;
    out[i].lane = lane; group.push(i); groupEnd = Math.max(b.start >= groupEnd ? b.end : groupEnd, b.end);
  }
  close();
  return out;
}

/**
 * Minutes à placer pour une tâche un jour donné : reste ÷ jours restants avant l'échéance
 * (on vise la veille), ajusté par la priorité, arrondi à 5 min.
 * Tâche en retard : reste réparti sur OVERDUE_SPREAD jours à partir d'aujourd'hui (jamais tout d'un coup).
 */
export function dailyQuota(t: Task, date: string, remaining = Math.max(0, t.estimate - t.spent), today = date): number {
  if (!(remaining > 0) || t.noPlan) return 0;
  // Plan de révision détaillé : les minutes des séances du jour (et rien les autres jours).
  if (t.revision?.length) return Math.min(remaining, revisionOn(t, date).filter((r) => !r.start).reduce((n, r) => n + r.minutes, 0));
  // Jours de travail / de révision choisis : le travail n'est placé que ces jours-là (à parts égales).
  const dd = (t.doDates ?? []).filter((d) => d >= today && d <= t.deadline);
  if (dd.length) {
    if (!dd.includes(date)) return 0;
    const n = dd.filter((d) => d >= date).length;
    return Math.min(remaining, Math.ceil(remaining / n / 5) * 5);
  }
  const left = daysBetween(date, t.deadline);
  const spread = left < 0 ? Math.max(1, OVERDUE_SPREAD - daysBetween(today, date)) : Math.max(1, left);
  const factor = t.priority === 3 ? 1.25 : t.priority === 1 ? 0.85 : 1;
  return Math.min(remaining, Math.ceil(((remaining / spread) * factor) / 5) * 5);
}
/** L'événement a-t-il lieu ce jour-là ? (début, fin de récurrence, occurrences supprimées) */
export function eventOn(e: PlanEvent, date: string): boolean {
  if (date < e.date || (e.until && date > e.until) || (e.skipped ?? []).includes(date)) return false;
  switch (e.recurrence) {
    case "none": return date === e.date;
    case "daily": return true;
    case "weekly": return daysBetween(e.date, date) % 7 === 0;
    case "biweekly": return daysBetween(e.date, date) % 14 === 0;
    case "monthly": return parseISO(date).getDate() === parseISO(e.date).getDate();
  }
}
export function choreScheduledOn(c: Chore, d: Date): boolean {
  if (c.recurrence === "once") return iso(d) === c.date;
  if (c.recurrence === "daily") return true;
  if (weekday(d) !== c.day) return false;
  return c.recurrence === "weekly" || isoWeek(d) % 2 === 0;
}
export function choreAssignee(c: Chore, d: Date): string {
  if (!c.assignees.length) return "—";
  if (c.recurrence === "once") return c.assignees[0];
  // Index de jour calculé sur la date locale (indépendant du fuseau et de l'heure d'été).
  const dayIdx = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  const idx = c.recurrence === "daily" ? dayIdx : c.recurrence === "weekly" ? isoWeek(d) : Math.floor(isoWeek(d) / 2);
  return c.assignees[idx % c.assignees.length];
}

/**
 * Plan d'une journée. `remaining` = reste à faire par tâche (simulation multi-jours) ;
 * les journées passées ne reçoivent aucun bloc automatique.
 */
export function planDay(state: AppState, date: string, remaining?: Map<ID, number>, today = todayISO()): DayPlan {
  const d = parseISO(date);
  const { settings, classes, courses, tasks, chores } = state;
  const isHard = (k: Block["kind"]) => k === "class" || k === "busy" || k === "event";
  const dayEvents = (state.events ?? []).filter((e) => eventOn(e, date) && toMin(e.end) > toMin(e.start));
  const feedColor = new Map((settings.feeds ?? []).map((f) => [f.id, f.color]));
  const dayFeed = (state.feedEvents ?? []).filter((e) => e.date === date && !e.allDay && !(settings.hiddenFeed ?? []).includes(`${e.uid}|${e.date}`) && feedColor.has(e.feedId) && toMin(e.end) > toMin(e.start));
  const wd = weekday(d);
  const dayClasses = classes.filter((c) => classOn(c, date)).sort((a, b) => toMin(a.start) - toMin(b.start));
  const nextDay = addDays(d, 1);
  const tomorrowFirst = [...classes.filter((c) => classOn(c, iso(nextDay))).map((c) => toMin(c.start)),
    ...(state.feedEvents ?? []).filter((e) => e.date === iso(nextDay) && !e.allDay && feedColor.has(e.feedId)).map((e) => toMin(e.start))].sort((a, b) => a - b)[0];
  const firstToday = [...dayClasses.map((c) => toMin(c.start)), ...dayFeed.map((e) => toMin(e.start))].sort((a, b) => a - b)[0];
  const wake = firstToday !== undefined ? Math.min(toMin(settings.wakeDefault), firstToday - settings.prepMinutes) : toMin(settings.wakeDefault) + 60;
  let bed = toMin(settings.bedDefault);
  if (tomorrowFirst !== undefined) {
    const idealBed = tomorrowFirst - settings.prepMinutes - 5 * 90 - settings.fallAsleep + 1440;
    bed = Math.min(bed < 600 ? bed + 1440 : bed, idealBed);
  } else if (bed < 600) bed += 1440;
  const color = (id: ID | null) => courses.find((c) => c.id === id)?.color;

  const fixed: Block[] = [
    ...dayClasses.map((c): Block => ({ start: toMin(c.start), end: toMin(c.end), kind: "class", label: `${courses.find((x) => x.id === c.courseId)?.name ?? "Cours"} · ${c.room}`, color: color(c.courseId), refId: c.id })),
    { start: toMin((settings.meals ?? DEFAULT_MEALS).lunch.from), end: toMin((settings.meals ?? DEFAULT_MEALS).lunch.to), kind: "meal" as const, label: "Déjeuner" },
    { start: toMin((settings.meals ?? DEFAULT_MEALS).dinner.from), end: toMin((settings.meals ?? DEFAULT_MEALS).dinner.to), kind: "meal" as const, label: "Dîner" },
    ...(settings.unavailable ?? []).filter((u) => u.day === wd && toMin(u.end) > toMin(u.start)).map((u): Block => ({ start: toMin(u.start), end: toMin(u.end), kind: "busy", label: u.label || "Indisponible", refId: u.id })),
    ...dayFeed.map((e): Block => ({ start: toMin(e.start), end: toMin(e.end), kind: "class", label: e.room ? `${e.title} · ${e.room}` : e.title, color: settings.feedColors?.[norm(e.title)] ?? feedColor.get(e.feedId), refId: e.uid, feedId: e.feedId })),
    ...dayEvents.map((e): Block => ({ start: toMin(e.start), end: toMin(e.end), kind: "event", label: e.title, color: e.color, refId: e.id })),
    // Tâches perso avec horaire précis : bloc fixe (comme un rendez-vous).
    ...(state.todos ?? []).filter((t) => !t.done && t.due === date && t.start && (!t.end || toMin(t.end) > toMin(t.start)))
      .map((t): Block => ({ start: toMin(t.start!), end: t.end ? toMin(t.end) : toMin(t.start!) + 30, kind: "event", label: `✓ ${t.text}`, color: "#7a5af5", refId: t.id, ...(!t.end || t.hideEnd ? { noEnd: true } : {}) })),
    // Routines affichées dans le calendrier, à leur heure (sans heure : placées plus bas, dans un créneau libre).
    ...(date < today ? [] : (state.habits ?? []).filter((h) => h.inCalendar && h.time && habitOn(h, date) && !h.done.includes(date))
      .map((h): Block => ({ start: toMin(h.time!), end: toMin(h.time!) + (h.duration ?? 15), kind: "habit", label: `${h.emoji} ${h.name}`, color: HABIT_CATS.find((c) => c.k === h.cat)?.color, refId: h.id }))),
  ];
  const hardSpans = fixed.filter((b) => isHard(b.kind)).map((b) => [b.start, b.end]);
  for (let i = fixed.length - 1; i >= 0; i--) if (fixed[i].kind === "meal" && hardSpans.some(([s0, e0]) => s0 < fixed[i].end && e0 > fixed[i].start)) fixed.splice(i, 1);
  // Corvées à heure fixe (les miennes, non faites) : bloc fixe à l'heure choisie.
  const slotOf = (c: Chore) => c.pinned?.[date] ?? c.time;
  const timedChores = date < today ? [] : chores.filter((c) => slotOf(c) && choreScheduledOn(c, d) && choreAssignee(c, d) === "Moi" && !c.done.includes(date) && !(c.skipped ?? []).includes(date));
  // Tâches à créneau précis : bloc fixe le jour choisi.
  for (const t of tasks) if (t.slot && t.status !== "done" && t.slot.date === date && toMin(t.slot.end) > toMin(t.slot.start))
    fixed.push({ start: toMin(t.slot.start), end: toMin(t.slot.end), kind: "task", label: t.kind === "examen" ? `Révision · ${t.title}` : t.title, color: courses.find((c) => c.id === t.courseId)?.color, refId: t.id, ...(t.hideEnd ? { noEnd: true } : {}) });
  // Séances de révision / de travail à heure choisie : blocs fixes.
  for (const t of tasks) if (t.status !== "done" && t.revision?.length) for (const r of revisionOn(t, date)) if (r.start) {
    const st = toMin(r.start), en = Math.min(1439, st + r.minutes);
    if (en > st) fixed.push({ start: st, end: en, kind: "task", label: `${t.kind === "examen" ? "Révision · " : ""}${t.title}${r.topic ? ` — ${r.topic}` : ""}`, color: courses.find((c) => c.id === t.courseId)?.color, refId: t.id });
  }
  // Heure choisie par l'utilisateur : jamais déplacée. Heure figée automatiquement : décalée si elle chevauche un autre bloc.
  const byTime = [...timedChores].sort((a, b) => Number(!!b.time) - Number(!!a.time) || toMin(slotOf(a)!) - toMin(slotOf(b)!));
  for (const c of byTime) {
    let t = toMin(slotOf(c)!);
    if (!c.time) t = freeStart(t, c.minutes, fixed.filter((b) => b.kind !== "meal" && b.kind !== "sleep"));
    fixed.push({ start: t, end: t + c.minutes, kind: "chore", label: c.name, refId: c.id });
  }
  // Chevauchements entre cours et indisponibilités (jamais déplacés automatiquement : seulement signalés).
  const hard = fixed.filter((b) => isHard(b.kind)).sort((x, y) => x.start - y.start);
  const conflicts: Conflict[] = [];
  for (let i = 0; i < hard.length; i++) for (let j = i + 1; j < hard.length; j++) {
    // Deux cours au même moment = choix possible (groupes, options) : pas un conflit. Seuls comptent les chevauchements
    // avec une indisponibilité ou un événement personnel.
    if (hard[i].kind === "class" && hard[j].kind === "class") continue;
    if (hard[j].start < hard[i].end) conflicts.push({ a: hard[i].label, b: hard[j].label, start: hard[j].start, end: Math.min(hard[i].end, hard[j].end) });
  }
  const past = date < today;

  // Créneaux libres = journée éveillée moins les blocs fixes, avec 10 min de tampon après chaque cours.
  const busy = fixed.map((b) => [b.start, isHard(b.kind) ? b.end + 10 : b.end] as [number, number]).sort((a, b) => a[0] - b[0]);
  const free: [number, number][] = [];
  // Aujourd'hui : rien n'est placé automatiquement avant l'heure actuelle (arrondie aux 5 min suivantes).
  const n = new Date(), nowMin = date === iso(n) ? Math.ceil((n.getHours() * 60 + n.getMinutes() + 5) / 5) * 5 : -1;
  let cursor = Math.max(wake + 30, nowMin);
  for (const [s, e] of busy) { if (s > cursor) free.push([cursor, Math.min(s, bed)]); cursor = Math.max(cursor, e); }
  if (cursor < bed - 30) free.push([cursor, bed - 30]);

  const due = past ? [] : chores.filter((c) => !slotOf(c) && choreScheduledOn(c, d) && choreAssignee(c, d) === "Moi" && !c.done.includes(date) && !(c.skipped ?? []).includes(date));
  const open = tasks.filter((t) => t.status !== "done" && !t.slot);
  const overdue = open.filter((t) => t.deadline < today && (remaining?.get(t.id) ?? t.estimate - t.spent) > 0);
  const queue = (past ? [] : open)
    .map((t) => ({ t, q: dailyQuota(t, date, remaining ? remaining.get(t.id) ?? 0 : Math.max(0, t.estimate - t.spent), today) }))
    .filter((x) => x.q > 0)
    .sort((a, b) => daysBetween(date, a.t.deadline) - daysBetween(date, b.t.deadline) || b.t.priority - a.t.priority);

  const blocks: Block[] = [...fixed];
  /** Place `minutes` dans les créneaux libres (blocs ≤ maxBlock, 10 min de pause). `pref` : plage préférée, essayée d'abord. */
  const place = (minutes: number, mk: (s: number, e: number) => Block, pref?: [number, number]): number => {
    let left = minutes;
    const pass = (win?: [number, number]) => {
      for (let i = 0; i < free.length && left > 0; i++) {
        const slot = free[i], a = win ? Math.max(slot[0], win[0]) : slot[0], e = win ? Math.min(slot[1], win[1]) : slot[1];
        let cur = a;
        while (left > 0 && e - cur >= 15) { const len = Math.min(left, settings.maxBlock, e - cur); blocks.push(mk(cur, cur + len)); left -= len; cur += len + 10; }
        if (cur > a) { const rest: [number, number][] = []; if (a - slot[0] >= 1) rest.push([slot[0], a]); if (slot[1] - cur >= 1) rest.push([cur, slot[1]]); free.splice(i, 1, ...rest); i += rest.length - 1; }
      }
    };
    if (pref) pass(pref);
    if (left > 0) pass();
    return Math.max(0, left);
  };
  let habitMin = fixed.filter((b) => b.kind === "habit").reduce((n, b) => n + b.end - b.start, 0);
  if (!past) for (const h of state.habits ?? []) if (h.inCalendar && !h.time && habitOn(h, date) && !h.done.includes(date)) {
    const len = h.duration ?? 15, rest = place(len, (s0, e0) => ({ start: s0, end: e0, kind: "habit", label: `${h.emoji} ${h.name}`, color: HABIT_CATS.find((c) => c.k === h.cat)?.color, refId: h.id }));
    habitMin += len - rest;
  }
  let choreMin = timedChores.reduce((n, c) => n + c.minutes, 0);
  for (const c of due) { const rest = place(c.minutes, (s, e) => ({ start: s, end: e, kind: "chore", label: c.name, refId: c.id })); choreMin += c.minutes - rest; }
  const overflow: DayPlan["overflow"] = [];
  let taskMin = fixed.filter((b) => b.kind === "task").reduce((n, b) => n + b.end - b.start, 0);
  for (const { t, q } of queue) {
    const topic = revisionOn(t, date).filter((r) => !r.start).map((r) => r.topic).filter(Boolean).join(", ");
    const rest = place(q, (s, e) => ({ start: s, end: e, kind: "task", label: `${t.kind === "examen" ? "Révision · " : ""}${t.title}${topic ? ` — ${topic}` : ""}`, color: color(t.courseId), refId: t.id }), taskPrefer(t) ? preferredWindow(taskPrefer(t)!) : undefined);
    taskMin += q - rest;
    if (rest > 0) overflow.push({ task: t, minutes: rest });
  }
  blocks.sort((a, b) => a.start - b.start);
  // Cours simultanés (au choix) : on compte le temps réellement occupé (union des créneaux), pas leur somme.
  const classMin = fixed.filter((b) => b.kind === "class").sort((x, y) => x.start - y.start)
    .reduce((acc, b) => { const s0 = Math.max(b.start, acc.end); return { end: Math.max(acc.end, b.end), n: acc.n + Math.max(0, b.end - s0) }; }, { end: -1, n: 0 }).n;
  const busyMin = fixed.filter((b) => b.kind === "busy" || b.kind === "event").reduce((n, b) => n + b.end - b.start, 0);
  const awakeMin = Math.max(1, bed - wake);
  const overflowMin = overflow.reduce((n, o) => n + o.minutes, 0);
  // Saturation : temps engagé / temps éveillé « productif » (on réserve 30 % à la récupération).
  const load = (classMin + busyMin + taskMin + choreMin + habitMin + overflowMin) / (awakeMin * 0.7);
  const level = load > 1 ? "surcharge" : load > 0.85 ? "chargé" : load > 0.5 ? "équilibré" : "calme";
  return { date, wake, bed, blocks, classMin, taskMin, choreMin, awakeMin, load, overflow, level, busyMin, conflicts, overdue, past, habitMin };
}
/**
 * Plans de `n` jours à partir de `start`, en simulant l'avancement : ce qui est planifié un jour
 * est retiré du reste à faire des jours suivants (pas de double comptage de la charge).
 */
export function planRange(state: AppState, start: string, n: number, today = todayISO()): DayPlan[] {
  const rem = new Map(state.tasks.filter((t) => t.status !== "done").map((t) => [t.id, Math.max(0, t.estimate - t.spent)] as [ID, number]));
  const out: DayPlan[] = [];
  const first = start < today ? today : start;
  // Les jours entre aujourd'hui et `start` consomment aussi du travail.
  for (let i = 0; i < daysBetween(first, start); i++) consume(planDay(state, iso(addDays(parseISO(first), i)), rem, today), rem);
  for (let i = 0; i < n; i++) { const p = planDay(state, iso(addDays(parseISO(start), i)), rem, today); if (!p.past) consume(p, rem); out.push(p); }
  return out;
}
function consume(p: DayPlan, rem: Map<ID, number>) {
  for (const b of p.blocks) if (b.kind === "task" && b.refId) rem.set(b.refId, Math.max(0, (rem.get(b.refId) ?? 0) - (b.end - b.start)));
}
/** Plan d'un jour donné, cohérent avec la simulation depuis aujourd'hui. */
export function planFor(state: AppState, date: string, today = todayISO()): DayPlan {
  return date <= today ? planDay(state, date, undefined, today) : planRange(state, date, 1, today)[0];
}

// ---------------------------------------------------------------- Calculs dérivés
export function lastNDays(n: number): string[] { const t = new Date(); return Array.from({ length: n }, (_, i) => iso(addDays(t, i - n + 1))); }
export function bedtimeOptions(wakeMin: number, fallAsleep: number) {
  return [6, 5, 4].map((cycles) => ({ cycles, bed: wakeMin - cycles * 90 - fallAsleep, hours: (cycles * 90) / 60 }));
}


export interface PantryItem { key: string; name: string; date: string; expenseId: ID }
/** Ce qu'il y a probablement à la maison : articles des achats « Courses » / tickets des `days` derniers jours, non marqués comme finis.
 *  Estimation d'après les achats enregistrés : l'application ne sait pas ce qui a été consommé tant qu'on ne le lui dit pas. */
export function pantryItems(state: AppState, today: string, days = 21): PantryItem[] {
  const used = new Set(state.pantryUsed ?? []);
  const from = iso(addDays(parseISO(today), -days));
  return state.budget.expenses
    .filter((e) => e.items?.length && e.received !== false && e.date >= from && e.date <= today && (e.source === "courses" || e.source === "ticket"))
    .flatMap((e) => e.items!.map((name, i) => ({ key: `${e.id}|${i}`, name, date: e.date, expenseId: e.id })))
    .filter((x) => !used.has(x.key))
    .sort((a, b) => b.date.localeCompare(a.date));
}
/** Achats commandés / en livraison, pas encore reçus : à confirmer avant d'être « à la maison ». */
export function pendingReceipts(state: AppState): { expenseId: ID; date: string; label: string; items: string[] }[] {
  return state.budget.expenses.filter((e) => e.received === false && e.items?.length).map((e) => ({ expenseId: e.id, date: e.date, label: e.label, items: e.items! })).sort((a, b) => b.date.localeCompare(a.date));
}
/** Ligne de ticket confirmée par l'utilisateur, prête à être rapprochée de la liste de courses. */
export interface ReceiptLine { name: string; price: number; qty: number; aisle: Aisle }
/** Rapproche un ticket de la liste : un article déjà présent (même produit, comparaison prudente) est coché sans changer
 *  son prix habituel (sauf s'il n'en avait pas) ; un article inconnu est ajouté, coché. Idempotent : rejouer le même
 *  ticket ne crée aucun doublon (chaque ligne du ticket n'utilise qu'un article de la liste). */
export function applyReceiptToGroceries(list: GroceryItem[], lines: ReceiptLine[], newId: () => ID): { groceries: GroceryItem[]; matched: number; added: number } {
  let groceries = [...list]; const used = new Set<ID>(); let matched = 0, added = 0;
  for (const l of lines) {
    const name = l.name.trim(); if (!name) continue;
    const price = l.price > 0 ? Math.round(l.price * 100) / 100 : 0;
    const hit = groceries.find((g) => !used.has(g.id) && sameProduct(g.name, name));
    if (hit) { used.add(hit.id); matched++; groceries = groceries.map((g) => (g.id === hit.id ? { ...g, checked: true, price: g.price > 0 ? g.price : price } : g)); }
    else { const g: GroceryItem = { id: newId(), name, aisle: l.aisle, qty: l.qty > 1 ? `x${l.qty}` : "", checked: true, price }; used.add(g.id); groceries.push(g); added++; }
  }
  return { groceries, matched, added };
}
export { parseReceipt, parseReceiptItems, toCents, toAmount, itemsTotalCents, totalDivergence, productKey, sameProduct, receiptFingerprint } from "./receipt.ts";
export type { ReceiptResult, ReceiptItem, TotalStatus, DateStatus, StoreConfidence } from "./receipt.ts";

/** Checklist nettoyée (texte non vide, 40 étapes max). */
export function cleanSteps(v: unknown, withDone: boolean): Step[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x) => x && typeof x.id === "string" && typeof x.text === "string" && x.text.trim())
    .slice(0, 40).map((x) => ({ id: x.id, text: x.text.trim().slice(0, 120), ...(withDone ? { done: !!x.done } : {}) }));
}
/** Étapes cochées d'une corvée pour une date. */
export const choreStepsDone = (c: Chore, date: string) => (c.stepsDone?.[date] ?? []).filter((id) => c.steps?.some((x) => x.id === id));

/** Couché / levé « à l'heure » par défaut : au plus 15 min après l'heure visée (coucher tardif compté après minuit). */
export function onTimeGuess(bed: string, wake: string, bedTarget: string, wakeTarget: string) {
  const late = (t: number, target: number) => { let d = t - target; if (d > 720) d -= 1440; if (d < -720) d += 1440; return d > 15; };
  return { bedOk: !late(toMin(bed), toMin(bedTarget)), wakeOk: !late(toMin(wake), toMin(wakeTarget)) };
}
export interface OnTimeCount { ok: number; late: number }
/** Compteurs « à l'heure / pas à l'heure » (nuits renseignées), sur les `days` derniers jours (toutes si absent). */
export function onTimeStats(logs: SleepLog[], today: string, days?: number) {
  const ls = logs.filter((l) => l.date <= today && (days === undefined || daysBetween(l.date, today) < days));
  const count = (k: "bedOk" | "wakeOk"): OnTimeCount => ({ ok: ls.filter((l) => l[k] === true).length, late: ls.filter((l) => l[k] === false).length });
  // Série en cours : nuits consécutives (les plus récentes) où coucher ET réveil étaient à l'heure.
  let streak = 0;
  for (const l of [...ls].sort((a, b) => b.date.localeCompare(a.date))) { if (l.bedOk && l.wakeOk) streak++; else if (l.bedOk === false || l.wakeOk === false) break; }
  return { bed: count("bedOk"), wake: count("wakeOk"), streak };
}

/** Tâches à l'heure : terminées au plus tard le jour de l'échéance ; en retard : terminées après, ou encore ouvertes après l'échéance. */
export function taskOnTimeStats(tasks: Task[], today: string, days?: number): OnTimeCount {
  const inWin = (d: string) => days === undefined || daysBetween(d, today) < days;
  let ok = 0, late = 0;
  for (const t of tasks) {
    if (t.deadline === NO_DEADLINE) continue;
    // Tâche avec un créneau précis : jugée sur l'heure de fin du créneau (pas seulement sur le jour).
    if (t.slot) {
      const endM = ON_TIME_BY_TIME ? toMin(t.slot.end) : 24 * 60, d = t.slot.date;
      if (t.status === "done" && t.doneAt) { if (inWin(t.doneAt)) { if (t.doneAt < d || (t.doneAt === d && !(t.doneTime && toMin(t.doneTime) > endM))) ok++; else late++; } }
      else if (inWin(d) && (d < today || (d === today && nowMinutes() > endM))) late++;
      continue;
    }
    // Échéance reportée après coup : le retard d'origine reste compté (historique conservé).
    const missed = missedDeadline(t);
    if (t.status === "done" && t.doneAt) { if (!inWin(t.doneAt)) continue; if (missed === null && t.doneAt <= t.deadline) ok++; else late++; }
    else if (t.status !== "done" && (missed !== null || t.deadline < today) && inWin(missed ?? t.deadline)) late++;
  }
  return { ok, late };
}
/** Corvées (les miennes) : faites le jour prévu = à l'heure ; jour passé sans être faite ni reportée = en retard. Comptées à partir de la première corvée faite/reportée (fenêtre max 1 an). */
export function choreOnTimeStats(chores: Chore[], today: string, days = 365, me = "Moi"): OnTimeCount {
  let ok = 0, late = 0;
  const t0 = parseISO(today);
  for (const c of chores) {
    if (c.shared) continue; // corvées de la colocation : pas dans vos statistiques personnelles
    const known = [...c.done, ...(c.skipped ?? [])].sort()[0];
    for (let i = 0; i < days; i++) {
      const d = addDays(t0, -i), k = iso(d);
      if (k < (known ?? today)) break; // avant la première trace : date de création inconnue, rien n'est compté
      if (!choreScheduledOn(c, d)) continue;
      const mine = (c.doneBy?.[k] ?? choreAssignee(c, d)) === me;
      if (!mine) continue;
      if (c.done.includes(k)) { if (choreDoneLate(c, k)) late++; else ok++; }
      else if ((c.skipped ?? []).includes(k)) continue;
      else if (i > 0) late++;
      else { const end = choreSlotEnd(c, k); if (end !== null && nowMinutes() > end) late++; } // aujourd'hui : créneau dépassé = pas fait à temps
    }
  }
  return { ok, late };
}

export const HABIT_CATS: { k: HabitCat; label: string; color: string }[] = [
  { k: "soin", label: "Soins", color: "#c2417a" }, { k: "santé", label: "Santé & médicaments", color: "#0f9d76" },
  { k: "sport", label: "Sport", color: "#d9822b" }, { k: "bien-être", label: "Bien-être", color: "#7a5af5" },
  { k: "maison", label: "Maison", color: "#1d9bb5" }, { k: "autre", label: "Autre", color: "#5b6b8c" },
];
/** La routine est-elle prévue ce jour-là ? */
export function habitOn(h: Habit, date: string): boolean {
  if (date < h.since) return false;
  if (h.every && h.every > 1) return daysBetween(h.since, date) % h.every === 0;      // tous les N jours
  if (h.monthDay) { const d = parseISO(date); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return d.getDate() === Math.min(h.monthDay, last); } // chaque mois
  return h.days.includes(weekday(parseISO(date)));
}
export const habitStepsDone = (h: Habit, date: string) => (h.stepsDone?.[date] ?? []).filter((id) => h.steps?.some((x) => x.id === id));
/** Faites / manquées (jours passés prévus non faits) depuis la création, sur `days` jours max. Aujourd'hui n'est jamais « manqué ». */
/** Heure limite d'une routine (heure prévue + 30 min de marge), en minutes ; null si pas d'heure ou si le réglage est « jour seulement ». */
export const habitDeadline = (h: Habit): number | null => (h.time && ON_TIME_BY_TIME ? toMin(h.time) + 30 : null);
/** Routine d'aujourd'hui non faite dont l'heure limite est passée. */
export const habitTimePassed = (h: Habit, date: string): boolean => { const e = habitDeadline(h); return date === todayISO() && !h.done.includes(date) && e !== null && nowMinutes() > e; };
/** Routine cochée trop tard (après son jour, ou après son heure limite). */
export function habitDoneLate(h: Habit, date: string): boolean {
  if (!h.done.includes(date) || !h.doneOn?.[date]) return false;
  if (h.doneOn[date] > date) return true;
  const e = habitDeadline(h), t = h.doneTime?.[date];
  return h.doneOn[date] === date && e !== null && !!t && toMin(t) > e;
}
export function habitStats(habits: Habit[], today: string, days = 365): OnTimeCount {
  let ok = 0, late = 0;
  const t0 = parseISO(today);
  for (const h of habits) for (let i = 0; i < days; i++) {
    const k = iso(addDays(t0, -i)); if (k < h.since) break;
    if (!habitOn(h, k)) continue;
    if (h.done.includes(k)) { if (habitDoneLate(h, k)) late++; else ok++; }
    else if (i > 0 || habitTimePassed(h, k)) late++;
  }
  return { ok, late };
}
/** Série : jours prévus consécutifs faits (aujourd'hui compte s'il est fait, sinon on part d'hier). */
export function habitStreak(h: Habit, today: string): number {
  let n = 0; const t0 = parseISO(today);
  for (let i = 0; i < 400; i++) {
    const k = iso(addDays(t0, -i)); if (k < h.since) break;
    if (!habitOn(h, k)) continue;
    if (h.done.includes(k)) n++; else if (i > 0) break;
  }
  return n;
}

/** Tâches perso : à l'heure = faites au plus tard le jour prévu ; en retard = faites après, ou encore ouvertes après ce jour. Sans date : non comptées. */
export function todoOnTimeStats(todos: Todo[], today: string, days?: number): OnTimeCount {
  let ok = 0, late = 0;
  const inWin = (d: string) => days === undefined || daysBetween(d, today) < days;
  for (const t of todos) {
    if (!t.due) continue;
    const endM = !ON_TIME_BY_TIME ? null : t.end ? toMin(t.end) : t.start ? toMin(t.start) : null; // heure limite si un horaire est fixé
    if (t.done && t.doneAt) { if (inWin(t.doneAt)) { const lateTime = t.doneAt === t.due && endM !== null && !!t.doneTime && toMin(t.doneTime) > endM; if (t.doneAt <= t.due && !lateTime) ok++; else late++; } }
    else if (!t.done && inWin(t.due) && (t.due < today || (t.due === today && endM !== null && nowMinutes() > endM))) late++;
  }
  return { ok, late };
}

export const TODO_KINDS: { k: TodoKind; label: string; emoji: string }[] = [
  { k: "admin", label: "Administratif", emoji: "📄" }, { k: "rdv", label: "Rendez-vous", emoji: "📅" }, { k: "appel", label: "Appel / message", emoji: "📞" },
  { k: "achat", label: "Achat / course", emoji: "🛍️" }, { k: "santé", label: "Santé", emoji: "🩺" }, { k: "perso", label: "Perso", emoji: "⭐" }, { k: "autre", label: "Autre", emoji: "📌" },
];

/** Corvée faite, mais cochée après son jour prévu. */
export function choreDoneLate(c: Chore, date: string): boolean {
  if (!c.done.includes(date) || !c.doneOn?.[date]) return false;
  if (c.doneOn[date] > date) return true;
  const end = choreSlotEnd(c, date), t = c.doneTime?.[date];
  return c.doneOn[date] === date && end !== null && !!t && toMin(t) > end;
}
/** Fin du créneau prévu d'une corvée ce jour-là (heure fixe ou créneau figé), en minutes ; null si aucun. */
let ON_TIME_BY_TIME = true;
/** Mode de jugement « à l'heure » (réglage de l'utilisateur) : appelé par l'application avant d'afficher les compteurs. */
export const setOnTimeMode = (m: "time" | "day" | undefined) => { ON_TIME_BY_TIME = m !== "day"; };
export function choreSlotEnd(c: Chore, date: string): number | null { if (!ON_TIME_BY_TIME) return null; const s = c.pinned?.[date] ?? c.time; return s ? toMin(s) + c.minutes : null; }
export const nowMinutes = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
export const nowHHMM = () => { const n = new Date(); return `${pad(n.getHours())}:${pad(n.getMinutes())}`; };

// ---------------------------------------------------------------- Série globale et niveaux (gamification douce)
/** Jours où au moins une chose a été faite (tâche, tâche perso, corvée, routine). */
export function activeDays(state: AppState): Set<string> {
  const days = new Set<string>();
  for (const t of state.tasks) if (t.status === "done" && t.doneAt) days.add(t.doneAt);
  for (const t of state.todos ?? []) if (t.done && t.doneAt) days.add(t.doneAt);
  for (const c of state.chores) if (!c.shared) for (const d of c.done) days.add(c.doneOn?.[d] ?? d);
  for (const h of state.habits ?? []) for (const d of h.done) days.add(d);
  for (const r of state.restores ?? []) days.add(r.date);
  return days;
}
/** Restaurations de série : 3 par mois pour sauver un jour manqué récent (7 derniers jours, juste après un jour actif). */
export const RESTORES_PER_MONTH = 3;
export const restoresLeft = (s: Pick<AppState, "restores">, today: string) => Math.max(0, RESTORES_PER_MONTH - (s.restores ?? []).filter((r) => monthKey(r.at) === monthKey(today)).length);
/** Jours manqués qu'on peut restaurer maintenant : dans les 7 derniers jours (pas aujourd'hui), le jour d'avant étant actif. Du plus ancien au plus récent. */
export function restorableDays(s: AppState, today: string): string[] {
  const act = activeDays(s), t0 = parseISO(today), out: string[] = [];
  for (let i = 7; i >= 1; i--) { const d = iso(addDays(t0, -i)); if (!act.has(d) && act.has(iso(addDays(t0, -i - 1)))) out.push(d); }
  return out;
}

// ---------------------------------------------------------------- Compagnon de série
export const PET_KINDS: { k: string; label: string; emoji: string }[] = [
  { k: "chat", label: "Chat", emoji: "🐱" }, { k: "chien", label: "Chien", emoji: "🐶" }, { k: "renard", label: "Renard", emoji: "🦊" },
  { k: "lapin", label: "Lapin", emoji: "🐰" }, { k: "panda", label: "Panda", emoji: "🐼" }, { k: "dragon", label: "Dragon", emoji: "🐲" }];
export interface Pet { name: string; kind: string; born: string; fed: string[] }
/** Paliers de croissance (points = jours actifs depuis l'adoption + repas). */
export const PET_STAGES: { min: number; name: string }[] = [{ min: 0, name: "Œuf" }, { min: 3, name: "Bébé" }, { min: 10, name: "Jeune" }, { min: 25, name: "Adulte" }, { min: 60, name: "Légendaire" }];
export interface PetStatus { pet: Pet; emoji: string; stage: number; stageName: string; growth: number; nextAt: number | null; progress: number; mood: "heureux" | "attend" | "endormi"; message: string; canFeed: boolean; fedToday: boolean; streak: number }
export function petStatus(s: AppState, today: string): PetStatus | null {
  const pet = s.pet; if (!pet) return null;
  const days = activeDays(s), active = [...days].filter((d) => d >= pet.born && d <= today).length, fed = new Set(pet.fed.filter((d) => d >= pet.born && d <= today)).size;
  const growth = active + fed;
  let stage = 0; PET_STAGES.forEach((st, i) => { if (growth >= st.min) stage = i; });
  const next = PET_STAGES[stage + 1]?.min ?? null, from = PET_STAGES[stage].min;
  const st = globalStreak(days, today), todayDone = days.has(today), yest = days.has(iso(addDays(parseISO(today), -1)));
  const mood = todayDone ? "heureux" : yest ? "attend" : "endormi";
  const kind = PET_KINDS.find((k) => k.k === pet.kind) ?? PET_KINDS[0];
  const message = mood === "heureux" ? (st.current >= 7 ? `${pet.name} rayonne : ${st.current} jours d'affilée !` : `${pet.name} est ravi·e de ta journée.`)
    : mood === "attend" ? `${pet.name} t'attend : une petite chose aujourd'hui et il·elle grandit.` : `${pet.name} fait la sieste. Reprends quand tu veux : il·elle sera là, et tu peux restaurer un jour manqué.`;
  return { pet, emoji: stage === 0 ? "🥚" : kind.emoji, stage, stageName: PET_STAGES[stage].name, growth, nextAt: next, progress: next === null ? 1 : (growth - from) / (next - from), mood, message, canFeed: todayDone && !pet.fed.includes(today), fedToday: pet.fed.includes(today), streak: st.current };
}
/** Points : 10 par chose faite, +5 si elle l'a été à l'heure. */
export function xpOf(state: AppState): number {
  const today = todayISO();
  const n = state.tasks.filter((t) => t.status === "done").length + (state.todos ?? []).filter((t) => t.done).length
    + state.chores.reduce((k, c) => k + (c.shared ? 0 : c.done.length), 0) + (state.habits ?? []).reduce((k, h) => k + h.done.length, 0);
  const onTime = taskOnTimeStats(state.tasks, today).ok + todoOnTimeStats(state.todos ?? [], today).ok + choreOnTimeStats(state.chores, today).ok;
  return n * 10 + onTime * 5;
}
export const LEVELS = ["Graine", "Pousse", "Bourgeon", "Fleur", "Arbuste", "Arbre", "Forêt", "Montagne", "Étoile", "Comète", "Galaxie"];
/** Niveau n atteint à 50·n·(n−1) points (0, 100, 300, 600…). */
export function levelOf(xp: number) {
  let lv = 1; while (50 * (lv + 1) * lv <= xp) lv++;
  const from = 50 * lv * (lv - 1), to = 50 * (lv + 1) * lv;
  return { level: lv, name: LEVELS[Math.min(lv - 1, LEVELS.length - 1)], from, to, progress: (xp - from) / (to - from) };
}
/** Série globale : jours consécutifs actifs (aujourd'hui compte s'il est actif, sinon on part d'hier). */
export function globalStreak(days: Set<string>, today: string): { current: number; best: number; todayDone: boolean } {
  const t0 = parseISO(today); let current = 0;
  const todayDone = days.has(today);
  for (let i = todayDone ? 0 : 1; i < 2000; i++) { if (days.has(iso(addDays(t0, -i)))) current++; else break; }
  const sorted = [...days].sort(); let best = 0, run = 0, prev = "";
  for (const d of sorted) { run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return { current, best: Math.max(best, current), todayDone };
}

/** Premier début possible ≥ `start` (sinon le plus proche avant) pour un bloc de `len` min sans chevaucher `others` ; 5 min de marge ignorées. */
export function freeStart(start: number, len: number, others: { start: number; end: number }[], limit = 24 * 60): number {
  const list = [...others].sort((a, b) => a.start - b.start);
  let t = Math.max(0, start), moved = true, guard = 0;
  while (moved && guard++ < 50) { moved = false; for (const o of list) if (t < o.end && t + len > o.start) { t = o.end; moved = true; } }
  if (t + len <= limit) return t;
  // Pas de place après : on cherche avant.
  t = Math.min(start, limit - len); moved = true; guard = 0;
  while (moved && guard++ < 50) { moved = false; for (const o of [...list].reverse()) if (t < o.end && t + len > o.start) { t = o.start - len; moved = true; } }
  return Math.max(0, t);
}

/** Tâche perso cochée trop tard (après son jour, ou après son heure de fin selon le réglage). */
export function todoDoneLate(t: Todo): boolean {
  if (!t.done || !t.due || !t.doneAt) return false;
  if (t.doneAt > t.due) return true;
  const endM = !ON_TIME_BY_TIME ? null : t.end ? toMin(t.end) : t.start ? toMin(t.start) : null;
  return t.doneAt === t.due && endM !== null && !!t.doneTime && toMin(t.doneTime) > endM;
}
/** Tâche académique terminée trop tard (après l'échéance, ou après la fin de son créneau précis selon le réglage). */
export function taskDoneLate(t: Task): boolean {
  if (t.status !== "done" || !t.doneAt || t.deadline === NO_DEADLINE) return false;
  if (t.slot) { const endM = ON_TIME_BY_TIME ? toMin(t.slot.end) : 24 * 60; return t.doneAt > t.slot.date || (t.doneAt === t.slot.date && !!t.doneTime && toMin(t.doneTime) > endM); }
  return t.doneAt > t.deadline || missedDeadline(t) !== null;
}
/** Première échéance manquée puis reportée (report fait après la date prévue) ; null si jamais reportée en retard. */
export function missedDeadline(t: { postponed?: Postponement[] }): string | null {
  const m = (t.postponed ?? []).find((p) => p.at > p.from);
  return m ? m.from : null;
}
/** Moments de la journée proposés (heure représentative + plage où le planning place de préférence le travail). */
export const DUE_PRESETS: { k: string; label: string; time: string; window: [number, number] }[] = [
  { k: "matin", label: "Matin", time: "09:00", window: [7 * 60, 12 * 60] }, { k: "midi", label: "Midi", time: "12:00", window: [12 * 60, 14 * 60 + 30] },
  { k: "aprem", label: "Après-midi", time: "15:00", window: [14 * 60 + 30, 18 * 60] }, { k: "soir", label: "Soir", time: "20:00", window: [18 * 60, 23 * 60] }];
/** Moment préféré d'une tâche : `prefer`, ou (anciennes données, hors examen) `dueTime`. */
export const taskPrefer = (t: Pick<Task, "kind" | "prefer" | "dueTime">): string | undefined => t.prefer ?? (t.kind !== "examen" ? t.dueTime : undefined);
/** Plage préférée d'un moment (« 09:00 » → matin…) ; une heure choisie donne la plage qui la suit (3 h). */
export const preferredWindow = (time: string): [number, number] => DUE_PRESETS.find((p) => p.time === time)?.window ?? [toMin(time), toMin(time) + 180];
/** Libellé lisible d'un moment préféré : « le matin », « vers 14:30 »… */
export const momentLabel = (time: string) => { const p = DUE_PRESETS.find((x) => x.time === time); return p ? (p.k === "midi" ? "à midi" : p.k === "aprem" ? "l'après-midi" : `le ${p.label.toLowerCase()}`) : `vers ${time}`; };
/** Séances de révision d'un jour donné (plan détaillé d'un examen). */
export const revisionOn = (t: Task, date: string) => (t.revision ?? []).filter((r) => r.date === date && !r.done);
/** Répartit `total` minutes en séances sur les `dates` données (pas de 5 min), thèmes pris dans la liste (cycliquement). */
export function buildRevisionPlan(dates: string[], total: number, topics: string[], newId: () => ID = uid): RevisionSession[] {
  const ds = [...new Set(dates)].sort(); if (!ds.length || !(total > 0)) return [];
  const per = Math.max(5, Math.ceil(total / ds.length / 5) * 5);
  let left = total;
  return ds.map((date, i) => { const minutes = Math.min(per, left); left -= minutes; return { id: newId(), date, topic: topics.length ? topics[i % topics.length] : "", minutes: Math.max(0, minutes) }; }).filter((r) => r.minutes > 0);
}
/** Est-on dans la plage de nuit [from, to[ (peut passer minuit) ? Sert au thème automatique. */
export function isNightTime(nowMin: number, from: string, to: string): boolean {
  const f = toMin(from), t = toMin(to);
  return f === t ? false : f < t ? nowMin >= f && nowMin < t : nowMin >= f || nowMin < t;
}

// ---------------------------------------------------------------- Recettes (mode cuisine)
const QTY_PREFIX = /^(\d+(?:[.,]\d+)?(?:\s?\/\s?\d+)?\s*(?:kg|g|mg|l|cl|ml|dl|c\.?\s?à\s?[cs]\.?|cuill?ères?(?:\s+à\s+(?:soupe|café))?|pincées?|tranches?|gousses?|boîtes?|sachets?|verres?|tasses?)?\b\.?)\s*(?:de\s+|d['’]\s*)?(.+)$/i;
/** « 200 g de farine » → { qty: "200 g", name: "farine" } ; sans quantité : tout est le nom. */
export function parseIngredient(line: string): { qty: string; name: string } {
  const t = line.trim(); const m = QTY_PREFIX.exec(t);
  if (!m || !m[2].trim()) return { qty: "", name: t };
  return { qty: m[1].trim(), name: m[2].trim() };
}
/** Multiplie la quantité du début de ligne (« 200 g de farine » × 1,5 → « 300 g de farine »). */
export function scaleIngredient(line: string, factor: number): string {
  if (!(factor > 0) || Math.abs(factor - 1) < 1e-9) return line;
  return line.replace(/^(\s*)(\d+(?:[.,]\d+)?)/, (_, sp: string, n: string) => { const v = Number(n.replace(",", ".")) * factor; const r = Math.round(v * 100) / 100; return sp + String(r).replace(".", ","); });
}
/** Durée (minutes) citée dans une étape de recette (« laisser mijoter 15 min »), sinon null. */
export function stepMinutes(step: string): number | null {
  const m = /(\d+)\s*(?:min(?:ute)?s?\b|mn\b)/i.exec(step); if (m) return Number(m[1]);
  const h = /(\d+)\s*h(?:eures?)?\b(?:\s*(\d+))?/i.exec(step); return h ? Number(h[1]) * 60 + Number(h[2] ?? 0) : null;
}

// ---------------------------------------------------------------- En ce moment : compte à rebours des cours et événements
export interface LiveItem { block: Block; left: number; total: number; elapsed: number }
/** Ce qui est en cours à `nowSec` (secondes depuis minuit) avec le temps restant, et le prochain créneau de la journée. Repas et sommeil exclus. */
export function liveStatus(blocks: Block[], nowSec: number): { current: LiveItem[]; next: { block: Block; in: number } | null } {
  const items = blocks.filter((b) => b.kind !== "meal" && b.kind !== "sleep" && b.end > b.start);
  const current = items.filter((b) => nowSec >= b.start * 60 && nowSec < b.end * 60).sort((a, b) => a.end - b.end || a.start - b.start)
    .map((b) => ({ block: b, left: b.end * 60 - nowSec, total: (b.end - b.start) * 60, elapsed: nowSec - b.start * 60 }));
  const nx = items.filter((b) => b.start * 60 > nowSec).sort((a, b) => a.start - b.start)[0];
  return { current, next: nx ? { block: nx, in: nx.start * 60 - nowSec } : null };
}
/** 3725 → « 1:02:05 », 125 → « 2:05 ». */
export const fmtCountdown = (sec: number) => { const s = Math.max(0, Math.round(sec)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`; };

// ---------------------------------------------------------------- Rappels
export interface Reminder { id: string; at: number; title: string; body: string }
/** Rappels à envoyer (heure locale) : veille d'une échéance, J-3 et J-1 d'un examen, coucher dans 30 min. Pur, testable : l'envoi est fait par l'interface. */
export function reminderCandidates(s: AppState, now: Date): Reminder[] {
  const cfg = s.settings.reminders; if (!cfg?.on) return [];
  const out: Reminder[] = [];
  const at = (date: string, hhmm: string) => { const [y, m, d] = date.split("-").map(Number); const [h, mi] = hhmm.split(":").map(Number); return new Date(y, m - 1, d, h, mi, 0, 0).getTime(); };
  const today = iso(now), time = /^\d{2}:\d{2}$/.test(cfg.time) ? cfg.time : "18:00";
  for (const t of s.tasks) {
    if (t.status === "done" || !t.deadline || t.deadline === NO_DEADLINE) continue;
    const left = daysBetween(today, t.deadline);
    const exam = t.kind === "examen";
    const when = exam ? (left === 3 || left === 1 ? iso(addDays(parseISO(t.deadline), -left)) : null) : (left === 1 ? today : null);
    if (!when) continue;
    out.push({ id: `${exam ? "ex" : "dl"}-${t.id}-${left}`, at: at(when, time), title: exam ? `Examen ${left === 1 ? "demain" : "dans 3 jours"}` : "À rendre demain", body: t.title });
  }
  if (cfg.bed) {
    const bed = s.settings.bedDefault, m = toMin(bed) - 30, mm = m < 0 ? m + 1440 : m;
    out.push({ id: `bed-${today}`, at: at(today, `${pad(Math.floor(mm / 60))}:${pad(mm % 60)}`), title: "Bientôt l'heure de dormir", body: `Coucher prévu à ${bed} : pense à lâcher l'écran.` });
  }
  return out.sort((a, b) => a.at - b.at);
}
