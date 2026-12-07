import type { AutoSliceResult } from "@/types/sprite";

export const DEFAULT_PALETTE = [
  "#000000", "#1d2b53", "#7e2553", "#008751",
  "#ab5236", "#5f574f", "#c2c3c7", "#fff1e8",
  "#ff004d", "#ffa300", "#ffec27", "#00e436",
  "#29adff", "#83769c", "#ff77a8", "#ffccaa",
  "#2a2f4f", "#917fb3", "#e5beec", "#fde2f3",
  "#38b6ff", "#4cc9f0", "#7209b7", "#f72585",
];

export function createFrameCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}

export function cloneFrameCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const c = createFrameCanvas(source.width, source.height);
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, 0, 0);
  }
  return c;
}

export function getCtx(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("2D 컨텍스트를 생성할 수 없습니다.");
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

/**
 * 이미지 크기를 분석하여 스프라이트 시트 프레임 크기를 자동 감지합니다.
 * 예: 64x256 -> 64x64 4프레임 (세로 시트)
 * 예: 256x64 -> 64x64 4프레임 (가로 시트)
 */
export function detectAutoFrameSize(
  imgWidth: number,
  imgHeight: number
): { fw: number; fh: number; autoDetected: boolean; count: number } {
  if (imgHeight > imgWidth && imgHeight % imgWidth === 0) {
    const count = imgHeight / imgWidth;
    if (count >= 2 && count <= 128) {
      return { fw: imgWidth, fh: imgWidth, autoDetected: true, count };
    }
  }
  if (imgWidth > imgHeight && imgWidth % imgHeight === 0) {
    const count = imgWidth / imgHeight;
    if (count >= 2 && count <= 128) {
      return { fw: imgHeight, fh: imgHeight, autoDetected: true, count };
    }
  }
  return { fw: imgWidth, fh: imgHeight, autoDetected: false, count: 1 };
}

export function sliceImageToFrames(
  img: HTMLImageElement,
  fw: number,
  fh: number
): HTMLCanvasElement[] {
  const safeFw = Math.max(1, Math.min(512, Math.floor(fw)));
  const safeFh = Math.max(1, Math.min(512, Math.floor(fh)));
  const list: HTMLCanvasElement[] = [];

  for (let y = 0; y + safeFh <= img.height; y += safeFh) {
    for (let x = 0; x + safeFw <= img.width; x += safeFw) {
      const c = createFrameCanvas(safeFw, safeFh);
      const ctx = getCtx(c);
      ctx.drawImage(img, x, y, safeFw, safeFh, 0, 0, safeFw, safeFh);
      list.push(c);
      if (list.length >= 128) return list;
    }
  }

  if (list.length === 0) {
    const c = createFrameCanvas(safeFw, safeFh);
    const ctx = getCtx(c);
    ctx.drawImage(img, 0, 0, safeFw, safeFh);
    list.push(c);
  }
  return list;
}

export function autoSliceImage(img: HTMLImageElement): AutoSliceResult {
  const { fw, fh, autoDetected } = detectAutoFrameSize(img.width, img.height);
  const frames = sliceImageToFrames(img, fw, fh);
  const summary = autoDetected
    ? `${img.width}×${img.height} 시트 감지 → ${fw}×${fh} ${frames.length}프레임으로 자동 변환`
    : `${img.width}×${img.height} 이미지 불러옴 (우측에서 프레임 크기를 지정해 재분할 가능)`;

  return {
    frameWidth: fw,
    frameHeight: fh,
    frames,
    autoDetected,
    summary,
  };
}

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("이미지를 불러오지 못했습니다."));
    img.src = url;
  });
}

export function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`'${file.name}' 파일을 읽을 수 없습니다.`));
    };
    img.src = objectUrl;
  });
}

export function buildSpriteSheet(
  frames: HTMLCanvasElement[],
  fw: number,
  fh: number,
  orientation: "vertical" | "horizontal"
): HTMLCanvasElement {
  const count = Math.max(1, frames.length);
  const c = createFrameCanvas(
    orientation === "vertical" ? fw : fw * count,
    orientation === "vertical" ? fh * count : fh
  );
  const ctx = getCtx(c);
  frames.forEach((f, idx) => {
    ctx.drawImage(
      f,
      orientation === "vertical" ? 0 : idx * fw,
      orientation === "vertical" ? idx * fh : 0
    );
  });
  return c;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error("PNG 변환에 실패했습니다."));
      else resolve(blob);
    }, "image/png");
  });
}

export function downloadCanvasPng(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}

export function drawPixelBrush(
  canvas: HTMLCanvasElement,
  x: number,
  y: number,
  size: number,
  color: string,
  eraser: boolean
) {
  const ctx = getCtx(canvas);
  const half = Math.floor((size - 1) / 2);
  const startX = x - half;
  const startY = y - half;
  if (eraser) {
    ctx.clearRect(startX, startY, size, size);
  } else {
    ctx.fillStyle = color;
    ctx.fillRect(startX, startY, size, size);
  }
}

