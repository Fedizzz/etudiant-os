// Adapté de Magic UI (MIT) : trait de lumière qui parcourt la bordure d'un parent `relative` avec coins arrondis.
import React, { type CSSProperties } from "react";
import { motion, type MotionStyle, type Transition } from "framer-motion";

interface BorderBeamProps { size?: number; duration?: number; delay?: number; colorFrom?: string; colorTo?: string; transition?: Transition; className?: string; style?: CSSProperties; reverse?: boolean; initialOffset?: number; borderWidth?: number }
export const BorderBeam = ({ className, size = 50, delay = 0, duration = 6, colorFrom = "#ffaa40", colorTo = "#9c40ff", transition, style, reverse = false, initialOffset = 0, borderWidth = 1 }: BorderBeamProps) => (
  <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] motion-reduce:hidden"
    style={{ border: `${borderWidth}px solid transparent`, mask: "linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0)", WebkitMask: "linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0)", WebkitMaskComposite: "xor", maskComposite: "exclude" } as CSSProperties}>
    <motion.div className={`absolute aspect-square ${className ?? ""}`}
      style={{ width: size, offsetPath: `rect(0 auto auto 0 round ${size}px)`, background: `linear-gradient(to left, ${colorFrom}, ${colorTo}, transparent)`, ...style } as MotionStyle}
      initial={{ offsetDistance: `${initialOffset}%` }}
      animate={{ offsetDistance: reverse ? [`${100 - initialOffset}%`, `${-initialOffset}%`] : [`${initialOffset}%`, `${100 + initialOffset}%`] }}
      transition={{ repeat: Infinity, ease: "linear", duration, delay: -delay, ...transition }} />
  </div>
);
