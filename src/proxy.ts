import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_COOKIE_NAME,
  getProtectedSlugFromPath,
  hasAccessToSlug,
} from "@/shared/lib/access";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const slug = getProtectedSlugFromPath(pathname);

  if (!slug) {
    return NextResponse.next();
  }

  const token = request.cookies.get(ACCESS_COOKIE_NAME)?.value;
  const allowed = await hasAccessToSlug(token, slug);

  if (allowed) {
    return NextResponse.next();
  }

  const unlockUrl = new URL("/unlock", request.url);
  unlockUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(unlockUrl);
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|unlock).*)"],
};