export function drawPixelLine(
  canvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  color: string,
  eraser: boolean
) {
  let cx = x0;
  let cy = y0;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;

  for (;;) {
    drawPixelBrush(canvas, cx, cy, size, color, eraser);
    if (cx === x1 && cy === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      cx += sx;
    }
    if (e2 <= dx) {
      err += dx;
      cy += sy;
    }
  }
}

export function drawPixelRect(
  canvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  color: string
) {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  drawPixelLine(canvas, minX, minY, maxX, minY, size, color, false);
  drawPixelLine(canvas, minX, maxY, maxX, maxY, size, color, false);
  drawPixelLine(canvas, minX, minY, minX, maxY, size, color, false);
  drawPixelLine(canvas, maxX, minY, maxX, maxY, size, color, false);
}

export function floodFill(
  canvas: HTMLCanvasElement,
  startX: number,
  startY: number,
  hexColor: string
) {
  const w = canvas.width;
  const h = canvas.height;
  if (startX < 0 || startY < 0 || startX >= w || startY >= h) return;

  const ctx = getCtx(canvas);
  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;

  const r = parseInt(hexColor.slice(1, 3), 16);
  const g = parseInt(hexColor.slice(3, 5), 16);
  const b = parseInt(hexColor.slice(5, 7), 16);
  const a = 255;

  const idx = (x: number, y: number) => (y * w + x) * 4;
  const s = idx(startX, startY);
  const tr = data[s];
  const tg = data[s + 1];
  const tb = data[s + 2];
  const ta = data[s + 3];

  if (tr === r && tg === g && tb === b && ta === a) return;

  const stack: [number, number][] = [[startX, startY]];
  while (stack.length > 0) {
    const [px, py] = stack.pop()!;
    if (px < 0 || py < 0 || px >= w || py >= h) continue;
    const i = idx(px, py);
    if (
      data[i] !== tr ||
      data[i + 1] !== tg ||
      data[i + 2] !== tb ||
      data[i + 3] !== ta
    ) {
      continue;
    }
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = a;
    stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
  }
  ctx.putImageData(img, 0, 0);
}

export function flipFrame(
  canvas: HTMLCanvasElement,
  axis: "horizontal" | "vertical"
) {
  const tmp = createFrameCanvas(canvas.width, canvas.height);
  const tctx = getCtx(tmp);
  if (axis === "horizontal") {
    tctx.scale(-1, 1);
    tctx.drawImage(canvas, -canvas.width, 0);
  } else {
    tctx.scale(1, -1);
    tctx.drawImage(canvas, 0, -canvas.height);
  }
  const ctx = getCtx(canvas);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(tmp, 0, 0);
}

/**
 * 처음 접속했을 때 바로 움직이는 도트 캐릭터를 체험할 수 있는 32x32 4프레임 기본 슬라임/고양이 캐릭터
 */
export function createStarterSlimeFrames(): {
  fw: number;
  fh: number;
  frames: HTMLCanvasElement[];
} {
  const fw = 32;
  const fh = 32;
  const bounceOffsets = [0, -2, -3, -1];
  const squashX = [0, -1, -1, 1];
  const frames = bounceOffsets.map((dy, i) => {
    const c = createFrameCanvas(fw, fh);
    const ctx = getCtx(c);
    const sx = squashX[i];

    // 그림자
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.fillRect(9 - sx, 27, 14 + sx * 2, 2);

    // 몸통 외곽
    ctx.fillStyle = "#1d2b53";
    ctx.fillRect(8 - sx, 13 + dy, 16 + sx * 2, 13);
    ctx.fillRect(10 - sx, 11 + dy, 12 + sx * 2, 2);
    ctx.fillRect(7 - sx, 16 + dy, 18 + sx * 2, 9);

    // 몸통 내부
    ctx.fillStyle = "#29adff";
    ctx.fillRect(9 - sx, 13 + dy, 14 + sx * 2, 12);
    ctx.fillRect(11 - sx, 12 + dy, 10 + sx * 2, 1);
    ctx.fillRect(8 - sx, 16 + dy, 16 + sx * 2, 8);

    // 하이라이트
    ctx.fillStyle = "#c2f0ff";
    ctx.fillRect(11 - sx, 14 + dy, 4, 2);
    ctx.fillRect(10 - sx, 16 + dy, 2, 2);

    // 귀/안테나 포인트
    ctx.fillStyle = "#ffec27";
    ctx.fillRect(15, 8 + dy, 2, 3);
    ctx.fillRect(14, 7 + dy, 4, 2);

    // 눈
    ctx.fillStyle = "#1d2b53";
    const eyeY = i === 2 ? 19 + dy : 18 + dy;
    ctx.fillRect(12, eyeY, 2, i === 2 ? 1 : 3);
    ctx.fillRect(18, eyeY, 2, i === 2 ? 1 : 3);

    // 볼터치
    ctx.fillStyle = "#ff77a8";
    ctx.fillRect(10, 21 + dy, 2, 1);
    ctx.fillRect(20, 21 + dy, 2, 1);

    return c;
  });

  return { fw, fh, frames };
}
