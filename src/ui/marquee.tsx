// Adapté de Magic UI (MIT) : bandeau défilant infini. Keyframes `marquee` dans tailwind.config.cjs.
import React, { type ComponentPropsWithoutRef } from "react";
import { cx } from "../core.ts";

interface MarqueeProps extends ComponentPropsWithoutRef<"div"> { reverse?: boolean; pauseOnHover?: boolean; vertical?: boolean; repeat?: number; children: React.ReactNode }
export function Marquee({ className, reverse = false, pauseOnHover = false, children, vertical = false, repeat = 4, ...props }: MarqueeProps) {
  return (
    <div {...props} className={cx("group flex gap-[var(--gap)] overflow-hidden p-2 [--duration:40s] [--gap:1rem]", vertical ? "flex-col" : "flex-row", className)}>
      {Array.from({ length: repeat }, (_, i) => (
        <div key={i} aria-hidden={i > 0 || undefined}
          className={cx("flex shrink-0 justify-around gap-[var(--gap)] motion-reduce:animate-none", vertical ? "animate-marquee-vertical flex-col" : "animate-marquee flex-row",
            pauseOnHover && "group-hover:[animation-play-state:paused]", reverse && "[animation-direction:reverse]")}>{children}</div>
      ))}
    </div>
  );
}
