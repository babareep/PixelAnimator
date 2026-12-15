import { NextResponse } from "next/server";
import { ACCESS_COOKIE_NAME } from "@/shared/lib/access";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ACCESS_COOKIE_NAME);
  return res;
}
