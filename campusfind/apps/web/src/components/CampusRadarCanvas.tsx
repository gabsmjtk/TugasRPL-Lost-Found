import React, { useEffect, useRef } from 'react';

export type CampusRadarMode = 'ALL' | 'LOST' | 'FOUND' | 'RETURNED';

interface CampusRadarCanvasProps {
  activeMode?: CampusRadarMode;
}

interface SignalPin {
  kind: 'LOST' | 'FOUND' | 'RETURNED';
  nx: number;
  ny: number;
  phase: number;
  radius: number;
}

const PINS: SignalPin[] = [
  { kind: 'LOST', nx: 0.61, ny: 0.22, phase: 0.2, radius: 5.5 },
  { kind: 'FOUND', nx: 0.89, ny: 0.34, phase: 1.8, radius: 5.5 },
  { kind: 'RETURNED', nx: 0.72, ny: 0.84, phase: 3.1, radius: 5 },
  { kind: 'LOST', nx: 0.93, ny: 0.72, phase: 4.4, radius: 4.5 },
  { kind: 'FOUND', nx: 0.56, ny: 0.76, phase: 5.2, radius: 4.5 },
  { kind: 'RETURNED', nx: 0.82, ny: 0.14, phase: 2.5, radius: 4.5 },
];

const MODE_RGB: Record<'LOST' | 'FOUND' | 'RETURNED', string> = {
  LOST: '232, 78, 27',
  FOUND: '13, 138, 101',
  RETURNED: '20, 56, 184',
};

const CampusRadarCanvas: React.FC<CampusRadarCanvasProps> = ({ activeMode = 'ALL' }) => {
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
    let height = 620;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let rafId = 0;
    let isVisible = true;
    let isHidden = document.hidden;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, rect.width || window.innerWidth || 1280);
      height = Math.max(360, rect.height || 620);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const drawFrame = (time: number) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      const mode = modeRef.current;
      const cx = width >= 900 ? width * 0.74 : width * 0.5;
      const cy = width >= 900 ? height * 0.48 : height * 0.74;
      const maxR = width >= 900 ? Math.min(width * 0.3, 360) : 175;
      const accentRgb =
        mode === 'LOST'
          ? MODE_RGB.LOST
          : mode === 'FOUND'
            ? MODE_RGB.FOUND
            : MODE_RGB.RETURNED;

      // Concentric wayfinding radar rings
      ctx.save();
      [0.36, 0.64, 0.92].forEach((ratio, idx) => {
        ctx!.beginPath();
        ctx!.strokeStyle =
          idx === 1
            ? `rgba(${accentRgb}, 0.16)`
            : 'rgba(20, 56, 184, 0.10)';
        ctx!.lineWidth = idx === 1 ? 1.4 : 1;
        if (idx === 1) ctx!.setLineDash([5, 7]);
        else ctx!.setLineDash([]);
        ctx!.arc(cx, cy, maxR * ratio, 0, Math.PI * 2);
        ctx!.stroke();
      });
      ctx.setLineDash([]);

      // Subtle crosshair axes
      ctx.strokeStyle = 'rgba(20, 56, 184, 0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - maxR, cy);
      ctx.lineTo(cx + maxR, cy);
      ctx.moveTo(cx, cy - maxR);
      ctx.lineTo(cx, cy + maxR);
      ctx.stroke();

      // Rotating radar sweep beam
      const angle = reducedMotion ? -0.6 : (time * 0.00055) % (Math.PI * 2);
      const beamSpan = 0.65;
      const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, maxR * 0.92);
      grad.addColorStop(0, `rgba(${accentRgb}, 0.14)`);
      grad.addColorStop(1, `rgba(${accentRgb}, 0.01)`);

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR * 0.92, angle - beamSpan, angle);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Leading sweep ray
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * maxR * 0.92, cy + Math.sin(angle) * maxR * 0.92);
      ctx.strokeStyle = `rgba(${accentRgb}, 0.34)`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Campus location pins with soft expanding sonar ping
      const ptr = pointerRef.current;
      for (const pin of PINS) {
        const px = pin.nx * width;
        const py = pin.ny * height;
        if (width < 768 && px < width * 0.15) continue;

        const emphasized = mode === 'ALL' || mode === pin.kind;
        const rgb = MODE_RGB[pin.kind];
        const pulse = reducedMotion
          ? 0.45
          : ((time * 0.00045 + pin.phase / (Math.PI * 2)) % 1);

        let dx = 0;
        let dy = 0;
        if (ptr.active && !reducedMotion) {
          const ox = ptr.x - px;
          const oy = ptr.y - py;
          const d = Math.hypot(ox, oy);
          if (d > 1 && d < 140) {
            dx = (ox / d) * (1 - d / 140) * 5;
            dy = (oy / d) * (1 - d / 140) * 5;
          }
        }

        const drawX = px + dx;
        const drawY = py + dy;

        // Expanding ping ring
        ctx.beginPath();
        ctx.arc(drawX, drawY, pin.radius + pulse * 22, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rgb}, ${(1 - pulse) * (emphasized ? 0.42 : 0.16)})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Pin core
        ctx.beginPath();
        ctx.arc(drawX, drawY, pin.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${emphasized ? 0.92 : 0.36})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(drawX, drawY, pin.radius * 0.42, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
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

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibility);
    parent?.addEventListener('pointermove', handlePointerMove, { passive: true });
    parent?.addEventListener('pointerleave', handlePointerLeave);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      parent?.removeEventListener('pointermove', handlePointerMove);
      parent?.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, []);

  return (
    <div className="cw-hero-radar" aria-hidden="true">
      <canvas ref={canvasRef} className="cw-radar-canvas" />
    </div>
  );
};

export default CampusRadarCanvas;
