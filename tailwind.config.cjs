// Jetons de couleur = variables CSS définies dans src/styles.css (clair / sombre).
const c = (v) => `rgb(var(--${v}) / <alpha-value>)`;
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: {
    colors: { bg: c("bg"), panel: c("panel"), sunken: c("sunken"), line: c("line"), fg: c("fg"), ink: c("ink"), muted: c("muted"), accent: c("accent"), onaccent: c("onaccent"), pink: c("pink"), hi: c("hi"), ok: c("ok"), warn: c("warn"), bad: c("bad") },
    fontFamily: { sans: ["Instrument Sans", "ui-sans-serif", "system-ui", "sans-serif"], display: ["Fredoka", "Bricolage Grotesque", "Instrument Sans", "sans-serif"], mono: ["JetBrains Mono", "ui-monospace", "monospace"] },
    keyframes: {
      marquee: { from: { transform: "translateX(0)" }, to: { transform: "translateX(calc(-100% - var(--gap)))" } },
      "marquee-vertical": { from: { transform: "translateY(0)" }, to: { transform: "translateY(calc(-100% - var(--gap)))" } },
      "shimmer-slide": { to: { transform: "translate(calc(100cqw - 100%), 0)" } },
      "spin-around": { "0%": { transform: "translateZ(0) rotate(0)" }, "15%, 35%": { transform: "translateZ(0) rotate(90deg)" }, "65%, 85%": { transform: "translateZ(0) rotate(270deg)" }, "100%": { transform: "translateZ(0) rotate(360deg)" } },
    },
    animation: {
      marquee: "marquee var(--duration) infinite linear", "marquee-vertical": "marquee-vertical var(--duration) linear infinite",
      "shimmer-slide": "shimmer-slide var(--speed) ease-in-out infinite alternate", "spin-around": "spin-around calc(var(--speed) * 2) infinite linear",
    },
    opacity: { 6: ".06", 8: ".08", 12: ".12", 15: ".15" },
  } },
};
