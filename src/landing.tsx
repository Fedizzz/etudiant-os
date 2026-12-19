/* Kardo — page d'accueil publique, pages légales, 404. */
import { Cube3D, Coin3D, Star3D, Mascot } from "./decor.tsx";
import { LangSwitch, getLang } from "./i18n.tsx";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cx } from "./core.ts";
import { ListChecks, useFixedHeader, useHideOnScroll, Btn, CalendarClock, GraduationCap, Timer, Wallet, ShoppingCart, Home, Moon, Sun, LayoutDashboard, Check, MoreVertical, X, Sparkles, Users, Zap, Database, Repeat, FileText } from "./base.tsx";
import { Logo } from "./auth.tsx";
import { BorderBeam, ShimmerButton } from "./ui/index.ts";
import { Illus, type IllusName } from "./illus.tsx";
import { PlannerDemo } from "./landingDemo.tsx";
import { REVIEWS, type Review } from "./reviews.ts";
import { publicReviews } from "./reviewsApi.ts";
import { ringRadius } from "./screenCorner.ts";
import { PLANS, TRIAL_DAYS } from "./billing.tsx";
import { BASE, supabase } from "./supabase.ts";
import type { Route } from "./router.ts";

type Go = (r: Route, opts?: { replace?: boolean; next?: string }) => void;
const img = (name: string) => `${BASE}screens/${name}`;
/** Fichier propre à la langue du visiteur (public/screens/<langue>/…) ; le français est à la racine. */
const vid = (name: string) => { const L = getLang(); return L === "fr" ? name : `${L}/${name}`; };
const REPO = "https://github.com/Fedizzz/etudiant-os";

/** Bascule clair / sombre (mémorisée ; l'application reprend ensuite son propre réglage). */
export function ThemeToggle() {
  const isDark = () => { const t = document.documentElement.getAttribute("data-theme"); return t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches; };
  const [dark, setDark] = useState(isDark);
  const flip = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("kardo/theme", JSON.stringify(next)); } catch { /* facultatif */ }
    setDark(!dark);
  };
  return <Btn variant="ghost" size="sm" onClick={flip} aria-label={dark ? "Passer en mode clair" : "Passer en mode sombre"} title={dark ? "Mode clair" : "Mode sombre"}>{dark ? <Sun size={17} /> : <Moon size={17} />}</Btn>;
}

function Nav({ go, signedIn }: { go: Go; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const [headerRef] = useFixedHeader();
  const links: [string, string][] = [["#fonctionnalites", "Fonctionnalités"], ["#comment", "Comment ça marche"], ["#nouveautes", "Nouveautés"], ["#avantages", "Avantages"], ...(__WHOP__ ? [["#tarifs", "Tarifs"] as [string, string]] : []), ["#faq", "FAQ"]];
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);
  // Rubrique en cours : mise en évidence du lien correspondant pendant le défilement.
  const [active, setActive] = useState("");
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const els = links.map(([h]) => document.getElementById(h.slice(1))).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setActive(e.target.id); }, { rootMargin: "-35% 0px -55% 0px" });
    els.forEach((e) => io.observe(e)); return () => io.disconnect();
  }, []);
  return (
    <>
    <header ref={headerRef} className="relative z-40 border-b-2 border-dashed border-line bg-bg lg:sticky lg:top-0" style={{ paddingTop: "var(--safe-top)", backgroundColor: "rgb(var(--bg))" }}>
      <nav className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-3 sm:gap-4 sm:px-6" aria-label="Navigation principale">
        <Logo onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} />
        <ul className="ml-6 hidden gap-1 lg:flex">{links.map(([h, l]) => <li key={h}><a href={h} aria-current={active === h.slice(1) ? "true" : undefined} className={cx("rounded-lg px-3 py-2 text-[14px] font-semibold transition hover:bg-sunken hover:text-fg", active === h.slice(1) ? "bg-hi/70 text-[rgb(24_22_46)]" : "text-muted")}>{l}</a></li>)}</ul>
        <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span className="hidden items-center gap-2 sm:flex"><LangSwitch /><ThemeToggle /></span>
          {signedIn || !supabase ? <Btn variant="primary" size="sm" className="whitespace-nowrap" onClick={() => go({ name: "app", view: "dashboard" })}><span className="hidden min-[400px]:inline">{signedIn ? "Ouvrir mon espace" : "Ouvrir l'application"}</span><span className="min-[400px]:hidden">Ouvrir</span></Btn> : <>
            <Btn variant="ghost" className="hidden sm:inline-flex" onClick={() => go({ name: "login" })}>Se connecter</Btn>
            <Btn variant="primary" size="sm" className="whitespace-nowrap" onClick={() => go({ name: "signup" })}><span className="hidden min-[400px]:inline">{__WHOP__ ? "Essai gratuit 5 jours" : "Commencer gratuitement"}</span><span className="min-[400px]:hidden">S'inscrire</span></Btn>
          </>}
          <Btn variant="soft" size="sm" className="lg:hidden" aria-label="Menu" aria-expanded={open} aria-controls="land-menu" onClick={() => setOpen(!open)}>{open ? <X size={17} /> : <MoreVertical size={18} strokeWidth={3} />}</Btn>
        </div>
      </nav>
      {open && (
        <div id="land-menu" className="inked mx-4 mb-3 flex flex-col gap-1 rounded-[20px] bg-panel p-2 lg:hidden animate-pop">
          {links.map(([h, l]) => <a key={h} href={h} onClick={() => setOpen(false)} className="rounded-xl px-3 py-2.5 font-semibold hover:bg-sunken">{l}</a>)}
          <div className="flex items-center gap-2 px-2 py-1 sm:hidden"><LangSwitch /><ThemeToggle /></div>
          {!signedIn && supabase && <button onClick={() => go({ name: "login" })} className="rounded-xl px-3 py-2.5 text-left font-semibold text-accent hover:bg-sunken">Se connecter</button>}
        </div>)}
    </header>
    </>
  );
}

