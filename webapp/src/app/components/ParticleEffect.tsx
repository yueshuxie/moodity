import { useEffect, useRef } from "react";

type ParticleType = "stars" | "rain" | "bubbles" | "petals" | "snow";

interface ParticleEffectProps {
  type: ParticleType;
  density?: number; // 粒子密度 (1-100)
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  opacity: number;
  hue?: number; // For bubbles
  twinkleDirection?: number;
}

function randomRange(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

export function ParticleEffect({ type, density = 50 }: ParticleEffectProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animationFrameRef = useRef<number>();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set canvas size
    const updateCanvasSize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    updateCanvasSize();
    window.addEventListener("resize", updateCanvasSize);

    // Initialize particles
    const particleCount = Math.floor((density / 100) * 50);
    particlesRef.current = Array.from({ length: particleCount }, () =>
      createParticle(type, canvas.width, canvas.height)
    );

    // Animation loop
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particlesRef.current.forEach((particle, index) => {
        // Update position
        particle.x += particle.vx;
        particle.y += particle.vy;

        if (type === "stars" && typeof particle.twinkleDirection === "number") {
          particle.opacity += particle.twinkleDirection * 0.003;
          if (particle.opacity <= 0.15 || particle.opacity >= 0.8) {
            particle.twinkleDirection *= -1;
            particle.opacity = Math.min(0.8, Math.max(0.15, particle.opacity));
          }
        }

        // Reset particle if out of bounds
        const isOutOfVerticalBounds =
          particle.y < -20 || particle.y > canvas.height + 20;

        if (isOutOfVerticalBounds) {
          particlesRef.current[index] = createParticle(type, canvas.width, canvas.height, true);
        }
        if (particle.x < -20 || particle.x > canvas.width + 20) {
          particlesRef.current[index] = createParticle(type, canvas.width, canvas.height, true);
        }

        // Draw particle
        drawParticle(ctx, particle, type);
      });

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener("resize", updateCanvasSize);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [type, density]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none"
      style={{ zIndex: 1 }}
    />
  );
}

function createParticle(
  type: ParticleType,
  width: number,
  height: number,
  fromTop = false
): Particle {
  const x = Math.random() * width;
  const y = fromTop
    ? type === "bubbles"
      ? height + 20
      : -20
    : Math.random() * height;

  switch (type) {
    case "stars":
      return {
        x,
        y,
        vx: randomRange(-0.8, 0.8) || randomRange(-0.6, 0.6),
        vy: randomRange(-0.8, 0.8) || randomRange(-0.6, 0.6),
        size: Math.random() * 2 + 1,
        opacity: Math.random() * 0.5 + 0.3,
        twinkleDirection: Math.random() > 0.5 ? 0.002 : -0.002,
      };

    case "rain":
      return {
        x,
        y,
        vx: randomRange(-0.8, 0.8),
        vy: randomRange(4.2, 6.2),
        size: Math.random() * 2 + 1,
        opacity: Math.random() * 0.3 + 0.4,
      };

    case "snow":
      return {
        x,
        y,
        vx: randomRange(-0.35, 0.35),
        vy: randomRange(0.6, 1.6),
        size: Math.random() * 4 + 2,
        opacity: Math.random() * 0.4 + 0.4,
      };

    case "bubbles":
      return {
        x,
        y,
        vx: randomRange(-1.2, 1.2),
        vy: -(randomRange(1, 2.4)),
        size: Math.random() * 20 + 10,
        opacity: Math.random() * 0.3 + 0.2,
        hue: Math.random() * 360,
      };

    case "petals":
      return {
        x,
        y,
        vx: randomRange(-1.2, 1.2),
        vy: randomRange(1, 2.4),
        size: Math.random() * 8 + 4,
        opacity: Math.random() * 0.4 + 0.3,
      };

    default:
      return {
        x,
        y,
        vx: 0,
        vy: 0,
        size: 2,
        opacity: 0.5,
      };
  }
}

function drawParticle(
  ctx: CanvasRenderingContext2D,
  particle: Particle,
  type: ParticleType
) {
  ctx.save();
  ctx.globalAlpha = particle.opacity;

  switch (type) {
    case "stars":
      // Draw twinkling star
      ctx.fillStyle = "white";
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
      // Add glow
      ctx.shadowBlur = 10;
      ctx.shadowColor = "white";
      ctx.fill();
      break;

    case "rain":
      // Draw raindrop
      ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
      ctx.lineWidth = particle.size;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(particle.x, particle.y);
      ctx.lineTo(particle.x - particle.vx * 3, particle.y - particle.vy * 3);
      ctx.stroke();
      break;

    case "snow":
      // Draw snowflake
      ctx.fillStyle = "white";
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
      break;

    case "bubbles":
      // Draw colorful bubble
      const gradient = ctx.createRadialGradient(
        particle.x - particle.size / 3,
        particle.y - particle.size / 3,
        0,
        particle.x,
        particle.y,
        particle.size
      );
      gradient.addColorStop(0, `hsla(${particle.hue}, 70%, 70%, ${particle.opacity})`);
      gradient.addColorStop(0.8, `hsla(${particle.hue}, 70%, 50%, ${particle.opacity * 0.5})`);
      gradient.addColorStop(1, `hsla(${particle.hue}, 70%, 30%, 0)`);
      
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
      
      // Add highlight
      ctx.fillStyle = `rgba(255, 255, 255, ${particle.opacity * 0.6})`;
      ctx.beginPath();
      ctx.arc(
        particle.x - particle.size / 3,
        particle.y - particle.size / 3,
        particle.size / 4,
        0,
        Math.PI * 2
      );
      ctx.fill();
      break;

    case "petals":
      // Draw falling petal
      ctx.fillStyle = "rgba(255, 182, 193, 0.7)";
      ctx.beginPath();
      ctx.ellipse(
        particle.x,
        particle.y,
        particle.size,
        particle.size * 1.5,
        Math.PI / 4,
        0,
        Math.PI * 2
      );
      ctx.fill();
      break;
  }

  ctx.restore();
}
