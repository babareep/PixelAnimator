import type { SpriteDetection, SpriteLayout } from "@/types/sprite";

export const DEFAULT_FOLDERS = [
  "캐릭터",
  "몬스터",
  "이펙트",
  "아이템",
  "배경·타일",
  "미분류",
];

/**
 * 업로드된 도트 이미지의 가로/세로 비율을 분석해
 * 여러 프레임이 합쳐진 스프라이트 시트인지 자동 판별합니다.
 * - 64x256 -> 세로 4프레임 (64x64)
 * - 256x64 -> 가로 4프레임 (64x64)
 * - 32x192 -> 세로 6프레임 (32x32)
 * - 128x64 -> 가로 2프레임 (64x64)
 */
export function detectSpriteSheet(
  width: number,
  height: number
): SpriteDetection {
  // 세로로 긴 시트 (예: 64x256 -> 64x64 x 4)
  if (height > width && height % width === 0) {
    const count = height / width;
    if (count >= 2 && count <= 128) {
      return {
        isLikelySheet: true,
        suggestedLayout: "vertical",
        suggestedFrameWidth: width,
        suggestedFrameHeight: width,
        suggestedFrameCount: count,
        suggestedCols: 1,
        suggestedRows: count,
        reason: `${width}×${height} 세로 시트로 감지됨 → ${width}×${width} 크기 ${count}프레임`,
      };
    }
  }

  // 가로로 긴 시트 (예: 256x64 -> 64x64 x 4)
  if (width > height && width % height === 0) {
    const count = width / height;
    if (count >= 2 && count <= 128) {
      return {
        isLikelySheet: true,
        suggestedLayout: "horizontal",
        suggestedFrameWidth: height,
        suggestedFrameHeight: height,
        suggestedFrameCount: count,
        suggestedCols: count,
        suggestedRows: 1,
        reason: `${width}×${height} 가로 시트로 감지됨 → ${height}×${height} 크기 ${count}프레임`,
      };
    }
  }

  // 비정사각 스트립이지만 비율이 딱 떨어지는 경우 (예: 48x192의 1/4 등 이외, 2배 이상 길면 힌트 제공)
  if (height >= width * 2) {
    const approxRows = Math.round(height / width);
    if (approxRows >= 2 && height % approxRows === 0) {
      const fh = height / approxRows;
      return {
        isLikelySheet: true,
        suggestedLayout: "vertical",
        suggestedFrameWidth: width,
        suggestedFrameHeight: fh,
        suggestedFrameCount: approxRows,
        suggestedCols: 1,
        suggestedRows: approxRows,
        reason: `${width}×${height} 세로 시트 추정 → ${width}×${fh} 크기 ${approxRows}프레임`,
      };
    }
  }

  if (width >= height * 2) {
    const approxCols = Math.round(width / height);
    if (approxCols >= 2 && width % approxCols === 0) {
      const fw = width / approxCols;
      return {
        isLikelySheet: true,
        suggestedLayout: "horizontal",
        suggestedFrameWidth: fw,
        suggestedFrameHeight: height,
        suggestedFrameCount: approxCols,
        suggestedCols: approxCols,
        suggestedRows: 1,
        reason: `${width}×${height} 가로 시트 추정 → ${fw}×${height} 크기 ${approxCols}프레임`,
      };
    }
  }

  return {
    isLikelySheet: false,
    suggestedLayout: "single",
    suggestedFrameWidth: width,
    suggestedFrameHeight: height,
    suggestedFrameCount: 1,
    suggestedCols: 1,
    suggestedRows: 1,
    reason: `${width}×${height} 단일 도트 이미지로 감지됨 (원하면 직접 격자 분할 가능)`,
  };
}

/**
 * 이미지와 분할 설정에 따라 특정 프레임 인덱스(0-based)의 소스 사각형 좌표를 계산합니다.
 */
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
  // grid (좌→우, 위→아래)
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

export function stripFileExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, "").trim() || "새 도트 이미지";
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
