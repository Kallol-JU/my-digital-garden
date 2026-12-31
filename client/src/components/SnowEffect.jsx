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

// Fine-tune: 0 = top of the tallest letter. Raise to move the snow down.
const LEDGE_NUDGE_Y = 2;
const HERO_TEXT = "Kallol";

// Robot head: no snow of its own, only snowmen carried over from the title. as fractions of the robot element's box (0 = left/top, 1 = right/bottom)
const HEAD_LEFT = 0.42;
const HEAD_RIGHT = 0.92;
const HEAD_TOP = 0.07;
const SHOW_LEDGE_GUIDES = false; // true: draws red lines to help tune the values above

const DRIFT_SEGMENTS = 32;
const MAX_DRIFT_HEIGHT = 14;
const DRIFT_TAPER = 0.14; // fraction of the width that tapers at each end
const MIN_BALL_R = 5;
const MAX_BALL_R = 11;
const STACK_DISTANCE = 24; // drop this close to a snowball to stack on it

function rand(min, max) {
  return min + Math.random() * (max - min);
}

// 0 at both ends of the ledge, rounding up to 1 toward the middle
function edgeTaper(i) {
  const t = i / DRIFT_SEGMENTS;
  return Math.sqrt(Math.max(0, Math.min(1, Math.min(t, 1 - t) / DRIFT_TAPER)));
}

