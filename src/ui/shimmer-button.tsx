// Adapté de Magic UI (MIT) : bouton avec reflet qui tourne autour. Keyframes `shimmer-slide` et `spin-around` dans tailwind.config.cjs.
import React, { type ComponentPropsWithoutRef, type CSSProperties } from "react";
import { cx } from "../core.ts";

export interface ShimmerButtonProps extends ComponentPropsWithoutRef<"button"> { shimmerColor?: string; shimmerSize?: string; borderRadius?: string; shimmerDuration?: string; background?: string }
export const ShimmerButton = React.forwardRef<HTMLButtonElement, ShimmerButtonProps>(({ shimmerColor = "#ffffff", shimmerSize = "0.05em", shimmerDuration = "3s", borderRadius = "100px", background = "rgba(0, 0, 0, 1)", className, children, ...props }, ref) => (
  <button ref={ref} style={{ "--spread": "90deg", "--shimmer-color": shimmerColor, "--radius": borderRadius, "--speed": shimmerDuration, "--cut": shimmerSize, "--bg": background } as CSSProperties}
    className={cx("group relative z-0 flex cursor-pointer items-center justify-center overflow-hidden [border-radius:var(--radius)] border border-white/10 px-6 py-3 whitespace-nowrap text-white [background:var(--bg)]", "transform-gpu transition-transform duration-300 ease-in-out active:translate-y-px", className)} {...props}>
    <div aria-hidden className="absolute inset-0 -z-30 overflow-visible blur-[2px] [container-type:size] motion-reduce:hidden">
      <div className="absolute inset-0 aspect-square h-[100cqh] animate-shimmer-slide">
        <div className="absolute -inset-full w-auto rotate-0 animate-spin-around [background:conic-gradient(from_calc(270deg-(var(--spread)*0.5)),transparent_0,var(--shimmer-color)_var(--spread),transparent_var(--spread))] [translate:0_0]" />
      </div>
    </div>
    {children}
    <div aria-hidden className="absolute inset-0 size-full transform-gpu rounded-2xl shadow-[inset_0_-8px_10px_#ffffff1f] transition-all duration-300 ease-in-out group-hover:shadow-[inset_0_-6px_10px_#ffffff3f] group-active:shadow-[inset_0_-10px_10px_#ffffff3f]" />
    <div aria-hidden className="absolute -z-20 [background:var(--bg)] [border-radius:var(--radius)] [inset:var(--cut)]" />
  </button>
));
ShimmerButton.displayName = "ShimmerButton";
