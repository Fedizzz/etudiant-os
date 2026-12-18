/* Illustrations « cartoon » de Kardo : traits d'encre épais, aplats de la palette, petites étincelles.
 * Couleurs par variables CSS : elles suivent automatiquement le thème clair / sombre. */
import React from "react";

const INK = "rgb(var(--fg))";
const C = { hi: "rgb(var(--hi))", pink: "rgb(var(--pink))", acc: "rgb(var(--accent))", ok: "rgb(var(--ok))", warn: "rgb(var(--warn))", bad: "rgb(var(--bad))", panel: "rgb(var(--panel))", sunken: "rgb(var(--sunken))" };

const Svg: React.FC<{ className?: string; children: React.ReactNode }> = ({ className, children }) => (
  <svg viewBox="0 0 120 100" aria-hidden focusable="false" className={className} fill="none" stroke={INK} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
const Spark: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 6 }) => <path d={`M${x} ${y - s}v${s * 2}M${x - s} ${y}h${s * 2}`} strokeWidth={2.6} />;
const Shadow: React.FC<{ cx?: number; cy?: number; rx?: number }> = ({ cx = 60, cy = 92, rx = 34 }) => <ellipse cx={cx} cy={cy} rx={rx} ry={4.5} fill={INK} fillOpacity={0.14} stroke="none" />;

export type IllusName = "books" | "calendar" | "stopwatch" | "cart" | "wallet" | "broom" | "house" | "moon" | "checklist" | "gear";

