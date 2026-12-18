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

/* ---------------------------------------------------------------- Kardo en poses (vectoriel, même trait que les illustrations) */
export type PoseName = "wave" | "cheer" | "sleep" | "think" | "search" | "oops";
const K_INK = "#18162e", K_BOX = "#d9a566", K_FLAP = "#ecc588", K_PINK = "#ec4f8e", K_SHOE = "#7a4a22";
type Arm = "down" | "up" | "out" | "chin" | "hold";
const armPath = (side: "l" | "r", a: Arm): { d: string; hx: number; hy: number } => {
  const m = (x: number) => (side === "l" ? x : 140 - x);
  const P: Record<Arm, [number, number, number, number, number, number, number, number]> = {
    down: [35, 72, 22, 78, 19, 92, 19, 94], up: [35, 70, 20, 58, 17, 42, 17, 40], out: [35, 74, 22, 76, 11, 70, 10, 69],
    chin: [35, 74, 14, 74, 22, 54, 24, 52], hold: [35, 74, 22, 82, 26, 90, 27, 91],
  };
  const [x0, y0, cx, cy, x1, y1, hx, hy] = P[a];
  return { d: `M${m(x0)} ${y0} Q${m(cx)} ${cy} ${m(x1)} ${y1}`, hx: m(hx), hy };
};
const POSES: Record<PoseName, { l: Arm; r: Arm; eyes: "open" | "happy" | "closed" | "up" | "down"; hop?: boolean }> = {
  wave: { l: "down", r: "up", eyes: "open" }, cheer: { l: "up", r: "up", eyes: "happy", hop: true }, sleep: { l: "down", r: "down", eyes: "closed" },
  think: { l: "down", r: "chin", eyes: "up" }, search: { l: "down", r: "hold", eyes: "open" }, oops: { l: "out", r: "out", eyes: "down" },
};
export const KardoPose: React.FC<{ pose: PoseName; className?: string }> = ({ pose, className }) => {
  const p = POSES[pose], L = armPath("l", p.l), R = armPath("r", p.r), dy = p.hop ? -8 : 0;
  const pupil = p.eyes === "up" ? [2.5, -3] : p.eyes === "down" ? [0, 3.5] : [0, 0];
  return (
    <svg viewBox="0 0 140 130" aria-hidden focusable="false" className={className} fill="none" stroke={K_INK} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="70" cy="123" rx={p.hop ? 22 : 32} ry="4.5" fill={K_INK} fillOpacity={0.16} stroke="none" />
      <g transform={`translate(0 ${dy})`}>
        <path d="M56 104v13M84 104v13" strokeWidth={4} /><ellipse cx="52" cy="118" rx="10" ry="5" fill={K_SHOE} /><ellipse cx="88" cy="118" rx="10" ry="5" fill={K_SHOE} />
        <path d="M35 40L25 25 66 20v20z" fill={K_FLAP} /><path d="M105 40l10-15-41-5v20z" fill={K_FLAP} />
        <rect x="35" y="38" width="70" height="66" rx="7" fill={K_BOX} /><rect x="62" y="38" width="16" height="13" rx="2" fill={K_FLAP} strokeWidth={2.4} />
        <path d="M43 96h54" strokeOpacity={0.22} strokeWidth={2.4} />
        <path d="M62 72v22M62 84l17-12M66 82l15 13" stroke={K_INK} strokeWidth={10} /><path d="M62 72v22M62 84l17-12M66 82l15 13" stroke={K_PINK} strokeWidth={5.4} />
        {p.eyes === "closed" ? <><path d="M47 58q8 6 16 0M77 58q8 6 16 0" strokeWidth={3} /></>
          : p.eyes === "happy" ? <><path d="M47 62q8-12 16 0M77 62q8-12 16 0" strokeWidth={3.4} /></>
          : <><circle cx="55" cy="56" r="9.5" fill="#fff" /><circle cx="85" cy="56" r="9.5" fill="#fff" /><circle cx={55 + pupil[0]} cy={56 + pupil[1]} r="4.4" fill={K_INK} stroke="none" /><circle cx={85 + pupil[0]} cy={56 + pupil[1]} r="4.4" fill={K_INK} stroke="none" /></>}
        <path d={L.d} strokeWidth={4} /><circle cx={L.hx} cy={L.hy} r="5" fill={K_FLAP} />
        <path d={R.d} strokeWidth={4} /><circle cx={R.hx} cy={R.hy} r="5" fill={K_FLAP} />
      </g>
      {pose === "wave" && <path d="M126 22l6-4M130 34h8M124 12l2-7" strokeWidth={2.6} />}
      {pose === "cheer" && <><path d="M14 18l4 8M30 8l-2 9M112 10l3 8M128 26l-6 3" strokeWidth={2.8} stroke={K_PINK} /><rect x="104" y="30" width="6" height="6" rx="1.5" fill="rgb(var(--hi))" transform="rotate(20 107 33)" strokeWidth={2} /><rect x="22" y="34" width="6" height="6" rx="1.5" fill="rgb(var(--accent))" transform="rotate(-15 25 37)" strokeWidth={2} /></>}
      {pose === "sleep" && <g strokeWidth={3}><path d="M104 28h12l-12 14h12" /><path d="M120 12h8l-8 9h8" strokeWidth={2.6} /></g>}
      {pose === "think" && <g><circle cx="112" cy="40" r="2.6" fill={K_INK} /><circle cx="118" cy="28" r="4" fill="rgb(var(--panel))" /><ellipse cx="124" cy="10" rx="13" ry="9" fill="rgb(var(--panel))" /><text x="124" y="15" textAnchor="middle" fontSize="14" fontWeight="700" fill="rgb(var(--fg))" stroke="none" fontFamily="Fredoka, sans-serif">?</text></g>}
      {pose === "search" && <g><circle cx="106" cy="86" r="12" fill="#ffffff" fillOpacity={0.55} /><path d="M97 94L88 103" strokeWidth={5} /><path d="M100 80q4-3 8 0" strokeWidth={2} /></g>}
      {pose === "oops" && <g><path d="M104 36q4 7 0 11q-4-4 0-11z" fill="rgb(var(--accent))" fillOpacity={0.7} strokeWidth={2.4} /><path d="M118 20l6 6M124 20l-6 6" strokeWidth={2.6} /></g>}
    </svg>
  );
};
