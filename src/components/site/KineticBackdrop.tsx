import { useEffect, useRef } from "react";

/**
 * Interactive living architectural backdrop.
 * Renders smoothly drifting silk-aurora light fields + a subtle pointer-reactive
 * geometric coordinate lattice on a GPU-composited <canvas>.
 * - Syncs automatically with Dark Ink (default) and Light Mode theme changes.
 * - Honors `prefers-reduced-motion: reduce` and pauses cleanly when hidden.
 */
export function KineticBackdrop({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let isDark = document.documentElement.classList.contains("dark");
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let paused = false;

    const pointer = {
      x: 0.5,
      y: 0.32,
      tx: 0.5,
      ty: 0.32,
      active: false,
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.tx = e.clientX / Math.max(width, 1);
      pointer.ty = e.clientY / Math.max(height, 1);
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
      pointer.tx = 0.5;
      pointer.ty = 0.32;
    };

    const onVisibility = () => {
      paused = document.hidden;
      if (!paused && !prefersReduced) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains("dark");
      if (prefersReduced) drawFrame(0);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const drawFrame = (t: number) => {
      ctx.clearRect(0, 0, width, height);

      // Smooth pointer spring easing
      pointer.x += (pointer.tx - pointer.x) * 0.055;
      pointer.y += (pointer.ty - pointer.y) * 0.055;

      const px = pointer.x * width;
      const py = pointer.y * height;

      // 1. Living organic luminous silk fields (drifting slowly + breathing)
      const blobs = isDark
        ? [
            {
              x: width * (0.2 + Math.sin(t * 0.00042) * 0.11) + (px - width * 0.5) * 0.09,
              y: height * (0.22 + Math.cos(t * 0.00035) * 0.1) + (py - height * 0.5) * 0.08,
              r: Math.max(width, height) * 0.48,
              color: "rgba(56, 214, 146, 0.21)",
            },
            {
              x: width * (0.8 + Math.cos(t * 0.00038) * 0.11) - (px - width * 0.5) * 0.08,
              y: height * (0.28 + Math.sin(t * 0.00031) * 0.11) + (py - height * 0.5) * 0.06,
              r: Math.max(width, height) * 0.44,
              color: "rgba(182, 246, 102, 0.16)",
            },
            {
              x: width * (0.5 + Math.sin(t * 0.00027 + 2.1) * 0.14),
              y: height * (0.78 + Math.cos(t * 0.00032 + 1.2) * 0.09),
              r: Math.max(width, height) * 0.46,
              color: "rgba(96, 168, 242, 0.14)",
            },
          ]
        : [
            {
              x: width * (0.18 + Math.sin(t * 0.00042) * 0.11) + (px - width * 0.5) * 0.09,
              y: height * (0.2 + Math.cos(t * 0.00035) * 0.1) + (py - height * 0.5) * 0.08,
              r: Math.max(width, height) * 0.48,
              color: "rgba(176, 246, 100, 0.28)",
            },
            {
              x: width * (0.82 + Math.cos(t * 0.00038) * 0.11) - (px - width * 0.5) * 0.08,
              y: height * (0.26 + Math.sin(t * 0.00031) * 0.11) + (py - height * 0.5) * 0.06,
              r: Math.max(width, height) * 0.44,
              color: "rgba(116, 178, 248, 0.24)",
            },
            {
              x: width * (0.5 + Math.sin(t * 0.00027 + 2.1) * 0.14),
              y: height * (0.82 + Math.cos(t * 0.00032 + 1.2) * 0.09),
              r: Math.max(width, height) * 0.46,
              color: "rgba(38, 186, 128, 0.18)",
            },
          ];

      for (const blob of blobs) {
        const g = ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.r);
        g.addColorStop(0, blob.color);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Interactive pointer halo glow
      const cursorRadius = Math.min(width, height) * 0.36;
      const cg = ctx.createRadialGradient(px, py, 0, px, py, cursorRadius);
      cg.addColorStop(
        0,
        isDark ? "rgba(176, 246, 108, 0.15)" : "rgba(32, 176, 118, 0.14)",
      );
      cg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, width, height);

      // 3. Architectural coordinate dot lattice with subtle wave + pointer illumination
      const spacing = width < 640 ? 38 : 44;
      const influence = 210;
      const phase = t * 0.0014;

      for (let gx = spacing * 0.5; gx < width; gx += spacing) {
        for (let gy = spacing * 0.5; gy < height; gy += spacing) {
          const dx = gx - px;
          const dy = gy - py;
          const dist = Math.hypot(dx, dy);
          const wave = Math.sin(gx * 0.014 + phase) * Math.cos(gy * 0.014 - phase * 0.75);

          let radius = 1.2 + wave * 0.32;
          let alpha = isDark ? 0.18 + wave * 0.05 : 0.19 + wave * 0.05;

          if (dist < influence) {
            const factor = 1 - dist / influence;
            const eased = factor * factor;
            radius += eased * 1.7;
            alpha += eased * (isDark ? 0.5 : 0.45);
          }

          ctx.beginPath();
          ctx.arc(gx, gy, Math.max(0.7, radius), 0, Math.PI * 2);
          if (dist < influence * 0.8) {
            ctx.fillStyle = isDark
              ? `rgba(182, 248, 108, ${alpha.toFixed(3)})`
              : `rgba(22, 148, 98, ${alpha.toFixed(3)})`;
          } else {
            ctx.fillStyle = isDark
              ? `rgba(232, 244, 238, ${alpha.toFixed(3)})`
              : `rgba(20, 32, 28, ${alpha.toFixed(3)})`;
          }
          ctx.fill();
        }
      }
    };

    const draw = (t: number) => {
      if (paused) return;
      drawFrame(t);
      rafId = window.requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);

    if (prefersReduced) {
      drawFrame(0);
    } else {
      rafId = window.requestAnimationFrame(draw);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      themeObserver.disconnect();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden bg-canvas transition-colors duration-500 ${className}`}
    >
      <canvas ref={canvasRef} className="block size-full" />
      {/* Subtle architectural vignette to anchor typography contrast */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_54%,var(--canvas)_100%)] opacity-45" />
    </div>
  );
}
