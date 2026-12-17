import type { AutoSlicePlan, SpriteLayout } from "@/features/pixel-drive/types/sprite";

export const DEFAULT_FOLDERS = [
  "캐릭터",
  "몬스터",
  "이펙트",
  "아이템",
  "배경·타일",
  "미분류",
];

/**
 * PNG 파일 여부 엄격 검사
 */
export function isPngFile(file: File): boolean {
  const lowerName = file.name.toLowerCase();
  return file.type === "image/png" || lowerName.endsWith(".png");
}

/**
 * PNG 이미지 크기를 분석해 자동으로 단일 이미지 vs 애니메이션 분할을 결정합니다.
 * - n × n 정사각형: 분할 없이 그대로 단일 이미지로 등록
 * - 64 × 256 (세로 정수배): 64 × 64 크기 4프레임 세로 애니메이션으로 자동 분할
 * - 256 × 64 (가로 정수배): 64 × 64 크기 4프레임 가로 애니메이션으로 자동 분할
 * - 그 외 비정수배 직사각형: 원본 그대로 단일 이미지로 등록 (상세 뷰어에서 수동 분할 가능)
 */
export function analyzePngSprite(width: number, height: number): AutoSlicePlan {
  // 1. n × n 정사각형 → 그냥 그대로 올림
  if (width === height) {
    return {
      isAnimated: false,
      layout: "single",
      frameWidth: width,
      frameHeight: height,
      frameCount: 1,
      description: `${width}×${height} 정사각형 단일 이미지`,
    };
  }

  // 2. 세로로 긴 시트 (예: 64×256 → 64×64 4프레임)
  if (height > width && height % width === 0) {
    const count = height / width;
    if (count >= 2 && count <= 128) {
      return {
        isAnimated: true,
        layout: "vertical",
        frameWidth: width,
        frameHeight: width,
        frameCount: count,
        description: `${width}×${height} → ${width}×${width} ${count}프레임 자동 분할`,
      };
    }
  }

  // 3. 가로로 긴 시트 (예: 256×64 → 64×64 4프레임)
  if (width > height && width % height === 0) {
    const count = width / height;
    if (count >= 2 && count <= 128) {
      return {
        isAnimated: true,
        layout: "horizontal",
        frameWidth: height,
        frameHeight: height,
        frameCount: count,
        description: `${width}×${height} → ${height}×${height} ${count}프레임 자동 분할`,
      };
    }
  }

  // 4. 그 외 비율 → 원본 그대로 올림
  return {
    isAnimated: false,
    layout: "single",
    frameWidth: width,
    frameHeight: height,
    frameCount: 1,
    description: `${width}×${height} 단일 이미지`,
  };
}

export function getFrameSourceRect(
  imgWidth: number,
  imgHeight: number,
  frameWidth: number,
  frameHeight: number,
  layout: SpriteLayout,
  frameIndex: number
): { sx: number; sy: number; sw: number; sh: number } {
  const sw = Math.max(1, Math.min(imgWidth, frameWidth));
  const sh = Math.max(1, Math.min(imgHeight, frameHeight));

  if (layout === "single") {
    return { sx: 0, sy: 0, sw: imgWidth, sh: imgHeight };
  }
  if (layout === "vertical") {
    return { sx: 0, sy: frameIndex * sh, sw, sh };
  }
  if (layout === "horizontal") {
    return { sx: frameIndex * sw, sy: 0, sw, sh };
  }
  const cols = Math.max(1, Math.floor(imgWidth / sw));
  const col = frameIndex % cols;
  const row = Math.floor(frameIndex / cols);
  return { sx: col * sw, sy: row * sh, sw, sh };
}

export function computeFrameCount(
  imgWidth: number,
  imgHeight: number,
  frameWidth: number,
  frameHeight: number,
  layout: SpriteLayout
): number {
  if (layout === "single") return 1;
  const fw = Math.max(1, frameWidth);
  const fh = Math.max(1, frameHeight);
  if (layout === "vertical") {
    return Math.max(1, Math.min(128, Math.floor(imgHeight / fh)));
  }
  if (layout === "horizontal") {
    return Math.max(1, Math.min(128, Math.floor(imgWidth / fw)));
  }
  const cols = Math.max(1, Math.floor(imgWidth / fw));
  const rows = Math.max(1, Math.floor(imgHeight / fh));
  return Math.max(1, Math.min(128, cols * rows));
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("이미지를 불러오지 못했습니다."));
    img.src = src;
  });
}

export function stripPngExtension(filename: string): string {
  return filename.replace(/\.png$/i, "").trim() || "untitled";
}

/**
 * 자동 분할된 프레임을 가로 한 줄 스프라이트 시트(PNG)로 합쳐 저장합니다.
 * 결과 폭 = frameWidth × frameCount, 높이 = frameHeight
 */
export function exportSpriteStripPng(
  img: HTMLImageElement,
  frameWidth: number,
  frameHeight: number,
  layout: SpriteLayout,
  frameCount: number,
  filename: string
) {
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  const canvas = document.createElement("canvas");
  const sw = Math.max(1, Math.min(imgW, frameWidth));
  const sh = Math.max(1, Math.min(imgH, frameHeight));
  canvas.width = sw * frameCount;
  canvas.height = sh;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < frameCount; i++) {
    const rect = getFrameSourceRect(imgW, imgH, frameWidth, frameHeight, layout, i);
    ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, i * sw, 0, sw, sh);
  }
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

export function exportSingleFramePng(
  img: HTMLImageElement,
  frameWidth: number,
  frameHeight: number,
  layout: SpriteLayout,
  frameIndex: number,
  filename: string
) {
  const rect = getFrameSourceRect(
    img.naturalWidth || img.width,
    img.naturalHeight || img.height,
    frameWidth,
    frameHeight,
    layout,
    frameIndex
  );
  const canvas = document.createElement("canvas");
  canvas.width = rect.sw;
  canvas.height = rect.sh;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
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