function clampDrift(i, h) {
  const taper = edgeTaper(i);
  return Math.max(1.5 * taper, Math.min(MAX_DRIFT_HEIGHT * taper, h));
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

    // Snow ledge: sits on the rendered "Kallol" text, not the full-width <h1> box
    const textRange = document.createRange();
    const measureCtx = document.createElement("canvas").getContext("2d");
    let lockedTitle = null; // the hero <h1> we made unselectable

    const setSelectable = (el, value) => {
      el.style.userSelect = value;
      el.style.webkitUserSelect = value;
    };

    // Gap between the top of the text box and the top of the drawn letters
    const getInkOffset = (el) => {
      const style = window.getComputedStyle(el);
      measureCtx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const m = measureCtx.measureText(HERO_TEXT);
      const offset = m.fontBoundingBoxAscent - m.actualBoundingBoxAscent;
      return Number.isFinite(offset) ? offset : 0;
    };

    const getLedgeBounds = () => {
      const heroTitle = Array.from(document.querySelectorAll("h1")).find(
        (el) => el.textContent.trim() === HERO_TEXT,
      );
      if (heroTitle) {
        if (heroTitle !== lockedTitle) {
          if (lockedTitle) setSelectable(lockedTitle, "");
          lockedTitle = heroTitle;
          setSelectable(heroTitle, "none");
        }
        textRange.selectNodeContents(heroTitle);
        const rect = textRange.getBoundingClientRect();
        if (rect.width > 0) {
          return {
            y: rect.top + getInkOffset(heroTitle) + LEDGE_NUDGE_Y,
            left: rect.left,
            right: rect.right,
          };
        }
      }
      return { y: -100, left: 0, right: 0 }; // No hero text: hide the ledge
    };

    // Robot: an element marked data-snow-robot, else the big graphic beside the title
    const findRobot = () => {
      const marked = document.querySelector("[data-snow-robot]");
      if (marked) return marked;
      if (!lockedTitle?.isConnected) return null;
      const title = lockedTitle.getBoundingClientRect();
      const midY = title.top + title.height / 2;
      return Array.from(
        document.querySelectorAll("canvas, img, video, model-viewer, spline-viewer"),
      ).find((el) => {
        if (el === canvas) return false;
        const r = el.getBoundingClientRect();
        const size = r.width >= 120 && r.height >= 120 && r.width < width * 0.7;
        const beside = r.top < midY + 200 && r.bottom > midY - 200;
        return size && beside;
      });
    };

    const getHeadBounds = () => {
      const rect = lockedTitle?.isConnected || document.querySelector("[data-snow-robot]")
        ? findRobot()?.getBoundingClientRect()
        : null;
      if (!rect || rect.width === 0) return { y: -100, left: 0, right: 0 };
      return {
        y: rect.top + rect.height * HEAD_TOP,
        left: rect.left + rect.width * HEAD_LEFT,
        right: rect.left + rect.width * HEAD_RIGHT,
      };
    };

    // --- Interactive Snow Buildup & Snowman State ---
    // Each ledge keeps its own drift and snowmen: [{ t (0..1 along ledge), balls: [{ r }] }]
    const ledges = [getLedgeBounds, getHeadBounds].map((getBounds) => ({
      getBounds,
      bare: getBounds === getHeadBounds, // bare: never holds loose snow
      drift: new Float32Array(DRIFT_SEGMENTS + 1),
      snowmen: [],
    }));
    const hasLedge = (b) =>
      b.right > b.left && b.y > -40 && b.y < height + 40;
    let puffs = [];
    let dragging = null;

    const initDrift = () => {
      ledges.forEach(({ drift, bare }) => {
      if (bare) return;
      for (let i = 0; i <= DRIFT_SEGMENTS; i++) {
        const t = i / DRIFT_SEGMENTS;
        // Soft little mounds in the middle, tapering at both ends
        const edgeFade = Math.sin(t * Math.PI);
        const wave =
          Math.sin(t * Math.PI * 3.5) * 2.4 + Math.cos(t * Math.PI * 7) * 1.4;
        drift[i] = clampDrift(i, (5 + wave * 0.6) * edgeFade + 2);
      }
      });
    };

    const getDriftHeightAt = (drift, x, bounds) => {
      const span = Math.max(1, bounds.right - bounds.left);
      const t = Math.max(0, Math.min(1, (x - bounds.left) / span));
      const pos = t * DRIFT_SEGMENTS;
      const idx = Math.floor(pos);
      const next = Math.min(DRIFT_SEGMENTS, idx + 1);
      const frac = pos - idx;
      return drift[idx] * (1 - frac) + drift[next] * frac;
    };

    const addDriftAt = (drift, x, amount, spread, bounds) => {
      const span = Math.max(1, bounds.right - bounds.left);
      if (x < bounds.left || x > bounds.right) return;
      const center = Math.round(((x - bounds.left) / span) * DRIFT_SEGMENTS);
      for (let i = -spread; i <= spread; i++) {
        const idx = center + i;
        if (idx < 0 || idx > DRIFT_SEGMENTS) continue;
        const falloff = 1 - Math.abs(i) / (spread + 1);
        drift[idx] = clampDrift(idx, drift[idx] + amount * falloff);
      }
    };

    const getSnowmanX = (sm, bounds) => {
      return bounds.left + sm.t * Math.max(1, bounds.right - bounds.left);
    };

    const spawnBurst = (x, y, count = 16) => {
      for (let i = 0; i < count; i++) {
        const angle = rand(0, Math.PI * 2);
        const speed = rand(30, 110);
        puffs.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - rand(30, 80),
          r: rand(2.2, 4.8),
          alpha: rand(0.65, 0.95),
          life: 0,
          maxLife: rand(0.5, 0.95),
        });
      }
    };

    const collapseSnowman = (ledge, idx) => {
      const sm = ledge.snowmen[idx];
      if (!sm) return;
      const bounds = ledge.getBounds();
      const sx = getSnowmanX(sm, bounds);
      let cursorY = bounds.y - getDriftHeightAt(ledge.drift, sx, bounds) * 0.4;
      sm.balls.forEach((b) => {
        spawnBurst(sx, cursorY - b.r * 0.85, 12);
        cursorY -= b.r * 1.65;
      });
      if (!ledge.bare) addDriftAt(ledge.drift, sx, 5, 4, bounds);
      ledge.snowmen.splice(idx, 1);
    };

    const findSnowmanAt = (x, y) => {
      for (const ledge of ledges) {
        const bounds = ledge.getBounds();
        if (!hasLedge(bounds)) continue;
        for (let i = ledge.snowmen.length - 1; i >= 0; i--) {
          const sx = getSnowmanX(ledge.snowmen[i], bounds);
          let cursorY =
            bounds.y - getDriftHeightAt(ledge.drift, sx, bounds) * 0.4;
          for (const b of ledge.snowmen[i].balls) {
            if (Math.hypot(x - sx, y - (cursorY - b.r * 0.85)) <= b.r + 6) {
              return { ledge, idx: i };
            }
            cursorY -= b.r * 1.65;
          }
        }
      }
      return null;
    };

    // The visible ledge closest to a point, so a ball can be carried between them
    const nearestLedge = (x, y) => {
      let best = null;
      for (const ledge of ledges) {
        const bounds = ledge.getBounds();
        if (!hasLedge(bounds)) continue;
        const dx = Math.max(bounds.left - x, 0, x - bounds.right);
        const dist = Math.hypot(dx, y - bounds.y);
        if (!best || dist < best.dist) best = { ledge, bounds, dist };
      }
      return best;
    };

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
        initDrift();
      } else {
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

    // --- Pointer handlers ---
    const handlePointerDown = (e) => {
      if (e.button !== 0) return;
      const x = e.clientX;
      const y = e.clientY;
      const start = { x, y, r: MIN_BALL_R, lastX: x, lastY: y, moved: 0 };

      // 1. Grabbing an existing snowman
      const hit = findSnowmanAt(x, y);
      if (hit) {
        dragging = { ...start, hit };
      } else {
        // 2. Scooping snow from a ledge
        const near = nearestLedge(x, y);
        if (!near || near.ledge.bare) return; // nothing to scoop on the head
        const { ledge, bounds } = near;
        const driftH = getDriftHeightAt(ledge.drift, x, bounds);
        const inZone =
          x >= bounds.left &&
          x <= bounds.right &&
          y >= bounds.y - driftH - 12 &&
          y <= bounds.y + 12;
        if (!inZone) return;
        dragging = { ...start, hit: null };
      }
      window.getSelection()?.removeAllRanges();
    };

    // While playing with snow, don't let the drag highlight any page text
    const handleSelectStart = (e) => {
      if (dragging) e.preventDefault();
    };

    const handlePointerMove = (e) => {
      if (pointer.lastX !== null) {
        const dx = e.clientX - pointer.lastX;
        pointer.vx = Math.max(-18, Math.min(18, pointer.vx * 0.7 + dx * 0.35));
      }
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.lastX = e.clientX;

      if (!dragging) return;
      const dist = Math.hypot(
        e.clientX - dragging.lastX,
        e.clientY - dragging.lastY,
      );
      dragging.x = e.clientX;
      dragging.y = e.clientY;
      dragging.lastX = e.clientX;
      dragging.lastY = e.clientY;
      dragging.moved += dist;

      if (dragging.hit && dragging.moved > 10) {
        dragging.hit = null;
      }

      const near = nearestLedge(e.clientX, e.clientY);
      const nearLedge = near !== null && near.dist < 42;
      const growthRate = nearLedge ? 0.05 : 0.02;
      dragging.r = Math.min(MAX_BALL_R, dragging.r + dist * growthRate);

      if (nearLedge && !near.ledge.bare) {
        addDriftAt(
          near.ledge.drift,
          e.clientX,
          -Math.min(0.35, dist * 0.012),
          1,
          near.bounds,
        );
      }
    };

    const handlePointerUp = () => {
      if (!dragging) return;
      const { x, y, r, moved, hit } = dragging;
      dragging = null;

      if (hit && moved < 10) {
        collapseSnowman(hit.ledge, hit.idx);
        return;
      }

      if (moved < 8) return;

      let near = nearestLedge(x, y);
      // The head only takes a ball dropped close to it; otherwise it goes to the title
      if (near?.ledge.bare && near.dist > 60) {
        const bounds = ledges[0].getBounds();
        near = hasLedge(bounds) ? { ledge: ledges[0], bounds } : null;
      }
      if (!near) return;
      const { ledge, bounds } = near;
      const { snowmen } = ledge;
      const span = bounds.right - bounds.left;
      const inset = Math.min(r, span / 2); // keep the ball over the ledge
      const clampedX = Math.max(
        bounds.left + inset,
        Math.min(bounds.right - inset, x),
      );
      const t = (clampedX - bounds.left) / span;

      let targetIdx = -1;
      let bestDist = STACK_DISTANCE;
      for (let i = 0; i < snowmen.length; i++) {
        const d = Math.abs(getSnowmanX(snowmen[i], bounds) - clampedX);
        if (d < bestDist) {
          bestDist = d;
          targetIdx = i;
        }
      }

      if (targetIdx !== -1) {
        const sm = snowmen[targetIdx];
        if (sm.balls.length >= 3) {
          collapseSnowman(ledge, targetIdx);
        } else {
          const topR = sm.balls[sm.balls.length - 1].r;
          sm.balls.push({ r: Math.min(r, Math.max(MIN_BALL_R, topR * 0.82)) });
        }
      } else {
        if (snowmen.length >= 4) collapseSnowman(ledge, 0);
        snowmen.push({ t, balls: [{ r }] });
      }
    };

    const handlePointerLeave = () => {
      pointer.lastX = null;
      pointer.x = -9999;
      pointer.y = -9999;
      if (dragging) handlePointerUp();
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

    const drawSnowball = (x, y, r) => {
      const grad = ctx.createRadialGradient(
        x - r * 0.3,
        y - r * 0.35,
        r * 0.1,
        x,
        y,
        r,
      );
      grad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
      grad.addColorStop(0.7, "rgba(235, 240, 246, 0.92)");
      grad.addColorStop(1, "rgba(182, 194, 208, 0.88)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    const drawSnowman = (sm, bounds, drift) => {
      const sx = getSnowmanX(sm, bounds);
      const baseY = bounds.y - getDriftHeightAt(drift, sx, bounds) * 0.4;
      let cursorY = baseY;
      const centers = [];

      for (let i = 0; i < sm.balls.length; i++) {
        const b = sm.balls[i];
        const cy = cursorY - b.r * 0.85;
        centers.push({ y: cy, r: b.r });
        drawSnowball(sx, cy, b.r);
        cursorY -= b.r * 1.65;
      }

      if (centers.length >= 2) {
        const body = centers[centers.length - 2];
        const head = centers[centers.length - 1];

        // Tiny twig arms
        ctx.strokeStyle = "rgba(140, 109, 70, 0.72)";
        ctx.lineWidth = 1.1;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(sx - body.r * 0.85, body.y);
        ctx.lineTo(sx - body.r * 1.6, body.y - body.r * 0.48);
        ctx.moveTo(sx + body.r * 0.85, body.y);
        ctx.lineTo(sx + body.r * 1.6, body.y - body.r * 0.48);
        ctx.stroke();

        // Dot eyes
        ctx.fillStyle = "rgba(41, 37, 36, 0.85)";
        const eyeOffset = head.r * 0.34;
        const eyeY = head.y - head.r * 0.16;
        ctx.beginPath();
        ctx.arc(
          sx - eyeOffset,
          eyeY,
          Math.max(1, head.r * 0.13),
          0,
          Math.PI * 2,
        );
        ctx.arc(
          sx + eyeOffset,
          eyeY,
          Math.max(1, head.r * 0.13),
          0,
          Math.PI * 2,
        );
        ctx.fill();

        // Tiny carrot nose
        ctx.fillStyle = "rgba(217, 119, 6, 0.9)";
        ctx.beginPath();
        ctx.moveTo(sx, head.y);
        ctx.lineTo(sx + head.r * 0.62, head.y + head.r * 0.12);
        ctx.lineTo(sx, head.y + head.r * 0.22);
        ctx.closePath();
        ctx.fill();
      }
    };

    const drawDrift = (bounds, drift) => {
      const span = Math.max(1, bounds.right - bounds.left);
      ctx.beginPath();
      ctx.moveTo(bounds.left, bounds.y + 1);
      for (let i = 0; i <= DRIFT_SEGMENTS; i++) {
        const x = bounds.left + (i / DRIFT_SEGMENTS) * span;
        const y = bounds.y - drift[i];
        if (i === 0) {
          ctx.lineTo(x, y);
        } else {
          const prevX = bounds.left + ((i - 1) / DRIFT_SEGMENTS) * span;
          const prevY = bounds.y - drift[i - 1];
          const midX = (prevX + x) * 0.5;
          const midY = (prevY + y) * 0.5;
          ctx.quadraticCurveTo(prevX, prevY, midX, midY);
        }
      }
      ctx.lineTo(bounds.right, bounds.y - drift[DRIFT_SEGMENTS]);
      ctx.lineTo(bounds.right, bounds.y + 1);
      ctx.closePath();

      const grad = ctx.createLinearGradient(
        0,
        bounds.y - MAX_DRIFT_HEIGHT,
        0,
        bounds.y + 1,
      );
      grad.addColorStop(0, "rgba(241, 245, 249, 0.92)");
      grad.addColorStop(0.55, "rgba(226, 232, 240, 0.88)");
      grad.addColorStop(1, "rgba(203, 213, 225, 0.72)");
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    const render = (now) => {
      if (paused) return;

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      const frame = ledges.map((ledge) => ({
        ...ledge,
        bounds: ledge.getBounds(),
      }));

      pointer.vx *= Math.pow(0.08, dt);

      const ambientWind =
        Math.sin(elapsed * 0.16) * 10 + Math.cos(elapsed * 0.07) * 5;

      for (const { drift } of frame) {
        for (let i = 1; i < DRIFT_SEGMENTS; i++) {
          drift[i] += (drift[i - 1] + drift[i + 1] - 2 * drift[i]) * dt * 0.35;
        }
      }

      ctx.clearRect(0, 0, width, height);

      // 1. Falling snowflakes
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const depthFactor = 0.55 + f.layerIdx * 0.3;

        const prevY = f.y;
        f.y += f.speed * dt;

        const dx = f.x - pointer.x;
        const dy = f.y - pointer.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 19600 && Math.abs(pointer.vx) > 0.25) {
          const strength = (1 - Math.sqrt(distSq) / 140) * depthFactor;
          f.vxOffset += pointer.vx * strength * dt * 8;
        }
        f.vxOffset *= Math.pow(0.18, dt);

        const sway =
          Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp * dt * 0.9;
        f.x +=
          (f.baseXDrift + ambientWind * depthFactor) * dt +
          sway +
          f.vxOffset * dt;

        if (f.isCrystal) {
          f.rotation += f.rotSpeed * dt;
        }

        // Accumulate a tiny bit of snow when a flake passes a ledge
        for (const { drift, bounds, bare } of frame) {
          if (
            !bare &&
            bounds.y > 0 &&
            prevY <= bounds.y &&
            f.y > bounds.y &&
            f.x >= bounds.left &&
            f.x <= bounds.right
          ) {
            addDriftAt(drift, f.x, 0.06, 1, bounds);
          }
        }

        const pad = 20;
        if (f.y > height + pad) {
          const fresh = createFlake(width, height, f.layerIdx, false);
          flakes[i] = fresh;
          continue;
        }
        if (f.x < -pad) f.x = width + pad;
        if (f.x > width + pad) f.x = -pad;

        let alpha = f.alpha;
        if (f.y > height - 60) {
          alpha *= Math.max(0, (height - f.y) / 60);
        }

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

      // 2. Draw snow buildup & snowmen on each ledge
      for (const { bounds, drift, snowmen, bare } of frame) {
        if (!hasLedge(bounds)) continue;
        if (!bare) drawDrift(bounds, drift);
        for (const sm of snowmen) drawSnowman(sm, bounds, drift);
        if (SHOW_LEDGE_GUIDES) {
          ctx.fillStyle = "red";
          ctx.fillRect(bounds.left, bounds.y, bounds.right - bounds.left, 1);
        }
      }

      // 3. Currently dragged snowball
      if (dragging && dragging.moved >= 8) {
        drawSnowball(dragging.x, dragging.y, dragging.r);
      }

      // 4. Collapse burst puffs
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          puffs.splice(i, 1);
          continue;
        }
        p.vy += 240 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const a = p.alpha * (1 - p.life / p.maxLife);
        ctx.fillStyle = `rgba(226, 232, 240, ${a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    window.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("selectstart", handleSelectStart);
    document.addEventListener("dragstart", handleSelectStart);
    document.addEventListener("pointerleave", handlePointerLeave);
    document.addEventListener("visibilitychange", handleVisibility);

    if (!paused) {
      rafId = requestAnimationFrame(render);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      document.removeEventListener("selectstart", handleSelectStart);
      document.removeEventListener("dragstart", handleSelectStart);
      if (lockedTitle) setSelectable(lockedTitle, "");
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
