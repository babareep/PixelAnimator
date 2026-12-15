import { cookies } from "next/headers";
import { APPS } from "@/shared/lib/apps";
import { ACCESS_COOKIE_NAME, hasAccessToSlug } from "@/shared/lib/access";
import HubHome from "@/features/hub/components/HubHome";

export const dynamic = "force-dynamic";

export default async function HubPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCESS_COOKIE_NAME)?.value;

  const appsWithLock = await Promise.all(
    APPS.map(async (app) => ({
      ...app,
      unlocked: await hasAccessToSlug(token, app.slug),
    }))
  );

  return <HubHome apps={appsWithLock} />;
}