const FEATURE_ART: Record<string, IllusName> = { "Tableau de bord": "checklist", Planning: "calendar", "Académique": "books", Focus: "stopwatch", "Budget & courses": "wallet", "Ménage": "broom", Sommeil: "moon", Colocation: "house", "Tâches perso & routines": "checklist" };
const FEATURES: { icon: React.FC<{ size?: number }>; title: string; color: string; points: string[] }[] = [
  { icon: LayoutDashboard, title: "Tableau de bord", color: "#3448f0", points: ["Tes tâches prévues aujourd'hui, avec un bouton pour lancer le focus", "Retards, échéances et charge des 7 prochains jours", "Sommeil, budget restant et ménage du jour en un coup d'œil", "Compteurs « à l'heure » : tâches, ménage, coucher et réveil", "« En ce moment » : compte à rebours du cours ou de l'événement en cours", "Cartes réorganisables et masquables avec « Personnaliser »"] },
  { icon: CalendarClock, title: "Planning", color: "#0f9d76", points: ["Emploi du temps fixe et indisponibilités (job, sport…)", "Tes devoirs répartis automatiquement dans tes créneaux libres", "Alerte de surcharge et chevauchements signalés, rien n'est déplacé sans toi", "Événements récurrents, vue semaine et export PDF", "Synchronisation de ton calendrier Celcat, iCloud ou Google (.ics)", "Sélection multiple à la souris pour déplacer plusieurs créneaux d'un coup"] },
  { icon: GraduationCap, title: "Académique", color: "#7a5af5", points: ["Modules, devoirs, examens et projets", "Tableau À faire · En cours · En révision · Terminé", "Import de l'emploi du temps depuis le PDF de ton école", "Checklist dans chaque tâche pour avancer étape par étape", "Séances de révision avant chaque examen, cochables d'un geste, avec moment préféré", "Notes manuscrites à l'encre et suivi des examens"] },
  { icon: Timer, title: "Focus", color: "#d9822b", points: ["Minuteur Pomodoro réglable et mode plein écran", "Sessions liées à une tâche ou à une matière", "Temps de travail par jour, semaine et matière", "Mini minuteur détachable qui reste visible pendant que tu travailles ailleurs", "Série de jours actifs avec restaurations et compagnon qui grandit"] },
  { icon: Wallet, title: "Budget & courses", color: "#c2417a", points: ["Budget mensuel, plafonds par catégorie, dépenses récurrentes", "Liste de courses par rayon avec prix appris de tes achats", "Lecture du ticket de caisse en photo (à vérifier avant d'enregistrer)", "Revenus, épargne avec objectif et catégories personnalisées", "Recettes avec mode cuisine pas à pas et ajout des ingrédients à ta liste", "Dettes et prêts entre amis, argent de poche et repères d'analyse"] },
  { icon: Home, title: "Ménage", color: "#1d9bb5", points: ["Corvées quotidiennes, hebdomadaires ou bimensuelles", "Rotation automatique entre colocataires", "Report sans pénalité et historique de qui a fait quoi", "Suggestions prêtes (cuisine, linge, nettoyage) et checklist par corvée", "Date, heure et durée modifiables, avec report d'une occurrence"] },
  { icon: Moon, title: "Sommeil", color: "#4f46b8", points: ["Heure de coucher conseillée selon ton premier cours", "Moyennes sur 7 et 14 jours, régularité des horaires", "Repères indicatifs, sans prétention médicale", "Coche chaque nuit si tu t'es couché·e et levé·e à l'heure"] },
  { icon: Users, title: "Colocation", color: "#e0457b", points: ["Crée un appartement et invite tes colocs avec un code", "Courses, budget et ménage partagés, avec calcul automatique de qui doit quoi", "Chacun garde son espace personnel à côté de l'espace commun"] },
  { icon: ListChecks, title: "Tâches perso & routines", color: "#2f8f4e", points: ["Liste personnelle pour tout ce qui n'est pas un devoir", "Routines quotidiennes ou hebdomadaires avec suivi sur la semaine", "Statistiques sur 30 jours pour garder le rythme"] },
];

const NEWS: { icon: React.FC<{ size?: number }>; title: string; color: string; text: string }[] = [
  ...(__WHOP__ ? [{ icon: Sparkles, title: "Assistant IA · bientôt", color: "#ff488c", text: "Bientôt : écris ou dicte, et l'assistant ajoutera tes tâches, corvées, événements, dépenses et courses. Tu pourras tout annuler." }] : []),
  { icon: Check, title: "Checklists", color: "#0f9d76", text: "Découpe une tâche ou une corvée en étapes à cocher. Quand toutes les étapes d'une corvée sont faites, elle est validée toute seule." },
  { icon: Moon, title: "À l'heure ?", color: "#4f46b8", text: "Coche si tu t'es couché·e et levé·e à l'heure. Le tableau de bord compte tes réussites, tes retards et ta série en cours, aussi pour les tâches et le ménage." },
  { icon: CalendarClock, title: "Calendrier synchronisé", color: "#3448f0", text: "Colle le lien .ics de Celcat, iCloud ou Google : tes cours apparaissent dans le planning et se mettent à jour automatiquement." },
  { icon: Wallet, title: "Revenus & épargne", color: "#c2417a", text: "Note ta paye, ta bourse ou l'argent reçu, mets de côté vers un objectif et crée tes propres catégories de dépenses." },
  { icon: FileText, title: "Planning en PDF", color: "#d9822b", text: "Vue semaine, détail de chaque créneau, couleurs personnalisées et export de ta semaine en PDF à imprimer ou partager." },
  { icon: Timer, title: "Mini minuteur", color: "#d9822b", text: "Détache le minuteur de focus dans une petite fenêtre flottante qui reste visible quand tu changes d'appli ou d'onglet." },
  { icon: CalendarClock, title: "Sélection multiple", color: "#0f9d76", text: "Dans le planning, entoure plusieurs créneaux à la souris (ou Ctrl/Maj + clic) et déplace-les tous ensemble." },
  { icon: GraduationCap, title: "Révisions simplifiées", color: "#7a5af5", text: "Des séances de révision cochables d'un geste, un moment préféré par tâche, et des horaires de déjeuner et dîner réglables." },
  { icon: Sparkles, title: "4 langues", color: "#1d9bb5", text: "Français, anglais, espagnol et arabe, et un mode sombre « carnet de nuit » repensé." },
];

const FAQ: [string, React.ReactNode][] = [
  ...(__WHOP__ ? [["Comment fonctionne l'assistant IA ?", "Bientôt disponible. Un bouton ✨ apparaîtra dans l'application : tu écriras ou dicteras une demande (« ajoute un devoir de maths pour vendredi ») et l'assistant créera ou modifiera tes éléments, en te montrant ce qu'il a fait avec un bouton Annuler. Il sera limité à 30 messages par jour, et ton message ainsi qu'un résumé de tes tâches seront envoyés à notre prestataire d'IA pour répondre."] as [string, React.ReactNode]] : []),
  ["Qu'est-ce que Kardo ?", "Une application web qui rassemble l'organisation d'un étudiant : planning, tâches, sessions de focus, budget, courses, ménage en colocation et sommeil, dans un seul tableau de bord."],
  ["À qui s'adresse l'application ?", "Aux étudiants qui jonglent entre cours, devoirs, job, budget serré et vie en colocation, et qui veulent un seul outil au lieu de cinq."],
  ["L'application est-elle gratuite ?", __WHOP__ ? "Tu profites de 5 jours d'essai gratuit, sans carte bancaire. Ensuite, un seul paiement de 39,99 € (TVA éventuelle en plus) te donne l'accès à vie : pas d'abonnement, pas de renouvellement. Le paiement est géré par Whop. Les comptes créés avant le lancement de l'offre gardent leur accès gratuit." : "Oui : l'inscription et l'utilisation sont gratuites aujourd'hui, et aucun moyen de paiement n'est demandé. Si une offre payante apparaissait un jour, elle serait annoncée à l'avance et ne concernerait pas l'accès à tes données."],
  ["Mes données sont-elles sauvegardées ?", "Oui. Avec un compte, chaque modification est enregistrée dans une base de données hébergée par Supabase. L'indicateur en haut de l'écran affiche « Enregistré » uniquement quand le serveur l'a confirmé. Tu peux aussi exporter toutes tes données en un clic."],
  ["Puis-je retrouver mes données sur plusieurs appareils ?", "Oui : connecte-toi avec le même compte sur ton ordinateur, ta tablette et ton téléphone. Les modifications sont synchronisées ; si deux appareils modifient en même temps, les deux changements sont conservés."],
  ["Et sans connexion internet ?", "Les données déjà chargées restent consultables et tu peux continuer à les modifier : les changements sont mis en attente sur l'appareil et envoyés au retour de la connexion. Certaines fonctions (lecture de ticket, import de PDF, création de compte) nécessitent internet."],
  ["Dois-je installer quelque chose ?", "Non, tout fonctionne dans le navigateur. Tu peux aussi l'ajouter à l'écran d'accueil de ton téléphone (Safari : Partager → Sur l'écran d'accueil ; Chrome : Installer l'application)."],
  ["Qui peut voir mes données ?", "Toi seul. Chaque ligne de la base est liée à ton compte et protégée par des règles d'accès (Row Level Security) testées : un autre utilisateur ne peut ni la lire, ni la modifier."],
  ["L'application existe-t-elle dans d'autres langues ?", "Oui : le bouton 🌐 en haut de l'écran passe l'interface en anglais, en espagnol ou en arabe (de droite à gauche). Ton choix est mémorisé sur l'appareil."],
  ["Puis-je importer mon emploi du temps de la fac ?", "Oui, de deux façons : importer le PDF de ton emploi du temps, ou coller le lien de ton calendrier (Celcat, iCloud, Google Agenda, Outlook…) pour qu'il se mette à jour tout seul."],
  ["Comment supprimer mon compte ?", "Réglages → Mon compte → Supprimer mon compte. Ton compte, tes données synchronisées et tes fichiers sont supprimés définitivement. Pense à exporter tes données avant si tu veux les garder. Un abonnement ou un essai en cours chez Whop est annulé ; ton achat à vie reste enregistré chez Whop comme preuve de paiement."],
];

