"use client";

import { useEffect, useRef } from "react";
import type { SpriteLayout } from "@/features/pixel-drive/types/sprite";
import { getFrameSourceRect, loadImageElement } from "@/features/pixel-drive/lib/sprite-analyzer";

interface SpritePlayerCanvasProps {
  src: string;
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  layout: SpriteLayout;
  fps: number;
  playing: boolean;
  forcedFrameIndex?: number | null;
  onFrameChange?: (frameIndex: number) => void;
  className?: string;
}

export default function SpritePlayerCanvas({
  src,
  frameWidth,
  frameHeight,
  frameCount,
  layout,
  fps,
  playing,
  forcedFrameIndex = null,
  onFrameChange,
  className = "pixelated h-full w-full object-contain",
}: SpritePlayerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const frameIdxRef = useRef(0);
  const onFrameChangeRef = useRef(onFrameChange);
  onFrameChangeRef.current = onFrameChange;

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    let lastTime = 0;

    const total = Math.max(1, frameCount);
    const interval = 1000 / Math.max(1, fps);

    const drawFrame = (img: HTMLImageElement, idx: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const safeIdx = ((idx % total) + total) % total;
      const rect = getFrameSourceRect(
        img.naturalWidth || img.width,
        img.naturalHeight || img.height,
        frameWidth,
        frameHeight,
        layout,
        safeIdx
      );
      if (canvas.width !== rect.sw || canvas.height !== rect.sh) {
        canvas.width = rect.sw;
        canvas.height = rect.sh;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(
        img,
        rect.sx,
        rect.sy,
        rect.sw,
        rect.sh,
        0,
        0,
        rect.sw,
        rect.sh
      );
    };

    const startLoop = (img: HTMLImageElement) => {
      if (cancelled) return;
      if (forcedFrameIndex !== null && forcedFrameIndex !== undefined) {
        frameIdxRef.current = forcedFrameIndex % total;
        drawFrame(img, frameIdxRef.current);
        return;
      }

      drawFrame(img, frameIdxRef.current);

      if (!playing || total <= 1 || layout === "single") {
        return;
      }

      const tick = (now: number) => {
        if (cancelled) return;
        if (now - lastTime >= interval) {
          lastTime = now;
          frameIdxRef.current = (frameIdxRef.current + 1) % total;
          drawFrame(img, frameIdxRef.current);
          onFrameChangeRef.current?.(frameIdxRef.current);
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    };

    if (imgRef.current && imgRef.current.dataset.src === src) {
      startLoop(imgRef.current);
    } else {
      loadImageElement(src)
        .then((img) => {
          img.dataset.src = src;
          imgRef.current = img;
          startLoop(img);
        })
        .catch(() => {
          // 이미지 로드 실패 시 조용히 무시
        });
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [src, frameWidth, frameHeight, frameCount, layout, fps, playing, forcedFrameIndex]);

  return <canvas ref={canvasRef} className={className} />;
}
