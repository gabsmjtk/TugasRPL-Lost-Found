import React, { useEffect, useRef } from 'react';

export type GravityRainMode = 'ALL' | 'LOST' | 'FOUND' | 'RETURNED';

interface GravityRainCanvasProps {
  activeMode?: GravityRainMode;
}

interface DropParticle {
  kind: 'blue' | 'red' | 'clear';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  orbitRadius: number;
  orbitAngle: number;
  orbitSpeed: number;
}

const GravityRainCanvas: React.FC<GravityRainCanvasProps> = ({ activeMode = 'ALL' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef<GravityRainMode>(activeMode);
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

    let width = 1200;
    let height = 640;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let rafId = 0;
    let isVisible = true;
    let isHidden = document.hidden;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, rect.width || window.innerWidth || 1200);
      height = Math.max(360, rect.height || 640);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const particles: DropParticle[] = [];
    const total = width < 768 ? 24 : 46;

    for (let i = 0; i < total; i++) {
      const mod = i % 3;
      const kind: DropParticle['kind'] =
        mod === 0 ? 'blue' : mod === 1 ? 'red' : 'clear';
      particles.push({
        kind,
        x: Math.random() * width,
        y: Math.random() * height,
        vx: kind === 'red' ? 0.25 + Math.random() * 0.35 : (Math.random() - 0.5) * 0.14,
        vy: kind === 'blue' ? -(0.45 + Math.random() * 0.65) : 0.38 + Math.random() * 0.55,
        size: kind === 'clear' ? 1.8 + Math.random() * 2.2 : 1.5 + Math.random() * 1.8,
        alpha: 0.28 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        orbitRadius: 90 + Math.random() * 170,
        orbitAngle: Math.random() * Math.PI * 2,
        orbitSpeed: (0.0022 + Math.random() * 0.0032) * (i % 2 === 0 ? 1 : -1),
      });
    }

    const drawFrame = (time: number) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      const mode = modeRef.current;
      const orbitCx = width * 0.74;
      const orbitCy = height * 0.48;
      const ptr = pointerRef.current;

      // Soft concentric pond ripples & orbital rings on desktop right focal area
      if (width >= 768) {
        const ripplePulse = reducedMotion ? 0 : Math.sin(time * 0.0014) * 6;
        ctx.save();
        ctx.strokeStyle = 'rgba(106, 167, 255, 0.14)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(orbitCx, height * 0.84, 175 + ripplePulse, 22 + ripplePulse * 0.14, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(231, 232, 226, 0.09)';
        ctx.beginPath();
        ctx.ellipse(orbitCx, height * 0.84, 118 - ripplePulse * 0.6, 14, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([3, 7]);
        ctx.strokeStyle = 'rgba(231, 232, 226, 0.11)';
        ctx.beginPath();
        ctx.ellipse(orbitCx, orbitCy, 220, 146, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      for (const p of particles) {
        const emphasized =
          mode === 'ALL' ||
          (mode === 'FOUND' && p.kind === 'blue') ||
          (mode === 'LOST' && p.kind === 'red') ||
          (mode === 'RETURNED' && p.kind === 'clear');

        const alphaScale = emphasized ? 1 : 0.35;

        if (!reducedMotion) {
          if (p.kind === 'blue') {
            // Blue rain rises gently upward
            p.y += p.vy * (emphasized ? 1.15 : 0.75);
            p.x += Math.sin(time * 0.001 + p.phase) * 0.22;
            if (p.y < -20) {
              p.y = height + 16;
              p.x = Math.random() * width;
            }
          } else if (p.kind === 'red') {
            // Red rain bends along soft curved wind paths
            p.y += p.vy * (emphasized ? 1.1 : 0.75);
            p.x += Math.cos(time * 0.0012 + p.phase) * 0.65 + p.vx;
            if (p.y > height + 20 || p.x > width + 24) {
              p.y = -14;
              p.x = Math.random() * width * 0.85;
            }
          } else {
            // Clear rain orbits calmly around the right focal bloom
            p.orbitAngle += p.orbitSpeed * (emphasized ? 1.35 : 0.8);
            p.x = orbitCx + Math.cos(p.orbitAngle) * p.orbitRadius;
            p.y = orbitCy + Math.sin(p.orbitAngle) * (p.orbitRadius * 0.64);
          }

          // Subtle cursor gravity deflection
          if (ptr.active && p.kind !== 'clear') {
            const dx = p.x - ptr.x;
            const dy = p.y - ptr.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > 1 && distSq < 18000) {
              const force = (1 - Math.sqrt(distSq) / 135) * 0.85;
              p.x += (dx / Math.sqrt(distSq)) * force;
              p.y += (dy / Math.sqrt(distSq)) * force;
            }
          }
        }

        const drawAlpha = Math.min(0.9, p.alpha * alphaScale);

        if (p.kind === 'blue') {
          ctx.strokeStyle = `rgba(106, 167, 255, ${drawAlpha})`;
          ctx.lineWidth = 1.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x, p.y + 11 + p.size * 2.5);
          ctx.stroke();

          ctx.fillStyle = `rgba(167, 204, 255, ${drawAlpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.85, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'red') {
          ctx.strokeStyle = `rgba(255, 107, 107, ${drawAlpha})`;
          ctx.lineWidth = 1.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.quadraticCurveTo(p.x - 5, p.y - 6, p.x - 10, p.y - 11);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 148, 148, ${drawAlpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.9, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(231, 232, 226, ${drawAlpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(231, 232, 226, ${drawAlpha * 0.35})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size + 3.2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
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
    <div className="grg-hero-atmosphere" aria-hidden="true">
      <canvas ref={canvasRef} className="grg-rain-canvas" />
    </div>
  );
};

export default GravityRainCanvas;
