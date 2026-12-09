import React, { useEffect, useRef } from 'react';

export type CampusRadarMode = 'ALL' | 'LOST' | 'FOUND' | 'RETURNED';

interface CampusRadarCanvasProps {
  activeMode?: CampusRadarMode;
  variant?: 'hero' | 'banner';
}

interface FloatingMark {
  kind: 'LOST' | 'FOUND' | 'RETURNED';
  nx: number;
  ny: number;
  size: number;
  phase: number;
  tilt: number;
  drift: number;
}

// Positioned in open whitespace (edges, left-top, middle gap, bottom corners) so cards never cover them
const HERO_MARKS: FloatingMark[] = [
  { kind: 'LOST', nx: 0.045, ny: 0.16, size: 28, phase: 0.1, tilt: -0.18, drift: 6 },
  { kind: 'FOUND', nx: 0.46, ny: 0.13, size: 32, phase: 1.4, tilt: 0.14, drift: 7 },
  { kind: 'RETURNED', nx: 0.525, ny: 0.56, size: 26, phase: 2.6, tilt: -0.12, drift: 5 },
  { kind: 'LOST', nx: 0.035, ny: 0.78, size: 24, phase: 3.8, tilt: 0.2, drift: 6 },
  { kind: 'FOUND', nx: 0.955, ny: 0.22, size: 30, phase: 4.9, tilt: 0.16, drift: 6 },
  { kind: 'LOST', nx: 0.96, ny: 0.76, size: 26, phase: 2.1, tilt: -0.16, drift: 5 },
  { kind: 'RETURNED', nx: 0.37, ny: 0.88, size: 22, phase: 5.5, tilt: 0.12, drift: 5 },
  { kind: 'FOUND', nx: 0.69, ny: 0.08, size: 22, phase: 0.8, tilt: -0.1, drift: 4 },
];

const BANNER_MARKS: FloatingMark[] = [
  { kind: 'RETURNED', nx: 0.58, ny: 0.26, size: 32, phase: 0.4, tilt: -0.14, drift: 5 },
  { kind: 'FOUND', nx: 0.72, ny: 0.72, size: 26, phase: 1.8, tilt: 0.18, drift: 5 },
  { kind: 'LOST', nx: 0.88, ny: 0.22, size: 28, phase: 3.1, tilt: -0.12, drift: 6 },
  { kind: 'RETURNED', nx: 0.95, ny: 0.76, size: 22, phase: 4.6, tilt: 0.14, drift: 4 },
  { kind: 'LOST', nx: 0.48, ny: 0.82, size: 20, phase: 2.3, tilt: -0.18, drift: 4 },
];

const HERO_MODE_RGB: Record<'LOST' | 'FOUND' | 'RETURNED', string> = {
  LOST: '201, 61, 16',
  FOUND: '13, 138, 101',
  RETURNED: '20, 56, 184',
};

const BANNER_MODE_RGB: Record<'LOST' | 'FOUND' | 'RETURNED', string> = {
  LOST: '244, 196, 48',
  FOUND: '134, 239, 172',
  RETURNED: '255, 255, 255',
};

