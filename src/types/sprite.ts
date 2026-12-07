export type ToolType = "pen" | "eraser" | "fill" | "pick" | "line" | "rect";

export type PreviewBg = "checker" | "dark" | "light" | "green";

export interface SpriteProject {
  id: string;
  user_id: string | null;
  author_name: string;
  title: string;
  frame_width: number;
  frame_height: number;
  frame_count: number;
  fps: number;
  sheet_path: string;
  sheet_url: string;
  is_public: boolean;
  created_at: string;
  updated_at: string;
  sprite_likes?: { count: number }[];
}

export interface AutoSliceResult {
  frameWidth: number;
  frameHeight: number;
  frames: HTMLCanvasElement[];
  autoDetected: boolean;
  summary: string;
}
