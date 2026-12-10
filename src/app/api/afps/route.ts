import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  try {
    const { codigo, tasa, companyId } = await req.json();
    const db = getDb();
    db.prepare("UPDATE afps SET tasa = ? WHERE codigo = ?").run(Number(tasa), String(codigo));
    logAudit(user.email, String(companyId || "01"), "ACTUALIZAR_AFP", `AFP ${codigo} tasa actualizada a ${tasa}%`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 });
  }
}
