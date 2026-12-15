import type { Metadata } from "next";
import { createClient } from "@/shared/lib/supabase/server";
import type { SpriteAsset } from "@/features/pixel-drive/types/sprite";
import SpriteDriveApp from "@/features/pixel-drive/components/SpriteDriveApp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "PixelDrive",
  description:
    "PNG 도트 보관함. 정사각형은 그대로, 64×256 같은 시트는 자동으로 잘라 애니메이션으로 재생합니다.",
};

export default async function PixelDrivePage() {
  let initialAssets: SpriteAsset[] = [];

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("sprite_projects")
      .select("*, sprite_likes(count)")
      .order("created_at", { ascending: false })
      .limit(120);

    if (data) initialAssets = data as SpriteAsset[];
  } catch {
    // 예외 시 빈 목록으로 시작
  }

  return <SpriteDriveApp initialAssets={initialAssets} />;
}
