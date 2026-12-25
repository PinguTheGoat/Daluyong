import { useEffect, useRef } from 'react';
import type { RiskLevel } from '@shared/types';

interface AnimatedOceanHorizonProps {
  waveHeightM: number | null;
  riskLevel: RiskLevel;
}

const LEVEL_TINTS: Record<RiskLevel, { back: string; mid: string; front: string; crest: string }> = {
  normal: {
    back: 'rgba(14, 165, 233, 0.14)',
    mid: 'rgba(56, 189, 248, 0.18)',
    front: 'rgba(16, 185, 129, 0.14)',
    crest: 'rgba(125, 211, 252, 0.45)',
  },
  watch: {
    back: 'rgba(245, 158, 11, 0.13)',
    mid: 'rgba(56, 189, 248, 0.17)',
    front: 'rgba(245, 158, 11, 0.16)',
    crest: 'rgba(252, 211, 77, 0.42)',
  },
  advisory: {
    back: 'rgba(249, 115, 22, 0.16)',
    mid: 'rgba(56, 189, 248, 0.15)',
    front: 'rgba(249, 115, 22, 0.2)',
    crest: 'rgba(253, 186, 116, 0.48)',
  },
  danger: {
    back: 'rgba(239, 68, 68, 0.2)',
    mid: 'rgba(249, 115, 22, 0.17)',
    front: 'rgba(239, 68, 68, 0.22)',
    crest: 'rgba(252, 165, 165, 0.5)',
  },
};

export function AnimatedOceanHorizon({ waveHeightM, riskLevel }: AnimatedOceanHorizonProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tint = LEVEL_TINTS[riskLevel];
    const ampScale = Math.min(2.1, Math.max(0.85, (waveHeightM ?? 0.35) * 1.15));

    let rafId = 0;
    let phase = 0;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const drawWave = (
      width: number,
      height: number,
      baseY: number,
      amp: number,
      freq: number,
      shift: number,
      fill: string,
      stroke?: string
    ) => {
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 6) {
        const y =
          baseY +
          Math.sin(x * freq + shift) * amp +
          Math.cos(x * freq * 0.55 - shift * 0.7) * (amp * 0.45);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();

      if (stroke) {
        ctx.beginPath();
        for (let x = 0; x <= width; x += 6) {
          const y =
            baseY +
            Math.sin(x * freq + shift) * amp +
            Math.cos(x * freq * 0.55 - shift * 0.7) * (amp * 0.45);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    };

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      if (w > 0 && h > 0) {
        ctx.clearRect(0, 0, w, h);
        drawWave(w, h, h * 0.62, 10 * ampScale, 0.0085, phase * 0.7, tint.back);
        drawWave(w, h, h * 0.72, 12 * ampScale, 0.011, phase * 1.05 + 1.4, tint.mid, tint.crest);
        drawWave(w, h, h * 0.83, 8 * ampScale, 0.014, phase * 1.35 + 2.8, tint.front);
      }
      if (!prefersReduced) {
        phase += 0.018;
        rafId = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [waveHeightM, riskLevel]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
    />
  );
}
