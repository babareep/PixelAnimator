import { NextResponse, type NextRequest } from "next/server";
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

    const masterPw = getMasterPassword();
    const sitePw = slug ? getSitePassword(slug) : undefined;

    const isMaster = Boolean(masterPw && password === masterPw);
    const isSiteMatch = Boolean(sitePw && password === sitePw);

    if (!isMaster && !isSiteMatch) {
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