const CampusRadarCanvas: React.FC<CampusRadarCanvasProps> = ({
  activeMode = 'ALL',
  variant = 'hero',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef<CampusRadarMode>(activeMode);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  useEffect(() => {
    modeRef.current = activeMode;
  }, [activeMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;

    // jsdom and older embedded browsers may expose a canvas element without
    // implementing the 2D context. Skip decoration cleanly in those environments.
    if (typeof CanvasRenderingContext2D === 'undefined') return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      return;
    }
    if (!ctx) return;

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 1280;
    let height = variant === 'banner' ? 260 : 620;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let rafId = 0;
    let isVisible = true;
    let isHidden = document.hidden;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(300, rect.width || window.innerWidth || 1280);
      height = Math.max(180, rect.height || (variant === 'banner' ? 260 : 620));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const marks = variant === 'banner' ? BANNER_MARKS : HERO_MARKS;
    const palette = variant === 'banner' ? BANNER_MODE_RGB : HERO_MODE_RGB;

    const drawFrame = (time: number) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      const mode = modeRef.current;
      // Place radar center in the visible middle-right gap so its concentric sweeps stay visible around cards
      const cx =
        variant === 'banner'
          ? width * 0.78
          : width >= 900
            ? width * 0.56
            : width * 0.82;
      const cy = variant === 'banner' ? height * 0.52 : height * 0.44;
      const maxR =
        variant === 'banner'
          ? Math.min(width * 0.24, 210)
          : width >= 900
            ? Math.min(width * 0.34, 410)
            : 185;

      const accentRgb =
        mode === 'LOST'
          ? palette.LOST
          : mode === 'FOUND'
            ? palette.FOUND
            : palette.RETURNED;

      ctx.save();

      // Concentric radar rings
      [0.34, 0.64, 0.94].forEach((ratio, idx) => {
        ctx!.beginPath();
        ctx!.strokeStyle =
          variant === 'banner'
            ? idx === 1
              ? 'rgba(244, 196, 48, 0.22)'
              : 'rgba(255, 255, 255, 0.12)'
            : idx === 1
              ? `rgba(${accentRgb}, 0.16)`
              : 'rgba(20, 56, 184, 0.1)';
        ctx!.lineWidth = idx === 1 ? 1.4 : 1;
        if (idx === 1) ctx!.setLineDash([5, 8]);
        else ctx!.setLineDash([]);
        ctx!.arc(cx, cy, maxR * ratio, 0, Math.PI * 2);
        ctx!.stroke();
      });
      ctx.setLineDash([]);

      // Rotating radar sweep beam
      const angle = reducedMotion ? -0.55 : (time * 0.0005) % (Math.PI * 2);
      const beamSpan = 0.62;
      const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, maxR * 0.94);
      grad.addColorStop(
        0,
        variant === 'banner' ? 'rgba(244, 196, 48, 0.18)' : `rgba(${accentRgb}, 0.12)`
      );
      grad.addColorStop(1, `rgba(${accentRgb}, 0.0)`);

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR * 0.94, angle - beamSpan, angle);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(
        cx + Math.cos(angle) * maxR * 0.94,
        cy + Math.sin(angle) * maxR * 0.94
      );
      ctx.strokeStyle =
        variant === 'banner'
          ? 'rgba(244, 196, 48, 0.38)'
          : `rgba(${accentRgb}, 0.28)`;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Floating Question Mark (?) motifs with subtle expanding sonar waves
      const ptr = pointerRef.current;
      for (const m of marks) {
        if (width < 768 && m.nx > 0.12 && m.nx < 0.82 && variant === 'hero') {
          continue;
        }
        const baseX = m.nx * width;
        const baseY = m.ny * height;
        const floatY = reducedMotion ? 0 : Math.sin(time * 0.0014 + m.phase) * m.drift;
        const floatRot = reducedMotion
          ? m.tilt
          : m.tilt + Math.cos(time * 0.001 + m.phase) * 0.07;

        let dx = 0;
        let dy = 0;
        if (ptr.active && !reducedMotion) {
          const ox = ptr.x - baseX;
          const oy = ptr.y - baseY;
          const d = Math.hypot(ox, oy);
          if (d > 1 && d < 160) {
            dx = -(ox / d) * (1 - d / 160) * 8;
            dy = -(oy / d) * (1 - d / 160) * 8;
          }
        }

        const drawX = baseX + dx;
        const drawY = baseY + floatY + dy;
        const emphasized = mode === 'ALL' || mode === m.kind;
        const rgb = palette[m.kind];
        const pulse = reducedMotion
          ? 0.4
          : ((time * 0.0004 + m.phase / (Math.PI * 2)) % 1);

        // Soft sonar ripple around each question mark
        ctx.beginPath();
        ctx.arc(drawX, drawY, m.size * 0.45 + pulse * 18, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rgb}, ${(1 - pulse) * (emphasized ? 0.3 : 0.12)})`;
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // Draw crisp "?" glyph
        ctx.save();
        ctx.translate(drawX, drawY);
        ctx.rotate(floatRot);
        ctx.font = `800 ${m.size}px "Bricolage Grotesque", "Archivo", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = `rgba(${rgb}, ${
          variant === 'banner'
            ? emphasized
              ? 0.34
              : 0.18
            : emphasized
              ? 0.34
              : 0.16
        })`;
        ctx.fillText('?', 0, 1);
        ctx.restore();
      }

      ctx.restore();
    };

    const tick = (time: number) => {
      if (!isVisible || isHidden) {
        rafId = 0;
        return;
      }
      drawFrame(time);
      rafId = window.requestAnimationFrame(tick);
    };

    if (reducedMotion) {
      drawFrame(0);
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    const parent = canvas.parentElement;
    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        active: true,
      };
    };
    const handlePointerLeave = () => {
      pointerRef.current.active = false;
    };
    const handleVisibility = () => {
      isHidden = document.hidden;
      if (!isHidden && isVisible && !reducedMotion && !rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          isVisible = Boolean(entries[0]?.isIntersecting);
          if (isVisible && !isHidden && !reducedMotion && !rafId) {
            rafId = window.requestAnimationFrame(tick);
          }
        },
        { threshold: 0.05 }
      );
      observer.observe(canvas);
    }

    const handleResize = () => {
      resize();
      // In reduced-motion mode the canvas is drawn once, so redraw after its backing
      // dimensions change instead of leaving a blank canvas after a viewport resize.
      if (reducedMotion) drawFrame(0);
    };

    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibility);
    parent?.addEventListener('pointermove', handlePointerMove, { passive: true });
    parent?.addEventListener('pointerleave', handlePointerLeave);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
      parent?.removeEventListener('pointermove', handlePointerMove);
      parent?.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [variant]);

  return (
    <div
      className={variant === 'banner' ? 'cw-banner-radar' : 'cw-hero-radar'}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="cw-radar-canvas" />
    </div>
  );
};

export default CampusRadarCanvas;
