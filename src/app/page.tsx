import { createClient } from "@/lib/supabase/server";
import type { SpriteProject } from "@/types/sprite";
import PixelAnimatorStudio from "@/components/PixelAnimatorStudio";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let initialProjects: SpriteProject[] = [];

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("sprite_projects")
      .select("*, sprite_likes(count)")
      .order("created_at", { ascending: false })
      .limit(30);

    if (data) {
      initialProjects = data as SpriteProject[];
    }
  } catch {
    // 환경 변수 미설정 등 예외 시 빈 목록으로 안전하게 시작
  }

  return <PixelAnimatorStudio initialProjects={initialProjects} />;
}
