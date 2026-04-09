import { motion } from "motion/react";
import { useEffect, useState } from "react";

interface WaveformProps {
  isPlaying?: boolean;
  barCount?: number;
  color?: string;
  size?: "sm" | "md" | "lg";
}

export function Waveform({ 
  isPlaying = false, 
  barCount = 40, 
  color = "bg-white",
  size = "md" 
}: WaveformProps) {
  const [heights, setHeights] = useState<number[]>([]);

  useEffect(() => {
    // Initialize with random heights
    setHeights(Array.from({ length: barCount }, () => Math.random()));
  }, [barCount]);

  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      setHeights((prev) => prev.map(() => Math.random()));
    }, 150);

    return () => clearInterval(interval);
  }, [isPlaying]);

  const sizeClasses = {
    sm: "h-8",
    md: "h-16",
    lg: "h-32",
  };

  const barWidth = {
    sm: "w-0.5",
    md: "w-1",
    lg: "w-1.5",
  };

  return (
    <div className={`flex items-center justify-center gap-0.5 ${sizeClasses[size]}`}>
      {heights.map((height, index) => (
        <motion.div
          key={index}
          className={`${barWidth[size]} ${color} rounded-full`}
          animate={{
            height: isPlaying ? `${height * 100}%` : "20%",
          }}
          transition={{
            duration: 0.15,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}
