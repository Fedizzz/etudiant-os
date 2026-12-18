// Adapté de Magic UI (MIT) : liste dont les éléments apparaissent un à un (notifications, activité…).
import React, { useEffect, useMemo, useState, type ComponentPropsWithoutRef } from "react";
import { AnimatePresence, motion, type MotionProps } from "framer-motion";
import { cx } from "../core.ts";

export function AnimatedListItem({ children }: { children: React.ReactNode }) {
  const a: MotionProps = { initial: { scale: 0, opacity: 0 }, animate: { scale: 1, opacity: 1, originY: 0 }, exit: { scale: 0, opacity: 0 }, transition: { type: "spring", stiffness: 350, damping: 40 } };
  return <motion.div {...a} layout className="mx-auto w-full">{children}</motion.div>;
}
export interface AnimatedListProps extends ComponentPropsWithoutRef<"div"> { children: React.ReactNode; delay?: number }
export const AnimatedList = React.memo(({ children, className, delay = 1000, ...props }: AnimatedListProps) => {
  const [index, setIndex] = useState(0);
  const items = useMemo(() => React.Children.toArray(children), [children]);
  useEffect(() => { if (index >= items.length - 1) return; const t = setTimeout(() => setIndex((i) => i + 1), delay); return () => clearTimeout(t); }, [index, delay, items.length]);
  const shown = useMemo(() => items.slice(0, index + 1).reverse(), [index, items]);
  return (
    <div className={cx("flex flex-col items-center gap-4", className)} {...props}>
      <AnimatePresence>{shown.map((it) => <AnimatedListItem key={(it as React.ReactElement).key}>{it}</AnimatedListItem>)}</AnimatePresence>
    </div>
  );
});
AnimatedList.displayName = "AnimatedList";
