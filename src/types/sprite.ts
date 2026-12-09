export type SpriteLayout = "single" | "vertical" | "horizontal" | "grid";

export type PreviewBg = "checker" | "dark" | "light" | "green";

export type ThemeMode = "dark" | "light";

export interface SpriteAsset {
  id: string;
  user_id: string | null;
  author_name: string;
  title: string;
  file_name: string;
  folder: string;
  is_animated: boolean;
  layout: SpriteLayout;
  original_width: number;
  original_height: number;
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

export interface AutoSlicePlan {
  isAnimated: boolean;
  layout: SpriteLayout;
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  description: string;
}
