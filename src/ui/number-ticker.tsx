// Adapté de Magic UI (MIT) : compteur qui monte jusqu'à la valeur quand il apparaît à l'écran.
import React, { useEffect, useRef, type ComponentPropsWithoutRef } from "react";
import { useInView, useMotionValue, useSpring } from "framer-motion";
import { cx } from "../core.ts";

interface NumberTickerProps extends ComponentPropsWithoutRef<"span"> { value: number; startValue?: number; direction?: "up" | "down"; delay?: number; decimalPlaces?: number; locale?: string }
export function NumberTicker({ value, startValue = 0, direction = "up", delay = 0, className, decimalPlaces = 0, locale = "fr-FR", ...props }: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const mv = useMotionValue(direction === "down" ? value : startValue);
  const spring = useSpring(mv, { damping: 60, stiffness: 100 });
  const inView = useInView(ref, { once: true, margin: "0px" as never });
  useEffect(() => {
    if (!inView) return;
    const t = setTimeout(() => mv.set(direction === "down" ? startValue : value), delay * 1000);
    return () => clearTimeout(t);
  }, [mv, inView, delay, value, direction, startValue]);
  useEffect(() => spring.on("change", (v) => { if (ref.current) ref.current.textContent = Intl.NumberFormat(locale, { minimumFractionDigits: decimalPlaces, maximumFractionDigits: decimalPlaces }).format(Number(v.toFixed(decimalPlaces))); }), [spring, decimalPlaces, locale]);
  return <span ref={ref} className={cx("inline-block tabular-nums", className)} {...props}>{startValue}</span>;
}
