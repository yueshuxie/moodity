import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";

interface MatrixBinaryFlowProps {
  size?: "sm" | "md";
  className?: string;
}

interface BinaryColumn {
  slot: number;
  left: number;
  delay: number;
  duration: number;
  opacity: number;
  scale: number;
  digits: string;
}

function seeded(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

function buildDigits(seedBase: number, rows: number) {
  return Array.from({ length: rows }, (_, index) =>
    seeded(seedBase + index * 7) > 0.5 ? "1" : "0",
  ).join("\n");
}

export function MatrixBinaryFlow({
  size = "md",
  className = "",
}: MatrixBinaryFlowProps) {
  const [cycle, setCycle] = useState(0);
  const columnCount = size === "md" ? 9 : 7;
  const rowCount = size === "md" ? 9 : 7;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCycle((prev) => prev + 1);
    }, 920);

    return () => window.clearInterval(timer);
  }, []);

  const columns = useMemo<BinaryColumn[]>(() => {
    return Array.from({ length: columnCount }, (_, slot) => {
      const seedBase = cycle * 29 + slot * 19 + 1;

      return {
        slot,
        left: 8 + seeded(seedBase + 1) * 84,
        delay: seeded(seedBase + 2) * 0.24,
        duration: 2.4 + seeded(seedBase + 3) * 1,
        opacity: 0.35 + seeded(seedBase + 4) * 0.32,
        scale: 0.86 + seeded(seedBase + 5) * 0.22,
        digits: buildDigits(seedBase + 6, rowCount),
      };
    });
  }, [columnCount, cycle, rowCount]);

  const containerHeight = size === "md" ? "h-28" : "h-24";

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[28px] ${containerHeight} ${className}`}
    >
      <div className="pointer-events-none absolute inset-0 rounded-[28px] bg-white/88" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(167,243,208,0.16),transparent_62%)]" />
      <div className="pointer-events-none absolute inset-x-6 top-5 h-px bg-emerald-200/45" />
      <div className="pointer-events-none absolute inset-x-6 bottom-5 h-px bg-emerald-200/32" />

      <AnimatePresence initial={false}>
        {columns.map((column) => (
          <motion.pre
            key={`${cycle}-${column.slot}`}
            className="pointer-events-none absolute top-[-28%] m-0 select-none whitespace-pre text-center font-mono font-semibold tracking-[0.18em]"
            style={{
              left: `${column.left}%`,
              color: "#059669",
              textShadow: "0 0 10px rgba(16, 185, 129, 0.12)",
              fontSize: size === "md" ? "0.9rem" : "0.8rem",
              lineHeight: size === "md" ? "1.02rem" : "0.94rem",
            }}
            initial={{
              opacity: 0,
              y: "-14%",
              scale: column.scale * 0.94,
            }}
            animate={{
              opacity: [0, column.opacity, 0],
              y: ["-14%", "34%", "108%"],
              scale: [column.scale * 0.94, column.scale, column.scale * 1.04],
            }}
            exit={{ opacity: 0 }}
            transition={{
              duration: column.duration,
              delay: column.delay,
              ease: "linear",
              times: [0, 0.18, 1],
            }}
          >
            {column.digits}
          </motion.pre>
        ))}
      </AnimatePresence>

      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(236,253,245,0.78),transparent_16%,transparent_84%,rgba(240,253,244,0.84))]" />
    </div>
  );
}
