import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/shared/lib/supabase/server";
import {
  ACCESS_COOKIE_NAME,
  ACCESS_MAX_AGE_SECONDS,
  createAccessToken,
} from "@/shared/lib/access";

/**
 * 마스터 비밀번호 검증 및 사이트별 비밀번호 설정 여부 조회
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { masterPassword?: string };
    const masterPassword = (body.masterPassword || "").trim();

    if (!masterPassword) {
      return NextResponse.json(
        { ok: false, error: "마스터 비밀번호를 입력해주세요." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_hub_password_status", {
      p_master_password: masterPassword,
    });

    if (error || !data || typeof data !== "object") {
      return NextResponse.json(
        { ok: false, error: "권한 확인 중 오류가 발생했습니다." },
        { status: 500 }
      );
    }

    const result = data as {
      ok?: boolean;
      error?: string;
      configured?: Record<string, boolean>;
    };

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error || "마스터 비밀번호가 올바르지 않습니다." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      ok: true,
      configured: result.configured ?? {},
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "요청을 처리할 수 없습니다." },
      { status: 400 }
    );
  }
}

/**
 * 마스터 전용: 마스터 또는 자식 사이트 비밀번호 변경 / 해제
 */
export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      masterPassword?: string;
      targetSlug?: string;
      newPassword?: string;
    };

    const masterPassword = (body.masterPassword || "").trim();
    const targetSlug = (body.targetSlug || "").trim();
    const newPassword = (body.newPassword || "").trim();

    if (!masterPassword || !targetSlug) {
      return NextResponse.json(
        { ok: false, error: "필수 값이 누락되었습니다." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("update_hub_password", {
      p_master_password: masterPassword,
      p_target_slug: targetSlug,
      p_new_password: newPassword,
    });

    if (error || !data || typeof data !== "object") {
      return NextResponse.json(
        { ok: false, error: "비밀번호 변경 중 오류가 발생했습니다." },
        { status: 500 }
      );
    }

    const result = data as { ok?: boolean; error?: string };
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error || "변경에 실패했습니다." },
        { status: 400 }
      );
    }

    const res = NextResponse.json({ ok: true });

    // 마스터로 인증된 상태이므로 마스터 쿠키도 5일로 갱신
    const token = await createAccessToken(["*"]);
    res.cookies.set(ACCESS_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: ACCESS_MAX_AGE_SECONDS,
    });

    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: "요청을 처리할 수 없습니다." },
      { status: 400 }
    );
  }
}
