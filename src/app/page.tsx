import { getSessionUser } from "@/lib/auth";
import { loadWorkspaceData } from "@/lib/db";
import RemunWebApp from "@/components/RemunWebApp";
import { BootstrapPayload } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  let initialData: BootstrapPayload | null = null;
  if (user) {
    const ws = loadWorkspaceData();
    initialData = { user, ...ws };
  }
  return <RemunWebApp initialUser={user} initialData={initialData} />;
}
