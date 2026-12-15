import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/shared/lib/supabase/server";
import {
  ACCESS_COOKIE_NAME,
  ACCESS_MAX_AGE_SECONDS,
  createAccessToken,
  getMasterPassword,
  getSitePassword,
  verifyAccessToken,
} from "@/shared/lib/access";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { slug?: string; password?: string };
    const slug = (body.slug || "").trim();
    const password = (body.password || "").trim();

    if (!password) {
      return NextResponse.json(
        { ok: false, error: "비밀번호를 입력해주세요." },
        { status: 400 }
      );
    }

    let ok = false;
    let isMaster = false;

    try {
      const supabase = await createClient();
      const { data, error } = await supabase.rpc("check_hub_access_password", {
        p_slug: slug,
        p_password: password,
      });

      if (!error && data && typeof data === "object") {
        const result = data as { ok?: boolean; is_master?: boolean };
        ok = Boolean(result.ok);
        isMaster = Boolean(result.is_master);
      }
    } catch {
      // RPC 실패 시 아래 환경 변수 폴백 사용
    }

    // 환경 변수 폴백
    if (!ok) {
      const masterPw = getMasterPassword();
      const sitePw = slug ? getSitePassword(slug) : undefined;
      isMaster = Boolean(masterPw && password === masterPw);
      const isSiteMatch = Boolean(sitePw && password === sitePw);
      ok = isMaster || isSiteMatch;
    }

    if (!ok) {
      return NextResponse.json(
        { ok: false, error: "비밀번호가 올바르지 않습니다." },
        { status: 401 }
      );
    }

    const existing = await verifyAccessToken(
      request.cookies.get(ACCESS_COOKIE_NAME)?.value
    );
    const nextScopes = isMaster
      ? ["*"]
      : [...(existing?.scopes ?? []), slug].filter(Boolean);

    const token = await createAccessToken(nextScopes);
    const res = NextResponse.json({ ok: true, master: isMaster });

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
