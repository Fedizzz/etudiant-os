// Bannière « Ajouter à l'écran d'accueil » (mobile / tablette) + mention « application en développement ».
// Aucune dépendance : Chrome/Android propose l'installation native ; iOS/Safari reçoit les étapes à suivre.
import React, { useEffect, useState } from "react";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = "kardo/install-dismissed";
const SNOOZE_MS = 7 * 24 * 3600_000;

const standalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isMobile = () => window.matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 900;
function snoozed() { try { const t = Number(localStorage.getItem(KEY)); return !!t && Date.now() - t < SNOOZE_MS; } catch { return false; } }

export function InstallBanner() {
  const [show, setShow] = useState(false);
  const [bip, setBip] = useState<BIP | null>(null);
  const [steps, setSteps] = useState(false);
  useEffect(() => {
    if (standalone() || !isMobile() || snoozed()) return;
    const onBip = (e: Event) => { e.preventDefault(); setBip(e as BIP); };
    window.addEventListener("beforeinstallprompt", onBip);
    const done = () => setShow(false);
    window.addEventListener("appinstalled", done);
    // Le compte à rebours de l'essai passe en premier : on attend qu'il soit fermé (ou absent).
    const t = window.setInterval(() => { if (!document.querySelector("[data-trial-banner]")) { window.clearInterval(t); window.setTimeout(() => setShow(true), 1500); } }, 3000);
    return () => { window.clearInterval(t); window.removeEventListener("beforeinstallprompt", onBip); window.removeEventListener("appinstalled", done); };
  }, []);
  if (!show) return null;
  const close = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* stockage indisponible */ } setShow(false); };
  const install = async () => { if (bip) { await bip.prompt(); await bip.userChoice.catch(() => null); setBip(null); close(); } else setSteps(true); };
  const ios = isIOS();
  return (
    <div role="dialog" aria-label="Ajouter à l'écran d'accueil" className="inked fixed z-[70] max-h-[88dvh] overflow-y-auto rounded-[20px] bg-panel p-4 text-fg animate-pop"
      style={{ left: "max(12px, env(safe-area-inset-left, 0px))", right: "max(12px, env(safe-area-inset-right, 0px))", bottom: "calc(12px + var(--tabbar-h, 0px) + env(safe-area-inset-bottom, 0px))" }}>
      <div className="flex items-start gap-3">
        <img src="icon-192.png" alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-xl border-2 border-fg" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[16px] font-extrabold leading-tight">Ajoute Kardo à ton écran d'accueil</p>
          <p className="mt-1 text-[13px] leading-snug text-muted">Ouvre-la comme une vraie application, en plein écran, en un toucher.</p>
          <p className="mt-2 rounded-lg bg-hi/60 px-2.5 py-1.5 text-[12px] font-semibold leading-snug text-[#18162e]">🚧 L'application est en développement : de nouvelles fonctions arrivent chaque semaine. Dis-nous si tu vois un bug.</p>
          {steps && (ios
            ? <p className="mt-2 text-[13px] leading-snug">Dans Safari : touche « Partager » (le carré avec une flèche), puis « Sur l'écran d'accueil ».</p>
            : <p className="mt-2 text-[13px] leading-snug">Dans le menu ⋮ du navigateur, choisis « Installer l'application » ou « Ajouter à l'écran d'accueil ».</p>)}
        </div>
        <button type="button" onClick={close} aria-label="Fermer" className="-mr-1 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[20px] leading-none text-muted hover:bg-sunken">×</button>
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={install} className="press min-h-[44px] flex-1 rounded-xl border-2 border-fg bg-accent px-4 font-semibold text-onaccent">{bip ? "Installer" : steps ? "Compris" : "Comment faire ?"}</button>
        <button type="button" onClick={close} className="press min-h-[44px] rounded-xl border-2 border-line px-4 font-semibold text-muted">Plus tard</button>
      </div>
    </div>
  );
}
