// Adapté de Magic UI (magicui.design, licence MIT) : Tailwind 3 + framer-motion, sans dépendance en plus.
import React, { useRef } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion, type MotionProps, type Variants } from "framer-motion";

interface BlurFadeProps extends Omit<MotionProps, "children"> {
  children: React.ReactNode; className?: string; duration?: number; delay?: number; offset?: number;
  direction?: "up" | "down" | "left" | "right"; inView?: boolean; inViewMargin?: string; blur?: string;
}
/** Apparition en fondu + flou. `inView` : seulement quand l'élément entre à l'écran. Désactivé si l'utilisateur réduit les animations. */
export function BlurFade({ children, className, duration = 0.4, delay = 0, offset = 6, direction = "down", inView = false, inViewMargin = "-50px", blur = "6px", ...props }: BlurFadeProps) {
  const ref = useRef(null);
  const seen = useInView(ref, { once: true, margin: inViewMargin as never });
  const reduce = useReducedMotion();
  const show = !inView || seen;
  const axis = direction === "left" || direction === "right" ? "x" : "y";
  const variants: Variants = {
    hidden: { [axis]: direction === "right" || direction === "down" ? -offset : offset, opacity: 0, filter: `blur(${blur})` },
    visible: { [axis]: 0, opacity: 1, filter: "blur(0px)" },
  };
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <AnimatePresence>
      <motion.div ref={ref} initial="hidden" animate={show ? "visible" : "hidden"} exit="hidden" variants={variants}
        transition={{ delay: 0.04 + delay, duration, ease: "easeOut" }} className={className} {...props}>{children}</motion.div>
    </AnimatePresence>
  );
}
