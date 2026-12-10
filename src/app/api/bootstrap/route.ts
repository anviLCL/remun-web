import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { loadWorkspaceData } from "@/lib/db";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const companyId = searchParams.get("companyId") || undefined;
  const period = searchParams.get("period") || undefined;

  const data = loadWorkspaceData(companyId, period);
  return NextResponse.json({ user, ...data });
}
