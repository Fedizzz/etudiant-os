/* Rayon des coins de l'écran du téléphone, pour que le cadre de progression épouse exactement l'écran.
 * Le web ne donne pas cette valeur : on la déduit du modèle (taille d'écran + densité) pour les iPhone, avec
 * une valeur courante pour les Android, et l'utilisateur peut l'ajuster dans Réglages (mémorisé sur l'appareil). */
const KEY = "kardo/ring-radius";

/** iPhone : [largeur, hauteur, densité | 0 = toutes] → rayon en points (valeurs d'Apple / mesures publiées). */
const IPHONES: [number, number, number, number][] = [
  [375, 812, 3, 41],    // X, XS, 11 Pro (≈39) · 12/13 mini (≈44)
  [414, 896, 2, 41.5],  // XR, 11
  [414, 896, 3, 39],    // XS Max, 11 Pro Max
  [390, 844, 3, 47],    // 12, 12 Pro, 13, 13 Pro, 14, 16e
  [428, 926, 3, 53],    // 12/13 Pro Max, 14 Plus
  [393, 852, 3, 55],    // 14 Pro, 15, 15 Pro, 16
  [430, 932, 3, 55],    // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  [402, 874, 3, 62],    // 16 Pro, 17, 17 Pro
  [440, 956, 3, 62],    // 16 Pro Max, 17 Pro Max
  [420, 912, 3, 62],    // iPhone Air
];

const insetTop = (): number => {
  try { const d = document.createElement("div"); d.style.cssText = "position:fixed;top:0;visibility:hidden;padding-top:env(safe-area-inset-top,0px)"; document.body.appendChild(d); const v = parseFloat(getComputedStyle(d).paddingTop) || 0; d.remove(); return v; } catch { return 0; }
};
const standalone = (): boolean => { try { return matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true; } catch { return false; } };

export const savedRadius = (): number | null => { try { const v = localStorage.getItem(KEY); return v === null ? null : Math.max(0, Math.min(80, Number(v))); } catch { return null; } };
export function saveRadius(v: number | null) { try { if (v === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, String(v)); } catch { /* stockage indisponible */ } }

/** Rayon automatique (sans réglage manuel). */
export function autoRadius(): number {
  const w = Math.min(screen.width, screen.height), h = Math.max(screen.width, screen.height), dpr = Math.round(window.devicePixelRatio || 1);
  const ua = navigator.userAgent, ios = /iPhone/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1 && w < 500);
  if (!standalone()) return 16;                       // dans un navigateur : les coins de l'écran sont cachés par la barre du navigateur
  if (ios) {
    if (insetTop() < 24) return 0;                    // iPhone à bouton Home (SE, 8…) : écran à angles droits
    const m = IPHONES.find(([iw, ih, id]) => iw === w && ih === h && (id === 0 || id === dpr));
    return m ? m[3] : 44;
  }
  // Android et autres : valeur courante (Pixel ≈ 40–48 dp, Samsung ≈ 36–44 dp) ; angles droits si l'écran est sans encoche ni coins arrondis connus.
  return w >= 600 ? 12 : 38;
}
export const ringRadius = (): number => savedRadius() ?? autoRadius();
