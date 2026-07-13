import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";

interface MusicNotationFlowProps {
  themeGradient?: string | null;
  size?: "md" | "lg";
  className?: string;
}

interface NotationParticle {
  slot: number;
  symbol: string;
  left: number;
  top: number;
  driftX: number;
  driftY: number;
  rotate: number;
  scale: number;
  duration: number;
  delay: number;
  opacity: number;
  color: string;
  glow: string;
  fontSize: string;
}

const SAFE_NOTATION_SYMBOLS = [
  "♪",
  "♫",
  "♬",
  "♩",
  "♭",
  "♯",
  "𝄞",
  "𝄢",
  "𝄽",
  "𝄾",
  "𝄻",
  "𝄼",
];

function seeded(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

function getNotationPalette(themeGradient?: string | null) {
  const gradient = themeGradient ?? "";

  if (gradient.includes("emerald") || gradient.includes("green")) {
    return {
      colors: ["#d1fae5", "#a7f3d0", "#6ee7b7", "#34d399"],
      glow: "rgba(16, 185, 129, 0.22)",
    };
  }

  if (
    gradient.includes("amber") ||
    gradient.includes("orange") ||
    gradient.includes("yellow")
  ) {
    return {
      colors: ["#ffedd5", "#fed7aa", "#fdba74", "#fb923c"],
      glow: "rgba(249, 115, 22, 0.22)",
    };
  }

  if (
    gradient.includes("rose") ||
    gradient.includes("pink") ||
    gradient.includes("red")
  ) {
    return {
      colors: ["#ffe4e6", "#fecdd3", "#fda4af", "#fb7185"],
      glow: "rgba(244, 63, 94, 0.22)",
    };
  }

  if (
    gradient.includes("sky") ||
    gradient.includes("blue") ||
    gradient.includes("cyan") ||
    gradient.includes("teal")
  ) {
    return {
      colors: ["#e0f2fe", "#bae6fd", "#7dd3fc", "#38bdf8"],
      glow: "rgba(14, 165, 233, 0.22)",
    };
  }

  if (
    gradient.includes("violet") ||
    gradient.includes("indigo") ||
    gradient.includes("purple") ||
    gradient.includes("fuchsia")
  ) {
    return {
      colors: ["#ede9fe", "#ddd6fe", "#c4b5fd", "#a78bfa"],
      glow: "rgba(139, 92, 246, 0.24)",
    };
  }

  return {
    colors: ["#e0e7ff", "#c7d2fe", "#a5b4fc", "#818cf8"],
    glow: "rgba(99, 102, 241, 0.2)",
  };
}

export function MusicNotationFlow({
  themeGradient,
  size = "md",
  className = "",
}: MusicNotationFlowProps) {
  const [cycle, setCycle] = useState(0);
  const palette = getNotationPalette(themeGradient);
  const particleCount = size === "lg" ? 6 : 5;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCycle((prev) => prev + 1);
    }, 900);

    return () => window.clearInterval(timer);
  }, []);

  const particles = useMemo<NotationParticle[]>(() => {
    return Array.from({ length: particleCount }, (_, slot) => {
      const seedBase = cycle * 31 + slot * 17 + 1;
      const color = palette.colors[slot % palette.colors.length];
      const symbol =
        SAFE_NOTATION_SYMBOLS[
          Math.floor(seeded(seedBase + 1) * SAFE_NOTATION_SYMBOLS.length)
        ];

      return {
        slot,
        symbol,
        left: 14 + seeded(seedBase + 2) * 72,
        top: 44 + seeded(seedBase + 3) * 26,
        driftX: (seeded(seedBase + 4) - 0.5) * 38,
        driftY: 18 + seeded(seedBase + 5) * 38,
        rotate: (seeded(seedBase + 6) - 0.5) * 32,
        scale: 0.76 + seeded(seedBase + 7) * 0.52,
        duration: 2.5 + seeded(seedBase + 8) * 0.9,
        delay: seeded(seedBase + 9) * 0.22,
        opacity: 0.52 + seeded(seedBase + 10) * 0.34,
        color,
        glow: palette.glow,
        fontSize:
          size === "lg"
            ? `${1.2 + seeded(seedBase + 11) * 1.4}rem`
            : `${1 + seeded(seedBase + 11) * 1}rem`,
      };
    });
  }, [cycle, palette.colors, palette.glow, particleCount, size]);

  const containerHeight = size === "lg" ? "h-32" : "h-24";

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[28px] ${containerHeight} ${className}`}
    >
      <div className="pointer-events-none absolute inset-x-4 top-1/2 -translate-y-1/2">
        <div className="space-y-2 opacity-22">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={`staff-line-${index}`}
              className="h-px bg-white/35"
            />
          ))}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.14),transparent_62%)]" />

      <AnimatePresence initial={false}>
        {particles.map((particle) => (
          <motion.span
            key={`${cycle}-${particle.slot}`}
            className="pointer-events-none absolute select-none font-semibold leading-none"
            style={{
              left: `${particle.left}%`,
              top: `${particle.top}%`,
              color: particle.color,
              fontSize: particle.fontSize,
              textShadow: `0 0 18px ${particle.glow}`,
            }}
            initial={{
              opacity: 0,
              scale: particle.scale * 0.68,
              x: 0,
              y: 14,
              rotate: particle.rotate * -0.3,
            }}
            animate={{
              opacity: [0, particle.opacity, 0],
              scale: [particle.scale * 0.68, particle.scale * 1.08, particle.scale * 0.9],
              x: [0, particle.driftX * 0.35, particle.driftX],
              y: [12, -particle.driftY * 0.45, -particle.driftY],
              rotate: [particle.rotate * -0.3, particle.rotate * 0.15, particle.rotate],
            }}
            exit={{ opacity: 0 }}
            transition={{
              duration: particle.duration,
              delay: particle.delay,
              ease: "easeInOut",
              times: [0, 0.38, 1],
            }}
          >
            {particle.symbol}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}
