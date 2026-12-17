/* Décor 3D animé : cube qui tourne, pièce, étoile. Uniquement décoratif (aria-hidden), arrêté si « réduire les animations ». */
import React from "react";
import { BASE } from "./supabase.ts";

const FACES: [string, string, string][] = [["#3448F0", "É", "translateZ(var(--h))"], ["#FF488C", "O", "rotateY(180deg) translateZ(var(--h))"], ["#FFE240", "S", "rotateY(90deg) translateZ(var(--h))"], ["#C8F2E0", "€", "rotateY(-90deg) translateZ(var(--h))"], ["#FCFBFF", "+", "rotateX(90deg) translateZ(var(--h))"], ["#FFB35C", "%", "rotateX(-90deg) translateZ(var(--h))"]];

export function Cube3D({ size = 64, className = "", style }: { size?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <div aria-hidden className={`pointer-events-none select-none fl3d ${className}`} style={{ width: size, height: size, perspective: size * 9, ...style }}>
      <div className="cube3d relative" style={{ width: size, height: size, ["--h" as string]: `${size / 2}px` }}>
        {FACES.map(([bg, t, tr]) => <span key={t} style={{ background: bg, transform: tr, fontSize: size * 0.4 }}>{t}</span>)}
      </div>
    </div>
  );
}

export function Coin3D({ size = 72, className = "", style }: { size?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <div aria-hidden className={`pointer-events-none select-none fl3d-b ${className}`} style={{ width: size, height: size, perspective: size * 7, ...style }}>
      <div className="coin3d grid place-items-center rounded-full border-[3px] border-ink bg-hi font-display font-extrabold text-[rgb(24_22_46)] shadow-[3px_3px_0_0_rgb(var(--ink))]" style={{ width: size, height: size, fontSize: size * 0.45 }}>€</div>
    </div>
  );
}

export function Star3D({ size = 48, color = "#FF488C", className = "", style }: { size?: number; color?: string; className?: string; style?: React.CSSProperties }) {
  return (
    <svg aria-hidden className={`pointer-events-none select-none fl3d-c ${className}`} width={size} height={size} viewBox="0 0 70 70" style={style}>
      <path d="M35 4l8 20 21 2-16 14 5 21-18-11-18 11 5-21L6 26l21-2z" fill={color} stroke="rgb(24 22 46)" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

/** Logo Kardo : K blanc sur carton rose, pastille jaune, ombre décalée. */
export function LogoMark({ size = 38, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="40 50 400 400" aria-hidden className={className}>
      <rect x="86" y="96" width="340" height="340" rx="78" fill="#18162e" />
      <rect x="70" y="76" width="340" height="340" rx="78" fill="#ff488c" stroke="#18162e" strokeWidth="16" />
      <path d="M157 155v198M165 254l119-99M189 238l103 115" stroke="#fff" strokeWidth="40" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="323" cy="163" r="28" fill="#ffe240" stroke="#18162e" strokeWidth="12" />
    </svg>
  );
}

/** Mascotte Kardo (boîte en carton vivante, détourée) : symbole de la marque. */
export function Mascot({ className, alt = "Kardo, la mascotte" }: { className?: string; alt?: string }) {
  return <img src={`${BASE}brand/kardo-mascot.webp`} alt={alt} width={450} height={456} decoding="async" loading="lazy" draggable={false} className={className} />;
}