const ART: Record<IllusName, React.ReactNode> = {
  books: <>
    <Shadow />
    <rect x="14" y="68" width="76" height="18" rx="5" fill={C.acc} /><path d="M26 68v18M84 74h0" /><path d="M34 77h40" strokeWidth={2.4} />
    <rect x="24" y="50" width="70" height="18" rx="5" fill={C.pink} /><path d="M36 50v18" /><path d="M46 59h38" strokeWidth={2.4} />
    <rect x="16" y="32" width="66" height="18" rx="5" fill={C.hi} transform="rotate(-4 49 41)" /><path d="M28 31v18" transform="rotate(-4 49 41)" />
    <path d="M60 6l34 11-34 11-34-11z" fill={INK} stroke={INK} /><path d="M40 24v10c0 5 40 5 40 0V24" fill={C.acc} /><path d="M94 17v16" /><circle cx="94" cy="36" r="3.5" fill={C.hi} />
    <Spark x={104} y={56} /><Spark x={10} y={22} s={5} />
  </>,
  calendar: <>
    <Shadow />
    <rect x="16" y="20" width="88" height="68" rx="10" fill={C.panel} />
    <path d="M16 38h88V30a10 10 0 00-10-10H26a10 10 0 00-10 10z" fill={C.pink} />
    <path d="M38 12v16M82 12v16" strokeWidth={5} />
    <rect x="28" y="47" width="14" height="12" rx="3" fill={C.hi} /><rect x="53" y="47" width="14" height="12" rx="3" /><rect x="78" y="47" width="14" height="12" rx="3" />
    <rect x="28" y="66" width="14" height="12" rx="3" /><rect x="53" y="66" width="14" height="12" rx="3" fill={C.acc} /><path d="M80 72l4 4 8-9" />
    <Spark x={110} y={24} s={5} /><Spark x={8} y={64} s={4} />
  </>,
  stopwatch: <>
    <Shadow />
    <path d="M50 8h20M60 8v10" strokeWidth={5} /><path d="M92 24l8-8" strokeWidth={5} />
    <circle cx="60" cy="56" r="34" fill={C.hi} /><circle cx="60" cy="56" r="25" fill={C.panel} />
    <path d="M60 56V38" /><path d="M60 56l13 8" /><circle cx="60" cy="56" r="3.5" fill={INK} />
    <path d="M60 33v3M60 79v3M37 56h3M80 56h3" strokeWidth={2.6} />
    <path d="M18 30l-6-6M10 52H4" strokeWidth={2.6} /><Spark x={106} y={50} s={5} />
  </>,
  cart: <>
    <Shadow />
    <path d="M6 14h14l10 46h54l9-34H26" fill="none" /><path d="M26 26h66l-8 34H34z" fill={C.ok} fillOpacity={0.85} />
    <circle cx="38" cy="74" r="8" fill={C.panel} /><circle cx="78" cy="74" r="8" fill={C.panel} />
    <circle cx="44" cy="20" r="11" fill={C.bad} /><path d="M44 9c0-4 3-6 7-6" /><rect x="60" y="6" width="18" height="22" rx="5" fill={C.hi} transform="rotate(8 69 17)" />
    <path d="M64 12l10 2" strokeWidth={2.4} /><Spark x={108} y={40} s={5} />
  </>,
  wallet: <>
    <Shadow />
    <rect x="12" y="30" width="84" height="56" rx="12" fill={C.acc} />
    <path d="M18 30l60-14a8 8 0 0110 6v8" fill={C.pink} />
    <rect x="66" y="48" width="44" height="22" rx="9" fill={C.hi} /><circle cx="80" cy="59" r="4" fill={INK} />
    <circle cx="98" cy="20" r="14" fill={C.hi} /><path d="M104 14a8 8 0 100 12M91 18h10M91 22h10" strokeWidth={2.6} />
    <Spark x={12} y={14} s={5} />
  </>,
  broom: <>
    <Shadow />
    <path d="M16 52h40l-5 33a4 4 0 01-4 4H25a4 4 0 01-4-4z" fill={C.acc} /><ellipse cx="36" cy="52" rx="20" ry="5.5" fill={C.panel} /><path d="M24 68h24" strokeWidth={2.4} />
    <circle cx="26" cy="36" r="7" fill={C.panel} /><circle cx="44" cy="28" r="5" fill={C.panel} /><circle cx="54" cy="42" r="3.5" fill={C.panel} />
    <path d="M82 6l16 54" strokeWidth={5.5} />
    <path d="M88 58l26 7-5 24-26-7z" fill={C.hi} /><path d="M92 74l-2 8M100 76l-2 8M108 78l-2 8" strokeWidth={2.4} />
    <Spark x={70} y={30} s={4} />
  </>,
  house: <>
    <Shadow />
    <path d="M16 50L60 12l44 38v38H16z" fill={C.hi} /><path d="M10 52L60 8l50 44" fill="none" stroke={INK} /><path d="M10 52L60 8l50 44-6 4L60 18 16 56z" fill={C.pink} />
    <rect x="48" y="58" width="24" height="30" rx="5" fill={C.acc} /><circle cx="66" cy="74" r="2" fill={INK} />
    <circle cx="30" cy="66" r="9" fill={C.panel} /><path d="M26 66h.01M34 66h.01" strokeWidth={4.4} /><path d="M26 71c2 2 6 2 8 0" strokeWidth={2.4} />
    <circle cx="92" cy="66" r="9" fill={C.panel} /><path d="M88 66h.01M96 66h.01" strokeWidth={4.4} /><path d="M88 71c2 2 6 2 8 0" strokeWidth={2.4} />
  </>,
  moon: <>
    <Shadow cy={94} />
    <path d="M78 14a38 38 0 1018 52A32 32 0 0178 14z" fill={C.hi} />
    <path d="M62 44h.01M50 54c3 3 8 3 11 0" strokeWidth={4} /><circle cx="58" cy="62" r="0" />
    <path d="M92 18h10l-10 12h10" strokeWidth={3} /><path d="M104 40h7l-7 8h7" strokeWidth={2.6} />
    <Spark x={20} y={20} s={6} /><Spark x={32} y={80} s={4} /><circle cx="100" cy="78" r="3" fill={C.pink} />
  </>,
  checklist: <>
    <Shadow />
    <rect x="22" y="14" width="68" height="76" rx="10" fill={C.panel} /><rect x="42" y="8" width="28" height="14" rx="6" fill={C.pink} />
    <rect x="32" y="34" width="12" height="12" rx="3" fill={C.hi} /><path d="M34 40l3 3 5-7" strokeWidth={2.8} /><path d="M52 40h28" strokeWidth={2.8} />
    <rect x="32" y="54" width="12" height="12" rx="3" fill={C.hi} /><path d="M34 60l3 3 5-7" strokeWidth={2.8} /><path d="M52 60h22" strokeWidth={2.8} />
    <rect x="32" y="74" width="12" height="12" rx="3" /><path d="M52 80h26" strokeWidth={2.8} />
    <path d="M92 66l14-30 8 4-14 30-9 4z" fill={C.warn} /><Spark x={14} y={30} s={5} />
  </>,
  gear: <>
    <Shadow />
    <path d="M87.3 43.9L97.7 44.9L97.7 55.1L87.3 56.1L83.6 65.0L90.2 73.1L83.1 80.2L75.0 73.6L66.1 77.3L65.1 87.7L54.9 87.7L53.9 77.3L45.0 73.6L36.9 80.2L29.8 73.1L36.4 65.0L32.7 56.1L22.3 55.1L22.3 44.9L32.7 43.9L36.4 35.0L29.8 26.9L36.9 19.8L45.0 26.4L53.9 22.7L54.9 12.3L65.1 12.3L66.1 22.7L75.0 26.4L83.1 19.8L90.2 26.9L83.6 35.0z" fill={C.hi} />
    <circle cx="60" cy="50" r="13" fill={C.panel} /><circle cx="60" cy="50" r="4" fill={INK} />
    <Spark x={106} y={14} s={5} /><Spark x={12} y={84} s={4} />
  </>,
};

export const Illus: React.FC<{ name: IllusName; className?: string }> = ({ name, className }) => <Svg className={className}>{ART[name]}</Svg>;
