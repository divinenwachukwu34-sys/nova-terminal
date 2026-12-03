import { useEffect, useRef } from 'react';
import type { ChartHandle } from './ChartCanvas';
import type { Drawing, DrawingPoint } from '../types';
import type { ActiveTool } from '../stores/chartStore';
import { useDrawingStore } from '../stores/chartStore';
import { formatPrice } from '../lib/utils';

interface DrawingOverlayProps {
  symbol: string;
  handle: ChartHandle | null;
  precision: number;
  tool: ActiveTool;
  color: string;
}

interface PreviewState {
  start: DrawingPoint;
  current: DrawingPoint;
}

const EMPTY_DRAWINGS: Drawing[] = [];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const value = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return `rgba(139,92,246,${alpha})`;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function DrawingOverlay({ symbol, handle, precision, tool, color }: DrawingOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<PreviewState | null>(null);
  const drawings = useDrawingStore((state) => state.drawings[symbol] ?? EMPTY_DRAWINGS);
  const add = useDrawingStore((state) => state.add);
  const drawingsRef = useRef(drawings);
  drawingsRef.current = drawings;
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const colorRef = useRef(color);
  colorRef.current = color;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !handle) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let frame = 0;

    const xFor = (time: number): number | null => {
      try {
        return handle.chart.timeScale().timeToCoordinate(time as never);
      } catch {
        return null;
      }
    };
    const yFor = (price: number): number | null => {
      try {
        return handle.series.priceToCoordinate(price);
      } catch {
        return null;
      }
    };

    const drawSegment = (
      a: DrawingPoint,
      b: DrawingPoint,
      stroke: string,
      dash: number[] = [],
      width = 1.2,
    ) => {
      const x1 = xFor(a.time);
      const y1 = yFor(a.price);
      const x2 = xFor(b.time);
      const y2 = yFor(b.price);
      if (x1 === null || y1 === null || x2 === null || y2 === null) return;
      ctx.save();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    };

    const render = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const list = drawingsRef.current;
      for (const drawing of list) {
        const stroke = drawing.color || colorRef.current;
        drawOne(ctx, drawing, stroke, xFor, yFor, precision);
      }

      const preview = previewRef.current;
      const active = toolRef.current;
      if (preview && active && active !== 'select') {
        const draft: Drawing = {
          id: 'preview',
          symbol,
          type: active,
          color: colorRef.current,
          points: [preview.start, preview.current],
        };
        ctx.save();
        ctx.globalAlpha = 0.85;
        drawOne(ctx, draft, colorRef.current, xFor, yFor, precision);
        ctx.restore();
      }
      frame = requestAnimationFrame(render);
    };

    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  }, [handle, symbol, precision]);

  const toPoint = (event: React.PointerEvent<HTMLCanvasElement>): DrawingPoint | null => {
    if (!handle) return null;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    let time: number | null = null;
    let price: number | null = null;
    try {
      time = handle.chart.timeScale().coordinateToTime(x) as number | null;
      price = handle.series.coordinateToPrice(y);
    } catch {
      return null;
    }
    if (time === null || price === null) return null;
    return { time: Number(time), price };
  };

  const active = tool === 'trend' || tool === 'horizontal' || tool === 'vertical' || tool === 'rectangle' || tool === 'fib' || tool === 'text' || tool === 'price';

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 z-10 h-full w-full"
      style={{ pointerEvents: active ? 'auto' : 'none', cursor: active ? 'crosshair' : 'default' }}
      onPointerDown={(event) => {
        if (!active) return;
        const point = toPoint(event);
        if (!point) return;
        if (tool === 'text') {
          const text = window.prompt('Annotation text');
          if (text?.trim()) {
            add({
              id: `draw_${Date.now()}`,
              symbol,
              type: 'text',
              color,
              points: [point],
              text: text.trim(),
            });
          }
          return;
        }
        previewRef.current = { start: point, current: point };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!previewRef.current) return;
        const point = toPoint(event);
        if (point) previewRef.current = { ...previewRef.current, current: point };
      }}
      onPointerUp={(event) => {
        const preview = previewRef.current;
        previewRef.current = null;
        if (!preview || !tool || tool === 'select' || tool === 'text') return;
        const point = toPoint(event) ?? preview.current;
        const { start } = preview;
        const moved =
          Math.abs(point.price - start.price) > 0 ||
          Math.abs(point.time - start.time) > 0;
        if (!moved) return;
        add({
          id: `draw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          symbol,
          type: tool,
          color,
          points: [start, point],
        });
      }}
      onPointerCancel={() => {
        previewRef.current = null;
      }}
    />
  );
}

function drawOne(
  ctx: CanvasRenderingContext2D,
  drawing: Drawing,
  stroke: string,
  xFor: (time: number) => number | null,
  yFor: (price: number) => number | null,
  precision: number,
) {
  const [a, b] = drawing.points;
  if (!a) return;
  const x1 = xFor(a.time);
  const y1 = yFor(a.price);
  if (x1 === null || y1 === null) return;

  if (drawing.type === 'horizontal' || drawing.type === 'price') {
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.setLineDash(drawing.type === 'price' ? [4, 4] : []);
    ctx.beginPath();
    ctx.moveTo(0, y1);
    ctx.lineTo(ctx.canvas.width, y1);
    ctx.stroke();
    ctx.restore();
    if (drawing.type === 'price') {
      const label = formatPrice(a.price, precision);
      ctx.save();
      ctx.font = '10px "JetBrains Mono", monospace';
      const padding = 4;
      const width = ctx.measureText(label).width + padding * 2;
      ctx.fillStyle = stroke;
      ctx.fillRect(14, y1 - 8, width, 16);
      ctx.fillStyle = '#0b0d12';
      ctx.fillText(label, 14 + padding, y1 + 3.5);
      ctx.restore();
    }
    return;
  }

  if (drawing.type === 'vertical') {
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x1, 0);
    ctx.lineTo(x1, ctx.canvas.height);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (drawing.type === 'text') {
    ctx.save();
    ctx.fillStyle = stroke;
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.fillText(drawing.text ?? 'Annotation', x1 + 4, y1 - 4);
    ctx.beginPath();
    ctx.arc(x1, y1, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (!b) return;
  const x2 = xFor(b.time);
  const y2 = yFor(b.price);
  if (x2 === null || y2 === null) return;

  if (drawing.type === 'trend') {
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    for (const [x, y] of [[x1, y1], [x2, y2]]) {
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = stroke;
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (drawing.type === 'rectangle') {
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.fillStyle = hexToRgba(stroke, 0.08);
    const left = Math.min(x1, x2);
    const top = Math.min(y1, y2);
    const width = Math.abs(x2 - x1);
    const height = Math.abs(y2 - y1);
    ctx.fillRect(left, top, width, height);
    ctx.strokeRect(left, top, width, height);
    ctx.restore();
    return;
  }

  if (drawing.type === 'fib') {
    const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
    const left = Math.min(x1, x2);
    const right = Math.max(x1, x2);
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.font = '9px "JetBrains Mono", monospace';
    for (const level of levels) {
      const y = y1 + (y2 - y1) * level;
      ctx.globalAlpha = 0.9;
      ctx.setLineDash(level === 0 || level === 1 ? [] : [3, 3]);
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = stroke;
      ctx.globalAlpha = 0.75;
      ctx.fillText(`${(level * 100).toFixed(1)}%`, right + 4, y + 3);
    }
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }
}
