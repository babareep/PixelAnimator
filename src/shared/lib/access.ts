import { APPS } from "@/shared/lib/apps";

export const ACCESS_COOKIE_NAME = "hub_access";
export const ACCESS_MAX_AGE_SECONDS = 60 * 60 * 24 * 5; // 5일

interface AccessPayload {
  scopes: string[];
  exp: number;
}

function getSecret(): string {
  return (
    process.env.ACCESS_COOKIE_SECRET ||
    process.env.ACCESS_PASSWORD_MASTER ||
    "babareephub-fallback-secret"
  );
}

/**
 * slug(예: "pixel-drive")를 환경변수 키("ACCESS_PASSWORD_PIXEL_DRIVE")로 변환
 */
export function getSitePassword(slug: string): string | undefined {
  const key = `ACCESS_PASSWORD_${slug.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
  const value = process.env[key];
  return value && value.length > 0 ? value : undefined;
}

export function getMasterPassword(): string | undefined {
  const value = process.env.ACCESS_PASSWORD_MASTER;
  return value && value.length > 0 ? value : undefined;
}

/**
 * 경로에서 보호 대상 자식 사이트 slug 추출 (예: "/pixel-drive/foo" -> "pixel-drive")
 */
export function getProtectedSlugFromPath(pathname: string): string | null {
  for (const app of APPS) {
    if (pathname === `/${app.slug}` || pathname.startsWith(`/${app.slug}/`)) {
      return app.slug;
    }
  }
  return null;
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function signHmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(data)
  );
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function createAccessToken(scopes: string[]): Promise<string> {
  const uniqueScopes = scopes.includes("*") ? ["*"] : Array.from(new Set(scopes));
  const payload: AccessPayload = {
    scopes: uniqueScopes,
    exp: Math.floor(Date.now() / 1000) + ACCESS_MAX_AGE_SECONDS,
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = await signHmac(encoded);
  return `${encoded}.${sig}`;
}

export async function verifyAccessToken(
  token: string | undefined
): Promise<AccessPayload | null> {
  if (!token) return null;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;

  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);

  try {
    const expected = await signHmac(encoded);
    if (sig.length !== expected.length || sig !== expected) return null;

    const payload = JSON.parse(fromBase64Url(encoded)) as AccessPayload;
    if (!Array.isArray(payload.scopes) || typeof payload.exp !== "number") {
      return null;
    }
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function hasAccessToSlug(
  token: string | undefined,
  slug: string
): Promise<boolean> {
  const payload = await verifyAccessToken(token);
  if (!payload) return false;
  return payload.scopes.includes("*") || payload.scopes.includes(slug);
}

export async function isMasterToken(
  token: string | undefined
): Promise<boolean> {
  const payload = await verifyAccessToken(token);
  return Boolean(payload && payload.scopes.includes("*"));
}