function Kicker({ n, children }: { n: string; children: React.ReactNode }) {
  return <p className="mb-3 inline-flex items-center gap-2 font-mono text-[13px] font-bold uppercase tracking-[.14em] text-accent"><span className="rounded-md border-2 border-fg bg-hi px-1.5 py-0.5 text-[rgb(24_22_46)]">{n}</span>{children}</p>;
}

function Shot({ src, alt, w, h, className, eager }: { src: string; alt: string; w: number; h: number; className?: string; eager?: boolean }) {
  const L = getLang(); // captures de l'application dans la langue du visiteur (public/screens/<langue>/)
  return <img src={img(L === "fr" ? src : `${L}/${src}`)} alt={alt} width={w} height={h} loading={eager ? "eager" : "lazy"} decoding="async" className={cx("block h-auto w-full", className)} />;
}


/** Vidéo qui se lance toute seule (sans le son, imposé par les navigateurs) quand elle est à l'écran, et se met en pause quand on la quitte. */
function AutoVideo({ src, poster, label }: { src: string; poster: string; label: string }) {
  const ref = React.useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current; if (!v) return;
    v.muted = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(([e]) => {
      if (reduce) return;
      if (e.isIntersecting) void v.play().catch(() => { /* lecture automatique refusée : le bouton de lecture reste disponible */ }); else v.pause();
    }, { threshold: 0.5 });
    io.observe(v);
    return () => io.disconnect();
  }, [src]);
  return <video ref={ref} controls loop muted playsInline preload="metadata" poster={poster} width={1280} height={720} className="block aspect-video h-auto w-full bg-sunken" aria-label={label}><source src={src} type="video/mp4" /></video>;
}

