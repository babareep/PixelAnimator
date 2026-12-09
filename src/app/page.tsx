import { createClient } from "@/lib/supabase/server";
import type { SpriteAsset } from "@/types/sprite";
import SpriteDriveApp from "@/components/SpriteDriveApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let initialAssets: SpriteAsset[] = [];

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("sprite_projects")
      .select("*, sprite_likes(count)")
      .order("created_at", { ascending: false })
      .limit(120);

    if (data) {
      initialAssets = data as SpriteAsset[];
    }
  } catch {
    // 예외 시 빈 목록으로 안전하게 시작
  }

  return <SpriteDriveApp initialAssets={initialAssets} />;
}
