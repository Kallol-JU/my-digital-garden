import { useEffect, useRef } from "react";

const LAYER_CONFIG = [
  // Far layer: tiny, soft, slow
  {
    countRatio: 0.45,
    minR: 1.0,
    maxR: 2.0,
    minSpeed: 14,
    maxSpeed: 26,
    minAlpha: 0.22,
    maxAlpha: 0.4,
    swayAmp: [6, 14],
    swayFreq: [0.35, 0.7],
  },
  // Mid layer: soft-edged flakes & occasional crystal
  {
    countRatio: 0.37,
    minR: 1.8,
    maxR: 3.1,
    minSpeed: 24,
    maxSpeed: 42,
    minAlpha: 0.3,
    maxAlpha: 0.52,
    swayAmp: [12, 24],
    swayFreq: [0.45, 0.9],
  },
  // Near layer: slightly larger bokeh puffs
  {
    countRatio: 0.18,
    minR: 2.8,
    maxR: 4.6,
    minSpeed: 36,
    maxSpeed: 58,
    minAlpha: 0.26,
    maxAlpha: 0.45,
    swayAmp: [18, 34],
    swayFreq: [0.5, 0.95],
  },
];

// Soft slate & warm-mist tones designed to read gently on #fbfaf8 cream paper
const FLAKE_COLORS = [
  [124, 143, 166], // frosted slate-blue
  [148, 163, 184], // cool winter mist
  [162, 168, 176], // soft silver-grey
  [181, 178, 170], // warm parchment-mist
];

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function createFlake(width, height, layerIdx, randomY = true) {
  const cfg = LAYER_CONFIG[layerIdx];
  const color = FLAKE_COLORS[Math.floor(Math.random() * FLAKE_COLORS.length)];
  const isCrystal = layerIdx >= 1 && Math.random() < 0.24;

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -rand(10, 40),
    r: isCrystal
      ? rand(cfg.minR + 1.1, cfg.maxR + 1.8)
      : rand(cfg.minR, cfg.maxR),
    speed: rand(cfg.minSpeed, cfg.maxSpeed),
    alpha: rand(cfg.minAlpha, cfg.maxAlpha),
    baseXDrift: rand(-6, 6),
    swayAmp: rand(cfg.swayAmp[0], cfg.swayAmp[1]),
    swayFreq: rand(cfg.swayFreq[0], cfg.swayFreq[1]),
    phase: Math.random() * Math.PI * 2,
    rotation: Math.random() * Math.PI * 2,
    rotSpeed: rand(-0.45, 0.45),
    vxOffset: 0,
    color,
    isCrystal,
    twinklePhase: Math.random() * Math.PI * 2,
    twinkleSpeed: rand(1.4, 2.8),
    layerIdx,
  };
}