export function Landing({ go, signedIn }: { go: Go; signedIn: boolean }) {
  const [tab, setTab] = useState(0);
  const [remoteReviews, setRemoteReviews] = useState<Review[]>([]);
  useEffect(() => { if (supabase) publicReviews(supabase).then((l) => setRemoteReviews(l.map((r) => ({ name: r.name, school: r.school ?? "", text: r.text })))).catch(() => {}); }, []);
  const allReviews = [...REVIEWS, ...remoteReviews];
  const tabs: [string, string, string][] = [["Tableau de bord", "dashboard-desktop.jpg", "Le tableau de bord avec les tâches du jour, le focus, le sommeil, la charge de la semaine et le ménage du jour"], ["Planning", "planning-desktop.jpg", "Le planning de la journée avec les cours et les blocs de travail placés automatiquement"], ["Focus", "focus-desktop.jpg", "Le minuteur de focus et le temps par matière"], ["Budget", "budget-desktop.jpg", "Le budget du mois avec dépenses par jour, récurrentes et plafonds"]];
  useEffect(() => { document.title = "Kardo — Tes études, ton organisation, un seul espace"; }, []);
  // Cadre de progression : taille de l'écran et rayon des coins de l'appareil, recalculés à chaque rotation ou redimensionnement.
  const sizeRing = () => {
    const rc = ring.current; if (!rc) return;
    const w = document.documentElement.clientWidth, h = window.innerHeight, sw = 5, r = Math.max(0, Math.min(ringRadius(), (Math.min(w, h) - sw) / 2));
    rc.setAttribute("x", String(sw / 2)); rc.setAttribute("y", String(sw / 2)); rc.setAttribute("width", String(w - sw)); rc.setAttribute("height", String(h - sw)); rc.setAttribute("rx", String(r)); rc.setAttribute("ry", String(r));
    const len = rc.getTotalLength(); rc.dataset.len = String(len); rc.style.strokeDasharray = `${len}`;
    const sh = document.documentElement.scrollHeight - h; rc.style.strokeDashoffset = String(len * (1 - (sh > 0 ? Math.min(1, window.scrollY / sh) : 0)));
  };
  useLayoutEffect(() => { sizeRing(); window.addEventListener("resize", sizeRing); window.addEventListener("orientationchange", sizeRing); return () => { window.removeEventListener("resize", sizeRing); window.removeEventListener("orientationchange", sizeRing); }; }, []);
  const bar = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGRectElement>(null);
  // Barre de progression du défilement (sans re-rendu : on écrit directement dans le style).
  useEffect(() => {
    let raf = 0;
    const upd = () => { raf = 0; const el = bar.current; if (!el) return; const h = document.documentElement.scrollHeight - window.innerHeight; const pr = h > 0 ? Math.min(1, window.scrollY / h) : 0; el.style.transform = `scaleX(${pr})`; const rc = ring.current; if (rc) { const len = Number(rc.dataset.len) || 0; rc.style.strokeDashoffset = String(len * (1 - pr)); } };
    const on = () => { if (!raf) raf = requestAnimationFrame(upd); };
    window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on); upd();
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); if (raf) cancelAnimationFrame(raf); };
  }, []);
  // Apparition douce des blocs quand on arrive dessus (classe posée avant le premier affichage : pas de scintillement).
  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const els = [...document.querySelectorAll<HTMLElement>(".landing-root main > section > *, .landing-root [data-stagger] > *")];
    els.forEach((el) => { el.classList.add("reveal"); const p = el.parentElement; if (p?.hasAttribute("data-stagger")) el.style.setProperty("--rd", `${Math.min([...p.children].indexOf(el), 8) * 70}ms`); });
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });
    els.forEach((el) => io.observe(el)); return () => { io.disconnect(); els.forEach((el) => el.classList.remove("reveal", "in")); };
  }, []);
  const start = () => go(signedIn || !supabase ? { name: "app", view: "dashboard" } : { name: "signup" });
  return (
    <div className="landing-root min-h-full overflow-x-clip bg-bg text-fg">
      <div ref={bar} className="scroll-progress" aria-hidden />
      <svg className="scroll-ring" aria-hidden focusable="false"><rect ref={ring} /></svg>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-hi focus:px-3 focus:py-2 focus:text-[rgb(24_22_46)]">Aller au contenu</a>
      <Nav go={go} signedIn={signedIn} />
      <main id="contenu">
        {/* ---------------------------------------------------------------- Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:pt-16">
          <div className="stagger-self">
            <span className="sticker inline-flex items-center gap-1.5 rounded-full border-2 border-fg bg-hi px-3 py-1 text-xs font-bold text-[rgb(24_22_46)] shadow-[2px_2px_0_0_rgb(var(--ink))]"><Sparkles size={13} />Pour les étudiants, par des étudiants</span>
            <h1 className="mt-5 hero-h font-display font-extrabold">Tes études.<br />Ton organisation.<br /><span className="marker">Un seul espace.<svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden><path d="M2 12 C 40 6, 80 16, 120 9 S 180 6, 198 11" /></svg></span></h1>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-muted">Planifie tes cours, organise tes révisions, lance des sessions de focus, maîtrise ton budget et tes courses, partage le ménage avec ta coloc et prends soin de ton sommeil. Tout au même endroit, sur tous tes appareils.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ShimmerButton onClick={start} background="rgb(var(--accent))" shimmerColor="#ffffff" borderRadius="12px" shimmerDuration="3.5s" className="press btn-ink h-12 !border-2 !border-fg px-5 text-[15px] font-semibold text-onaccent">{signedIn ? "Ouvrir mon espace" : (__WHOP__ ? "Essayer 5 jours gratuitement" : "Commencer gratuitement")}</ShimmerButton>
              <a href="#fonctionnalites" className="press inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border-2 border-fg/80 bg-panel px-5 text-[15px] font-semibold hover:bg-hi/40">Découvrir les fonctionnalités</a>
            </div>
            <p className="mt-4 text-[13px] text-muted">{__WHOP__ ? "5 jours d'essai gratuit sans carte · 39,99 € une seule fois, accès à vie" : "Gratuit"} · Sans installation · Fonctionne sur ordinateur, tablette et téléphone</p>
          </div>
          <div className="stage3d relative mx-auto w-full max-w-[640px] pb-10 lg:pb-0" aria-label="Aperçu de l'application">
            <Cube3D size={60} className="absolute -top-6 right-2 z-10 hidden sm:block" /><Star3D size={44} className="absolute -left-4 -top-4 z-10 hidden sm:block" />
            <figure className="inked tilt3d overflow-hidden rounded-[22px] bg-panel">
              <div className="flex items-center gap-1.5 border-b-2 border-fg/80 bg-sunken px-3 py-2" aria-hidden><span className="h-2.5 w-2.5 rounded-full bg-bad" /><span className="h-2.5 w-2.5 rounded-full bg-warn" /><span className="h-2.5 w-2.5 rounded-full bg-ok" /><span className="ml-3 truncate font-mono text-[11px] text-muted">kardo / tableau de bord</span></div>
              <Shot src="dashboard-desktop.jpg" alt="Capture du tableau de bord de Kardo avec des données d'exemple" w={1280} h={800} eager />
            </figure>
            <figure className="inked absolute -bottom-2 -right-2 w-[34%] max-w-[190px] rotate-[3deg] overflow-hidden rounded-[22px] bg-panel sm:-right-6">
              <Shot src="focus-mobile.jpg" alt="Capture du minuteur de focus sur téléphone" w={390} h={844} eager />
            </figure>
            <Mascot className="fl3d pointer-events-none absolute -bottom-10 -left-4 z-20 w-[36%] max-w-[250px] drop-shadow-[0_10px_14px_rgba(24,22,46,.25)] sm:-left-12" />
            <span className="sticker absolute -left-6 bottom-[52%] z-30 hidden max-w-[150px] -rotate-6 rounded-2xl border-2 border-fg bg-hi px-3 py-1.5 text-[12px] font-bold leading-tight text-[rgb(24_22_46)] shadow-[3px_3px_0_0_rgb(var(--ink))] sm:block" aria-hidden>Salut, moi c'est Kardo !</span>
            <span className="sticker absolute -right-3 top-8 hidden rounded-xl border-2 border-fg bg-pink px-3 py-1.5 text-xs font-bold text-white shadow-[3px_3px_0_0_rgb(var(--ink))] sm:block" aria-hidden>Synchronisé ✓</span>
            <span className="burst burst-wobble absolute -bottom-8 -right-6 z-30 hidden lg:inline-grid" aria-hidden>
              <svg viewBox="0 0 100 100"><polygon points="50,2 60,18 78,8 80,28 98,30 88,46 100,60 82,66 86,86 66,82 58,98 46,84 30,96 28,76 8,74 18,56 2,44 20,36 14,16 34,20" fill="rgb(var(--hi))" stroke="rgb(var(--fg))" strokeWidth="3" strokeLinejoin="round" /></svg>
              <span className="text-[13px] leading-tight">{__WHOP__ ? <>5 jours<br />gratuits</> : <>100 %<br />gratuit</>}</span>
            </span>
            <figcaption className="mt-3 max-w-[62%] pl-[34%] text-left text-[12px] text-muted">Vraies captures de l'application, avec des données d'exemple.</figcaption>
          </div>
        </section>

        <div className="marquee my-2" aria-hidden><div>{[0, 1].map((k) => <React.Fragment key={k}>{["Planning", "Focus", "Budget", "Courses", "Ménage", "Sommeil", "Tâches", "Examens", "Colocation", "Assistant IA"].map((w) => <span key={w + k}>{w}</span>)}</React.Fragment>)}</div></div>

        {/* ---------------------------------------------------------------- Aperçu */}
        <section id="apercu" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6" aria-labelledby="p-title">
          <Kicker n="01">En action</Kicker>
          <h2 id="p-title" className="sec-h font-display font-extrabold">Un aperçu du <span className="marker">vrai produit<svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden><path d="M2 12 C 40 6, 80 16, 120 9 S 180 6, 198 11" /></svg></span></h2>
          <figure className="inked tilt-l mt-6 overflow-hidden rounded-[22px] bg-panel">
            <AutoVideo poster={img(vid("promo-poster.jpg"))} src={img(vid("promo.mp4"))} label="Vidéo de présentation de Kardo : planning, focus, budget, ménage et sommeil" />
            <figcaption className="border-t-2 border-fg/80 bg-sunken px-4 py-2 font-mono text-[12px] text-muted">Kardo en 24 secondes</figcaption>
          </figure>
          <div role="tablist" aria-label="Choisir un module" className="mt-10 flex flex-wrap gap-2">
            {tabs.map(([l], i) => <button key={l} role="tab" id={`tab-${i}`} aria-selected={tab === i} aria-controls="tab-panel" onClick={() => setTab(i)} className={cx("rounded-full border-2 px-4 py-1.5 text-[14px] font-semibold transition", tab === i ? "border-fg bg-hi text-[rgb(24_22_46)] shadow-[2px_2px_0_0_rgb(var(--ink))]" : "border-line text-muted hover:border-fg/60")}>{l}</button>)}
          </div>
          <figure id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="inked mt-6 overflow-hidden rounded-[22px] bg-panel">
            <Shot key={tabs[tab][1]} src={tabs[tab][1]} alt={tabs[tab][2]} w={1280} h={800} className="animate-fade" />
          </figure>
          <p className="mt-3 text-[12px] text-muted">Captures réelles avec des données d'exemple. Ton espace démarre vide et se remplit avec tes propres informations.</p>
        </section>


        {/* ---------------------------------------------------------------- Assistant IA */}
        {__WHOP__ && (
        <section id="assistant" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-16 sm:px-6" aria-labelledby="ai-title">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <span className="inline-block rotate-[-2deg] rounded-xl border-[3px] border-fg bg-pink px-3 py-1 font-mono text-[12px] font-bold uppercase tracking-wide text-white shadow-[3px_3px_0_0_rgb(var(--ink))]">Bientôt disponible</span>
              <h2 id="ai-title" className="sec-h mt-4 font-display font-extrabold">Parle à Kardo. <span className="marker">Il s'occupe du reste.<svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden><path d="M2 12 C 40 6, 80 16, 120 9 S 180 6, 198 11" /></svg></span></h2>
              <p className="mt-4 max-w-xl text-[17px] text-muted">Écris ou dicte un message : l'assistant IA ajoute tes tâches, corvées, événements, routines, dépenses et courses, coche ce qui est fait ou reporte une échéance. Plus besoin de remplir des formulaires.</p>
              <ul className="mt-5 flex flex-col gap-2 text-[15px]">
                {["Messages écrits ou vocaux, en français, anglais, espagnol ou arabe", "Tu verras ce qui a été fait et tu pourras tout annuler d'un toucher", "Il ne supprime jamais rien sans que tu le demandes", "30 messages par jour inclus dans ton accès"].map((t) => <li key={t} className="flex items-center gap-2"><Check size={15} strokeWidth={3} className="text-ok" />{t}</li>)}
              </ul>
            </div>
            <div className="inked tint-2 relative mx-auto w-full max-w-md rotate-[1.5deg] rounded-[28px] p-5" aria-hidden>
              <div className="flex flex-col gap-3 text-[14px]">
                <div className="ml-auto max-w-[85%] rounded-2xl border-2 border-fg bg-accent px-3 py-2 text-onaccent">Ajoute : appeler la banque demain à 14h, et le ménage de la salle de bain tous les samedis</div>
                <div className="max-w-[92%] rounded-2xl border-2 border-line bg-panel px-3 py-2">
                  <p>C'est noté !</p>
                  <p className="mt-1 font-semibold">✓ Tâche ajoutée « Appeler la banque » · demain 14:00</p>
                  <p className="font-semibold">✓ Corvée ajoutée « Salle de bain » · chaque samedi</p>
                  <p className="mt-1 text-[12px] underline">Annuler</p>
                </div>
                <div className="ml-auto max-w-[85%] rounded-2xl border-2 border-fg bg-accent px-3 py-2 text-onaccent">🎙️ « J'ai dépensé 12 € au resto hier »</div>
                <div className="max-w-[92%] rounded-2xl border-2 border-line bg-panel px-3 py-2"><p className="font-semibold">✓ Dépense ajoutée « Resto » · 12 €</p></div>
              </div>
              <span className="pulse3d absolute -right-3 -top-5 grid h-14 w-14 place-items-center rounded-2xl border-[3px] border-fg bg-pink text-[24px] text-white shadow-[3px_3px_0_0_rgb(var(--ink))]">✨</span>
            </div>
          </div>
        </section>)}

        {/* ---------------------------------------------------------------- Démo interactive */}
        <section id="essai" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6" aria-labelledby="d-title">
          <h2 id="d-title" className="sec-h font-display font-extrabold">Essaie le planning, <span className="marker">sans compte.<svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden><path d="M2 12 C 40 6, 80 16, 120 9 S 180 6, 198 11" /></svg></span></h2>
          <p className="mt-3 max-w-2xl text-[17px] text-muted">Coche des tâches, change ton temps libre : Kardo répartit le travail avant chaque échéance, comme dans l'appli.</p>
          <div className="mt-8"><PlannerDemo /></div>
        </section>

        {/* ---------------------------------------------------------------- Fonctionnalités */}
        <section id="fonctionnalites" className="scroll-mt-20 border-y-2 border-dashed border-line bg-sunken/40 py-20" aria-labelledby="f-title">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Kicker n="02">Fonctionnalités</Kicker>
            <h2 id="f-title" className="sec-h font-display font-extrabold">Tout ce qu'il faut, <span className="marker">rien de plus<svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden><path d="M2 12 C 40 6, 80 16, 120 9 S 180 6, 198 11" /></svg></span></h2>
            <p className="mt-3 max-w-2xl text-muted">Neuf modules qui partagent les mêmes données : une tâche planifiée apparaît dans ton planning, ton focus et ton tableau de bord.</p>
            <div data-stagger className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f, i) => (
                <article key={f.title} className={cx("inked lift relative flex flex-col rounded-[22px] p-6", `tint-${(i % 6) + 1}`, i % 2 ? "tilt-r" : "tilt-l")}>
                  {FEATURE_ART[f.title] && <Illus name={FEATURE_ART[f.title]} className="pointer-events-none absolute -right-3 -top-8 w-[92px] rotate-6 drop-shadow-[3px_3px_0_rgb(var(--ink))]" />}
                  <div className="flex items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-fg text-white shadow-[3px_3px_0_0_rgb(var(--ink))]" style={{ background: f.color }}><f.icon size={22} /></span><h3 className="font-display text-xl font-extrabold leading-tight">{f.title}</h3></div>
                  <ul className="mt-4 flex flex-col gap-2 text-[14px]">{f.points.slice(0, 3).map((p) => <li key={p} className="flex gap-2"><Check size={15} strokeWidth={3} className="mt-0.5 shrink-0 text-ok" />{p}</li>)}</ul>
                  {f.points.length > 3 && (
                    <details className="group mt-3 [&_summary::-webkit-details-marker]:hidden">
                      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full border-2 border-fg bg-panel px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wide shadow-[2px_2px_0_0_rgb(var(--ink))] transition hover:bg-hi/60"><span className="group-open:hidden">{`+ ${f.points.length - 3} de plus`}</span><span className="hidden group-open:inline">Réduire</span></summary>
                      <ul className="mt-3 flex flex-col gap-2 text-[14px]">{f.points.slice(3).map((p) => <li key={p} className="flex gap-2"><Check size={15} strokeWidth={3} className="mt-0.5 shrink-0 text-ok" />{p}</li>)}</ul>
                    </details>)}
                </article>))}
              <article className="inked rounded-[22px] bg-hi p-6 text-[rgb(24_22_46)] sm:col-span-2 lg:col-span-3">
                <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-xl border-2 border-[rgb(24_22_46)] bg-panel text-fg"><Zap size={22} /></span><h3 className="font-display text-xl font-extrabold">Et aussi</h3></div>
                <ul className="mt-4 flex flex-wrap gap-2 text-[14px] font-semibold">{["Recherche rapide (Ctrl K) et raccourcis clavier", "Thèmes clair et sombre", "Installable sur l'écran d'accueil", "Export de toutes tes données", "En français, anglais, espagnol et arabe", "Centre d'aide et signalement de bug intégrés", "Tutoriel guidé au premier lancement", "Compagnon de série qui grandit chaque jour actif"].map((p) => <li key={p} className="flex items-center gap-1.5 rounded-full border-2 border-[rgb(24_22_46)] bg-white/70 px-3 py-1"><Check size={13} strokeWidth={3} />{p}</li>)}</ul>
              </article>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- Comment ça marche */}
        <section id="comment" className="dark-dots scallop-top scallop-bottom scroll-mt-20 px-4 py-20 sm:px-6" aria-labelledby="c-title" style={{ colorScheme: "dark" }}>
          <div className="mx-auto max-w-6xl">
          <Kicker n="03">Démarrer</Kicker>
          <h2 id="c-title" className="sec-h font-display font-extrabold text-white">Comment ça marche ?</h2>
          <ol data-stagger className="mt-12 grid gap-6 md:grid-cols-3">
            {[[__WHOP__ ? "Crée ton compte avec Google" : "Crée ton compte gratuitement", __WHOP__ ? "Un clic avec ton compte Google, aucun mot de passe à retenir. Si tu utilisais déjà l'application sans compte, tu peux importer tes données." : "Un e-mail, un mot de passe, une confirmation. Si tu utilisais déjà l'application sans compte, tu peux importer tes données.", Users],
              ["Configure ton espace", "Tes horaires de sommeil, ton budget, tes colocataires, puis tes modules et ton emploi du temps (à la main ou depuis le PDF de ton école).", FileText],
              ["Organise tout depuis un seul tableau de bord", "Ajoute tes devoirs : ils sont répartis dans tes créneaux libres. Le reste suit : focus, budget, ménage, sommeil.", LayoutDashboard]].map(([t, d, I], i) => {
              const Icon = I as React.FC<{ size?: number }>; return (
              <li key={t as string} className="inked relative rounded-[22px] bg-panel p-6 pt-8 text-fg" style={{ transform: `rotate(${[-1, .8, -.6][i]}deg)` }}>
                <span className="sticker absolute -top-4 left-5 grid h-9 w-9 place-items-center rounded-full border-2 border-fg bg-hi font-display text-lg font-extrabold text-[rgb(24_22_46)] shadow-[2px_2px_0_0_rgb(var(--ink))]" aria-hidden>{i + 1}</span>
                <Icon size={22} />
                <h3 className="mt-3 font-display text-lg font-bold">{t as string}</h3>
                <p className="mt-2 text-[14px] text-muted">{d as string}</p>
              </li>); })}
          </ol>
          </div>
        </section>

        {/* ---------------------------------------------------------------- Nouveautés */}
        <section id="nouveautes" className="scroll-mt-20 py-20" aria-labelledby="n-title">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <Kicker n="04">Nouveautés</Kicker>
            <h2 id="n-title" className="sec-h font-display font-extrabold">Quoi de <span className="marker">neuf<svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden><path d="M2 12 C 40 6, 80 16, 120 9 S 180 6, 198 11" /></svg></span> ?</h2>
            <p className="mt-3 max-w-2xl text-muted">Les dernières fonctionnalités, ajoutées à partir de vos retours.</p>
            <div data-stagger className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {NEWS.map((f) => (
                <article key={f.title} className={cx("inked lift flex flex-col rounded-[22px] bg-panel p-6")}>
                  <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl border-2 border-fg text-white shadow-[2px_2px_0_0_rgb(var(--ink))]" style={{ background: f.color }}><f.icon size={20} /></span><h3 className="font-display text-xl font-bold">{f.title}</h3><span className="ml-auto rounded-full border-2 border-fg bg-hi px-2 py-0.5 text-[11px] font-bold text-[rgb(24_22_46)]">Nouveau</span></div>
                  <p className="mt-4 text-[14px] text-muted">{f.text}</p>
                </article>))}
            </div>
          </div>
        </section>

        {allReviews.length > 0 && (
          <section id="avis" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6" aria-labelledby="av-title">
            <h2 id="av-title" className="sec-h font-display font-extrabold">Ce qu'en disent les étudiants</h2>
            <ul className="mt-8 grid gap-6 md:grid-cols-3">{allReviews.map((r, i) => (<li key={r.name + i} className="inked rounded-[22px] bg-panel p-6" style={{ transform: `rotate(${[-1, .8, -.6][i % 3]}deg)` }}>
              <p className="text-[15px] leading-relaxed">« {r.text} »</p><p className="mt-4 font-display text-[15px] font-bold">{r.name}</p><p className="text-[12px] text-muted">{r.school}</p></li>))}</ul>
          </section>)}

        {/* ---------------------------------------------------------------- Avantages */}
        <section id="avantages" className="scroll-mt-20 border-y-2 border-dashed border-line bg-sunken/40 py-20" aria-labelledby="a-title">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2">
            <div>
              <Kicker n="05">Avantages</Kicker>
              <h2 id="a-title" className="sec-h font-display font-extrabold">Moins d'outils, <span className="marker">plus de clarté<svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden><path d="M2 12 C 40 6, 80 16, 120 9 S 180 6, 198 11" /></svg></span></h2>
              <ul className="mt-8 flex flex-col gap-4">
                {[["Moins de dispersion", "Agenda, to-do, minuteur, tableur de budget et groupe de coloc : un seul outil."],
                  ["Tes priorités visibles", "Ce qui est prévu aujourd'hui, ce qui est en retard, ce qui arrive cette semaine."],
                  ["Un suivi clair de ton travail", "Temps de focus par matière, progression de chaque devoir et projet."],
                  ["Un quotidien plus simple", "Courses, budget, ménage et sommeil suivis au même endroit."],
                  ["Sur tous tes appareils", "Connecte-toi partout : tes données te suivent et restent synchronisées."],
                  ["Tes données isolées et protégées", "Chaque compte ne voit que ses propres données, vérifié par des tests automatisés."]].map(([t, d]) => (
                  <li key={t} className="flex gap-3"><span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-fg bg-hi text-[rgb(24_22_46)]"><Check size={12} strokeWidth={3} /></span><div><p className="font-semibold">{t}</p><p className="text-[14px] text-muted">{d}</p></div></li>))}
              </ul>
            </div>
            <figure className="inked mx-auto w-full max-w-[300px] rotate-[-2deg] overflow-hidden rounded-[26px] bg-panel">
              <Shot src="dashboard-mobile.jpg" alt="Capture du tableau de bord sur téléphone" w={390} h={844} />
            </figure>
          </div>
        </section>

        {__WHOP__ && (
        <section id="tarifs" className="scroll-mt-20 px-4 py-16 sm:px-6" aria-labelledby="t-title">
          <div className="mx-auto max-w-4xl text-center">
            <Kicker n="06">Tarifs</Kicker>
            <h2 id="t-title" className="sec-h mt-2 font-display font-extrabold">Un seul prix, <span className="marker">pour la vie.<svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden><path d="M2 12 C 40 6, 80 16, 120 9 S 180 6, 198 11" /></svg></span></h2>
            <p className="mt-4 text-[17px] text-muted">{`${TRIAL_DAYS} jours d'essai gratuit, sans carte bancaire. Ensuite, un seul paiement : pas d'abonnement.`}</p>
            <div className="mx-auto mt-12 grid max-w-md gap-8 text-left">
              {PLANS.map((p) => (
                <div key={p.key} className={cx("relative flex flex-col rounded-[28px] border-[3px] border-fg bg-panel p-8", p.best ? "-rotate-[.8deg] shadow-[10px_10px_0_0_rgb(var(--accent))]" : "rotate-[.8deg] shadow-[10px_10px_0_0_rgb(var(--ink))]")}>
                  {p.best && <BorderBeam size={180} duration={8} borderWidth={3} colorFrom="#ff4f9a" colorTo="#ffd25a" />}
                  {p.best && <span className="pulse3d absolute -right-3 -top-5 rounded-2xl border-[3px] border-fg bg-pink px-3 py-1.5 font-mono text-sm font-bold text-white shadow-[3px_3px_0_0_rgb(var(--ink))]">À vie</span>}
                  <h3 className="font-display text-2xl font-extrabold">{p.title}</h3>
                  <p className="mt-5 font-display text-[56px] font-extrabold leading-none tracking-tight">{p.price}<span className="ml-2 text-base font-semibold text-muted">{p.per}</span></p>
                  <p className={cx("mt-3 font-mono text-[12px] font-bold uppercase tracking-wide", p.best ? "text-accent" : "text-muted")}>{p.note}</p>
                  <ul className="mt-5 flex flex-col gap-2 text-[15px]">{["5 jours d'essai gratuit, sans carte", "Réduction si tu paies pendant l'essai : 29,99 €", "Toutes les fonctionnalités", "Synchronisé sur tous tes appareils", "Mises à jour incluses"].map((t) => <li key={t} className="flex items-center gap-2"><Check size={15} strokeWidth={3} className="text-ok" />{t}</li>)}</ul>
                  <Btn variant="primary" className={cx("mt-6 h-12 w-full text-[15px]", !p.best && "!bg-hi !text-[rgb(24_22_46)]")} onClick={start}>Commencer l'essai gratuit</Btn>
                </div>))}
            </div>
            <p className="mt-10 font-mono text-[12px] uppercase tracking-wide text-muted">TVA éventuelle en plus · Paiement sécurisé par Whop</p>
          </div>
        </section>)}

        {/* ---------------------------------------------------------------- FAQ */}
        <section id="faq" className="scroll-mt-20 border-t-2 border-dashed border-line bg-sunken/40 py-20" aria-labelledby="q-title">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <Kicker n="07">FAQ</Kicker>
            <h2 id="q-title" className="sec-h font-display font-extrabold">Questions fréquentes</h2>
            <div className="mt-8 flex flex-col gap-3">
              {FAQ.map(([q, a]) => (
                <details key={q} className="inked group rounded-[18px] bg-panel px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">{q}<span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-fg text-lg leading-none transition group-open:rotate-45" aria-hidden>+</span></summary>
                  <p className="mt-3 text-[14px] leading-relaxed text-muted">{a}</p>
                </details>))}
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------------- Appel final */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="inked relative flex flex-col items-start gap-5 rounded-[26px] bg-accent p-8 text-onaccent sm:flex-row sm:items-center sm:justify-between sm:p-10">
            <BorderBeam size={200} duration={9} borderWidth={3} colorFrom="#ffd25a" colorTo="#ffffff" />
            <Mascot className="pointer-events-none absolute -top-24 right-6 hidden w-36 drop-shadow-[0_8px_10px_rgba(24,22,46,.3)] sm:block lg:right-[26%]" />
            <div><h2 className="font-display text-[28px] font-extrabold tracking-tight sm:text-[34px]">Prêt à mettre de l'ordre dans ton semestre ?</h2><p className="mt-2 opacity-90">{__WHOP__ ? "Crée ton compte en une minute et profite de 5 jours d'essai gratuit, sans carte." : "Crée ton compte en une minute. C'est gratuit."}</p></div>
            <button onClick={start} className="press shrink-0 rounded-xl border-2 border-fg bg-hi px-6 py-3 text-[15px] font-bold text-[rgb(24_22_46)] shadow-[3px_3px_0_0_rgb(var(--ink))]">{signedIn ? "Ouvrir mon espace" : (__WHOP__ ? "Essayer 5 jours gratuitement" : "Commencer gratuitement")}</button>
          </div>
        </section>
      </main>
      <Footer go={go} />
    </div>
  );
}

export function Footer({ go }: { go: Go }) {
  const link = (r: Route, l: string, href: string) => <a href={href} onClick={(e) => { e.preventDefault(); go(r); }} className="hover:text-fg hover:underline">{l}</a>;
  return (
    <footer className="border-t-2 border-fg/80 bg-panel">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div><Logo onClick={() => go({ name: "landing" })} /><p className="mt-3 max-w-xs text-[13px] text-muted">L'espace d'organisation des étudiants : planning, focus, budget, courses, ménage et sommeil.</p></div>
        <nav aria-label="Produit" className="flex flex-col gap-2 text-[14px] text-muted"><p className="font-semibold text-fg">Produit</p><a href={`${BASE}#fonctionnalites`} className="hover:text-fg hover:underline">Fonctionnalités</a><a href={`${BASE}#comment`} className="hover:text-fg hover:underline">Comment ça marche</a><a href={`${BASE}#faq`} className="hover:text-fg hover:underline">FAQ</a></nav>
        <nav aria-label="Compte" className="flex flex-col gap-2 text-[14px] text-muted"><p className="font-semibold text-fg">Compte</p>{link({ name: "signup" }, "Créer un compte", "signup")}{link({ name: "login" }, "Se connecter", "login")}{link({ name: "forgot" }, "Mot de passe oublié", "forgot-password")}</nav>
        <nav aria-label="Informations" className="flex flex-col gap-2 text-[14px] text-muted"><p className="font-semibold text-fg">Informations</p>{link({ name: "privacy" }, "Confidentialité et cookies", "confidentialite")}{link({ name: "terms" }, "Conditions d'utilisation", "conditions")}<a href={`${REPO}/issues/new`} target="_blank" rel="noopener" className="hover:text-fg hover:underline">Signaler un problème</a></nav>
      </div>
      <p className="border-t-2 border-dashed border-line px-4 py-4 text-center text-[12px] text-muted">© {new Date().getFullYear()} Kardo</p>
    </footer>
  );
}

// ------------------------------------------------------------- Pages légales (modèles à faire valider)
function LegalPage({ title, go, children }: { title: string; go: Go; children: React.ReactNode }) {
  useEffect(() => { document.title = `${title} · Kardo`; window.scrollTo(0, 0); }, [title]);
  return (
    <div className="min-h-full bg-bg text-fg">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6"><Logo onClick={() => go({ name: "landing" })} /><Btn variant="ghost" onClick={() => go({ name: "landing" })}>Accueil</Btn></header>
      <main className="mx-auto max-w-3xl px-4 pb-16 sm:px-6">
        <article className="inked rounded-[22px] bg-panel p-6 sm:p-10 [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_p]:mt-3 [&_p]:leading-relaxed [&_ul]:mt-3 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5 text-[15px]">
          <h1 className="font-display text-[32px] font-extrabold tracking-tight">{title}</h1>
          <p className="!mt-2 text-[13px] text-muted">Dernière mise à jour : 16 octobre 2026</p>
          <p className="rounded-xl border-2 border-warn/50 bg-warn/10 p-3 text-[13px]">Document de base décrivant le fonctionnement réel du service. Les mentions entre crochets doivent être complétées par l'éditeur, et l'ensemble relu avant une ouverture au public : il ne constitue pas un avis juridique.</p>
          {children}
        </article>
      </main>
      <Footer go={go} />
    </div>
  );
}
export function PrivacyPage({ go }: { go: Go }) {
  return (
    <LegalPage title="Politique de confidentialité" go={go}>
      <h2>Responsable du traitement</h2><p>[Nom ou raison sociale de l'éditeur, adresse, e-mail de contact]. Pour toute question : <a className="text-accent underline" href={`${REPO}/issues`}>suivi des demandes</a> ou l'adresse ci-dessus.</p>
      <h2>Données collectées</h2>
      <ul><li><b>Compte</b> : adresse e-mail, mot de passe (stocké chiffré par Supabase Auth, jamais lisible), nom d'affichage, dates de création et de connexion.</li>
        <li><b>Contenu que tu saisis</b> : tâches, modules, emploi du temps, sessions de focus, dépenses, listes de courses, corvées et noms de colocataires que tu indiques, nuits de sommeil, réglages.</li>
        <li><b>Fichiers</b> : le PDF d'emploi du temps si tu l'importes.</li>
        <li><b>Demandes de support</b> : les signalements et demandes d'aide que tu envoies, les messages échangés, les captures d'écran que tu joins, et, si tu laisses la case cochée, des informations techniques limitées (navigateur, système, version de l'application, page concernée, date).</li>
        <li><b>Données techniques</b> : journaux de connexion conservés par l'hébergeur pour la sécurité.</li></ul>
      <p>Les administrateurs du service voient les informations de compte nécessaires au support (e-mail, dates, statut) et des totaux sur tes données, pas leur contenu. Un accès exceptionnel à une donnée précise n'est possible que pour résoudre un problème, avec une justification ; il est enregistré dans un journal non modifiable.</p>
      <p>Les photos de tickets de caisse sont lues dans ton navigateur et ne sont pas envoyées à nos serveurs ; seul le montant que tu valides est enregistré.</p>
      <h2>Finalités et base légale</h2><p>Fournir le service que tu demandes (exécution du contrat) : authentification, sauvegarde et synchronisation de tes données entre tes appareils. Aucune publicité, aucune revente, aucun profilage.</p>
      <h2>Hébergement et sous-traitants</h2><p>Base de données, authentification et fichiers : Supabase (région [à préciser lors de la création du projet, par exemple Union européenne]). Site : [GitHub Pages / autre hébergeur]. Polices : Google Fonts (chargées depuis les serveurs de Google, qui reçoivent ton adresse IP).{__WHOP__ ? " Paiement et facturation : Whop, qui reçoit ton adresse e-mail et tes informations de paiement pour gérer ton abonnement (nous ne voyons pas ton numéro de carte). Connexion : Google, qui nous transmet ton adresse e-mail et ton nom pour t'identifier. Site : hébergé par Whop." : ""}</p>
      <h2>Durée de conservation</h2><p>Tant que ton compte existe. À la suppression du compte, ton profil, tes données, tes fichiers et tes demandes de support sont supprimés immédiatement de la base (le journal d'administration conserve la trace de l'opération) ; les sauvegardes techniques de l'hébergeur expirent selon sa politique [durée à préciser].</p>
      <h2>Sécurité</h2><p>Connexion chiffrée (HTTPS), mots de passe gérés par Supabase Auth, isolation des données de chaque compte par des règles d'accès au niveau de la base (Row Level Security), vérifiées par des tests automatisés.</p>
      <h2>Assistant IA</h2><p>Si tu utilises l'assistant, ton message (écrit, ou transcrit par le navigateur si tu dictes) et un résumé de tes tâches en cours sont envoyés à notre prestataire d'IA, Anthropic, uniquement pour répondre à cette demande. Ils ne servent pas à entraîner de modèle et ne sont pas conservés par Kardo au-delà de la conversation affichée. Tu peux ne pas l'utiliser : le reste de l'application fonctionne sans.</p>
      <h2>Tes droits</h2><p>Accès et portabilité (Réglages → Mon compte → Exporter mes données), rectification (modifie directement tes données), effacement (Réglages → Mon compte → Supprimer mon compte), opposition et limitation via le contact ci-dessus. Tu peux saisir la CNIL (cnil.fr).</p>
      <h2>Cookies et stockage local</h2><p>Aucun cookie publicitaire ou de mesure d'audience. Le site utilise uniquement le stockage local du navigateur, strictement nécessaire au fonctionnement : session de connexion, copie de tes données pour l'usage hors ligne, préférences (thème). Ces éléments sont effacés à la déconnexion, sauf les préférences d'affichage.</p>
    </LegalPage>
  );
}
export function TermsPage({ go }: { go: Go }) {
  return (
    <LegalPage title="Conditions d'utilisation" go={go}>
      <h2>Objet</h2><p>Kardo est un outil d'organisation personnelle. Ces conditions encadrent son utilisation. Éditeur : [nom, contact].</p>
      <h2>Compte</h2><p>Tu dois fournir une adresse e-mail valide et la confirmer. Tu es responsable de la confidentialité de ton mot de passe. Un compte est personnel.</p>
      {__WHOP__ ? <><h2>Prix et paiement</h2><p>Le service est utilisable gratuitement pendant 5 jours après la création du compte (sans carte bancaire), puis donne lieu à un paiement unique de 39,99 € (TVA éventuelle en plus) qui ouvre l'accès à vie : il n'y a ni abonnement ni renouvellement. Le paiement et la facturation sont assurés par Whop. Les comptes créés avant le lancement de l'offre conservent un accès gratuit.</p><h2>Rétractation et remboursement</h2><p>L'essai gratuit de 5 jours te permet de tester le service avant de payer ; rien n'est débité pendant l'essai. Après le paiement, tu peux demander un remboursement en nous contactant (page Support) : nous l'examinons au cas par cas, et la loi de ton pays peut t'accorder des droits supplémentaires (par exemple un droit de rétractation de 14 jours pour les consommateurs de l'Union européenne).</p></> : <><h2>Gratuité</h2><p>Le service est actuellement gratuit. Toute évolution de ce modèle serait annoncée à l'avance aux utilisateurs inscrits.</p></>}
      <h2>Tes contenus</h2><p>Tu restes propriétaire des données que tu saisis. Tu peux les exporter et supprimer ton compte à tout moment.</p>
      <h2>Disponibilité</h2><p>Le service est fourni tel quel, sans garantie de disponibilité permanente. Exporte régulièrement tes données importantes. Les calculs (planning, budget, sommeil) sont des aides à l'organisation ; les indications sur le sommeil ne sont pas des avis médicaux.</p>
      <h2>Usage acceptable</h2><p>Pas de tentative d'accès aux données d'autrui, de contournement des protections ou de surcharge volontaire du service.</p>
      <h2>Résiliation</h2><p>Tu peux supprimer ton compte depuis les réglages. L'éditeur peut suspendre un compte en cas de violation manifeste de ces conditions.</p>
      <h2>Droit applicable</h2><p>[Droit applicable et juridiction compétente à préciser par l'éditeur.]</p>
    </LegalPage>
  );
}
export function NotFound({ go }: { go: Go }) {
  useEffect(() => { document.title = "Page introuvable · Kardo"; }, []);
  return (
    <div className="grid min-h-full place-items-center bg-bg px-4 py-16 text-center text-fg">
      <div className="inked max-w-md rounded-[24px] bg-panel p-8">
        <p className="sticker mx-auto inline-block rounded-xl border-2 border-fg bg-hi px-3 py-1 font-display text-3xl font-extrabold text-[rgb(24_22_46)]">404</p>
        <h1 className="mt-4 font-display text-2xl font-extrabold">Cette page n'existe pas</h1>
        <p className="mt-2 text-[14px] text-muted">Le lien est peut-être incomplet ou la page a été déplacée.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2"><Btn variant="primary" onClick={() => go({ name: "landing" })}>Accueil</Btn><Btn onClick={() => go({ name: "app", view: "dashboard" })}>Mon espace</Btn></div>
      </div>
    </div>
  );
}
