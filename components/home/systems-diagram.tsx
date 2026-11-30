"use client";

import { useEffect, useRef } from "react";

/**
 * Interactive "intelligent system" core for the hero.
 *
 * A glowing central orb with orbiting particles, surrounded by three labelled
 * nodes (Systems, ML, Research) that connect to the core. Particles gently
 * drift and are nudged toward the pointer when it's over the canvas — subtle,
 * not a fireworks show.
 *
 * - Colors come from the theme's --accent / --ink, so it matches light & dark.
 * - Respects prefers-reduced-motion: renders a single static frame, no loop.
 * - Decorative; the nearby hero text conveys the meaning for assistive tech.
 */

type Node = { label: string; angle: number };

const NODES: Node[] = [
  { label: "Systems", angle: -Math.PI / 2 },
  { label: "ML", angle: -Math.PI / 2 + (2 * Math.PI) / 3 },
  { label: "Research", angle: -Math.PI / 2 + (4 * Math.PI) / 3 }
];

interface Particle {
  // polar position around the core
  radius: number;
  theta: number;
  speed: number;
  size: number;
  // cartesian offset (for pointer nudging), eased back to orbit
  ox: number;
  oy: number;
}

function readColors(el: HTMLElement) {
  const cs = getComputedStyle(el);
  return {
    accent: cs.getPropertyValue("--accent").trim() || "#2f6f4f",
    ink: cs.getPropertyValue("--ink").trim() || "#15161a",
    muted: cs.getPropertyValue("--muted").trim() || "#55565c"
  };
}

export function SystemsDiagram() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let colors = readColors(wrap);
    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pointer = { x: 0, y: 0, active: false };

    // Build a ring of particles orbiting the core. Radius is set per-frame as a
    // fraction of the canvas so the cloud scales with the (now larger) size.
    const particles: Particle[] = Array.from({ length: 110 }, () => {
      // `radius` is a fraction (0..1) of the ring radius; converted to pixels
      // each frame so the cloud scales with canvas size.
      return {
        radius: 0.18 + Math.random() * 0.82,
        theta: Math.random() * Math.PI * 2,
        speed: (0.0015 + Math.random() * 0.004) * (Math.random() < 0.5 ? 1 : -1),
        size: 0.7 + Math.random() * 1.9,
        ox: 0,
        oy: 0
      };
    });

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      colors = readColors(wrap);
    };

    const toRGBA = (hex: string, a: number) => {
      // Accept #rgb/#rrggbb; fall back to the raw value for rgb()/hsl().
      const h = hex.replace("#", "");
      if (h.length === 3 || h.length === 6) {
        const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
        const r = parseInt(full.slice(0, 2), 16);
        const g = parseInt(full.slice(2, 4), 16);
        const b = parseInt(full.slice(4, 6), 16);
        return `rgba(${r}, ${g}, ${b}, ${a})`;
      }
      return hex;
    };

    const draw = () => {
      const cx = width / 2;
      const cy = height / 2;
      const coreR = Math.min(width, height) * 0.13;
      // Leave room for the node labels outside the ring.
      const ringR = Math.min(width, height) * 0.4;
      const cloudR = Math.min(width, height) * 0.42;

      ctx.clearRect(0, 0, width, height);

      // Node positions on the ring.
      const nodePts = NODES.map((n) => ({
        ...n,
        x: cx + Math.cos(n.angle) * ringR,
        y: cy + Math.sin(n.angle) * ringR
      }));

      // Connections core -> node.
      for (const n of nodePts) {
        const grad = ctx.createLinearGradient(cx, cy, n.x, n.y);
        grad.addColorStop(0, toRGBA(colors.accent, 0.5));
        grad.addColorStop(1, toRGBA(colors.accent, 0.08));
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(n.x, n.y);
        ctx.stroke();
      }

      // Orbiting particles. Pixel radius derives from the per-particle fraction.
      for (const p of particles) {
        if (!reduceMotion) p.theta += p.speed;
        const pr = p.radius * cloudR;
        let px = cx + Math.cos(p.theta) * pr + p.ox;
        let py = cy + Math.sin(p.theta) * pr + p.oy;

        // Pointer nudge: pull particles slightly toward the cursor.
        if (pointer.active && !reduceMotion) {
          const dx = pointer.x - px;
          const dy = pointer.y - py;
          const d2 = dx * dx + dy * dy;
          const pull = Math.min(30, 3200 / (d2 + 120));
          p.ox += (dx / Math.sqrt(d2 + 1)) * pull * 0.02;
          p.oy += (dy / Math.sqrt(d2 + 1)) * pull * 0.02;
        }
        // Ease offsets back to the natural orbit.
        p.ox *= 0.92;
        p.oy *= 0.92;
        px = cx + Math.cos(p.theta) * pr + p.ox;
        py = cy + Math.sin(p.theta) * pr + p.oy;

        const alpha = 0.2 + (1 - p.radius) * 0.55;
        ctx.fillStyle = toRGBA(colors.accent, Math.max(0.12, Math.min(0.85, alpha)));
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing core.
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 3.4);
      glow.addColorStop(0, toRGBA(colors.accent, 0.9));
      glow.addColorStop(0.4, toRGBA(colors.accent, 0.3));
      glow.addColorStop(1, toRGBA(colors.accent, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 3.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = toRGBA(colors.accent, 0.95);
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 0.62, 0, Math.PI * 2);
      ctx.fill();

      // Nodes + labels.
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "600 11px var(--font-sans, system-ui), system-ui, sans-serif";
      for (const n of nodePts) {
        ctx.fillStyle = toRGBA(colors.accent, 0.9);
        ctx.beginPath();
        ctx.arc(n.x, n.y, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Label, nudged outward from the core so it doesn't overlap the node.
        const lx = cx + Math.cos(n.angle) * (ringR + 26);
        const ly = cy + Math.sin(n.angle) * (ringR + 20);
        ctx.fillStyle = colors.muted;
        ctx.fillText(n.label, lx, ly);
      }
    };

    let raf = 0;
    const loop = () => {
      draw();
      raf = requestAnimationFrame(loop);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };

    const ro = new ResizeObserver(() => {
      resize();
      if (reduceMotion) draw();
    });
    ro.observe(wrap);

    resize();
    if (reduceMotion) {
      draw(); // single static frame
    } else {
      canvas.addEventListener("pointermove", onPointerMove);
      canvas.addEventListener("pointerleave", onPointerLeave);
      raf = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      className="relative aspect-square w-full max-w-[460px]"
      role="img"
      aria-label="Interactive visual of an intelligent system core connecting distributed systems, machine learning, and AI research"
    >
      <canvas ref={canvasRef} className="h-full w-full touch-none" />
    </div>
  );
}