function drawCrystal(ctx, r, color, alpha) {
  ctx.strokeStyle = `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
  ctx.lineWidth = Math.max(0.75, r * 0.16);
  ctx.lineCap = "round";

  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    // Tiny delicate side branches
    const branchAt = r * 0.58;
    const branchLen = r * 0.32;
    ctx.moveTo(0, -branchAt);
    ctx.lineTo(-branchLen * 0.72, -branchAt - branchLen * 0.65);
    ctx.moveTo(0, -branchAt);
    ctx.lineTo(branchLen * 0.72, -branchAt - branchLen * 0.65);
    ctx.stroke();
  }
}

export default function SnowEffect({ enabled = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !enabled) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let flakes = [];
    let rafId = null;
    let lastTime = performance.now();
    let elapsed = 0;
    let paused = document.hidden;

    // Gentle cursor breeze state
    const pointer = { x: -9999, y: -9999, vx: 0, lastX: null };

    const getFlakeCount = (w) => {
      const scaled = Math.round(w / 14);
      return Math.max(42, Math.min(110, scaled));
    };

    const seedFlakes = () => {
      const total = getFlakeCount(width);
      const next = [];
      LAYER_CONFIG.forEach((cfg, layerIdx) => {
        const count = Math.round(total * cfg.countRatio);
        for (let i = 0; i < count; i++) {
          next.push(createFlake(width, height, layerIdx, true));
        }
      });
      flakes = next;
    };

    const resize = () => {
      const prevW = width;
      const prevH = height;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (flakes.length === 0) {
        seedFlakes();
      } else {
        // Rescale existing flake positions smoothly on resize
        const sx = prevW > 0 ? width / prevW : 1;
        const sy = prevH > 0 ? height / prevH : 1;
        flakes.forEach((f) => {
          f.x *= sx;
          f.y *= sy;
        });

        const targetTotal = getFlakeCount(width);
        if (Math.abs(flakes.length - targetTotal) > 12) {
          seedFlakes();
        }
      }
    };

    const handlePointerMove = (e) => {
      if (pointer.lastX !== null) {
        const dx = e.clientX - pointer.lastX;
        pointer.vx = Math.max(-18, Math.min(18, pointer.vx * 0.7 + dx * 0.35));
      }
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.lastX = e.clientX;
    };

    const handlePointerLeave = () => {
      pointer.lastX = null;
      pointer.x = -9999;
      pointer.y = -9999;
    };

    const handleVisibility = () => {
      paused = document.hidden;
      if (!paused) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(render);
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const render = (now) => {
      if (paused) return;

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      // Decay pointer velocity smoothly
      pointer.vx *= Math.pow(0.08, dt);

      // Slow breathing ambient breeze
      const ambientWind =
        Math.sin(elapsed * 0.16) * 10 + Math.cos(elapsed * 0.07) * 5;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const depthFactor = 0.55 + f.layerIdx * 0.3;

        // Vertical fall
        f.y += f.speed * dt;

        // Gentle cursor breeze influence when nearby
        const dx = f.x - pointer.x;
        const dy = f.y - pointer.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 19600 && Math.abs(pointer.vx) > 0.25) {
          const strength = (1 - Math.sqrt(distSq) / 140) * depthFactor;
          f.vxOffset += pointer.vx * strength * dt * 8;
        }
        f.vxOffset *= Math.pow(0.18, dt);

        // Sinusoidal sway + ambient breeze
        const sway =
          Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp * dt * 0.9;
        f.x +=
          (f.baseXDrift + ambientWind * depthFactor) * dt +
          sway +
          f.vxOffset * dt;

        if (f.isCrystal) {
          f.rotation += f.rotSpeed * dt;
        }

        // Seamless wrap-around
        const pad = 20;
        if (f.y > height + pad) {
          const fresh = createFlake(width, height, f.layerIdx, false);
          flakes[i] = fresh;
          continue;
        }
        if (f.x < -pad) f.x = width + pad;
        if (f.x > width + pad) f.x = -pad;

        // Soft fade near the very bottom edge
        let alpha = f.alpha;
        if (f.y > height - 60) {
          alpha *= Math.max(0, (height - f.y) / 60);
        }

        // Subtle crystalline twinkle on mid/near crystals
        if (f.isCrystal) {
          const twinkle =
            0.8 + 0.2 * Math.sin(elapsed * f.twinkleSpeed + f.twinklePhase);
          alpha *= twinkle;

          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rotation);
          drawCrystal(ctx, f.r, f.color, alpha);
          ctx.restore();
        } else {
          // Soft radial-gradient snow puff for smooth, non-harsh edges
          const grad = ctx.createRadialGradient(
            f.x,
            f.y,
            0,
            f.x,
            f.y,
            f.r * 1.35,
          );
          grad.addColorStop(
            0,
            `rgba(${f.color[0]}, ${f.color[1]}, ${f.color[2]}, ${alpha})`,
          );
          grad.addColorStop(
            0.55,
            `rgba(${f.color[0]}, ${f.color[1]}, ${f.color[2]}, ${alpha * 0.55})`,
          );
          grad.addColorStop(
            1,
            `rgba(${f.color[0]}, ${f.color[1]}, ${f.color[2]}, 0)`,
          );

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    document.addEventListener("pointerleave", handlePointerLeave);
    document.addEventListener("visibilitychange", handleVisibility);

    if (!paused) {
      rafId = requestAnimationFrame(render);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerleave", handlePointerLeave);
      document.removeEventListener("visibilitychange", handleVisibility);
      ctx.clearRect(0, 0, width, height);
    };
  }, [enabled]);

  return (
    <>
      {/* Subtle frosted winter top vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-28 z-30 transition-opacity duration-700 ease-out"
        style={{
          opacity: enabled ? 1 : 0,
          background:
            "linear-gradient(180deg, rgba(226, 232, 240, 0.28) 0%, rgba(251, 250, 248, 0) 100%)",
        }}
      />

      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-40 transition-opacity duration-700 ease-out"
        style={{ opacity: enabled ? 1 : 0 }}
      />
    </>
  );
}
