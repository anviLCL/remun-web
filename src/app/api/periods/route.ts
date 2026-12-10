import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";
import { DEFAULT_PARAMS_2026_12 } from "@/lib/constants";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  try {
    const { companyId, period, copyFromPeriod } = await req.json();
    if (!companyId || !/^\d{4}-\d{2}$/.test(String(period || ""))) {
      return NextResponse.json({ error: "Periodo debe tener formato AAAA-MM" }, { status: 400 });
    }
    const db = getDb();
    const prev = copyFromPeriod
      ? db.prepare("SELECT params_json FROM periods WHERE company_id = ? AND period = ?").get(companyId, copyFromPeriod)
      : null;

    const paramsJson = prev ? String(prev.params_json) : JSON.stringify(DEFAULT_PARAMS_2026_12);
    const now = new Date().toISOString();

    db.prepare(
      "INSERT OR IGNORE INTO periods (id, company_id, period, status, params_json, created_at) VALUES (?, ?, ?, 'ABIERTO', ?, ?)"
    ).run(`per_${companyId}_${period}`, companyId, period, paramsJson, now);

    logAudit(user.email, companyId, "CREAR_PERIODO", `Periodo ${period} creado`);
    return NextResponse.json({ ok: true, period });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  try {
    const { companyId, period, params, status } = await req.json();
    const db = getDb();
    if (params) {
      db.prepare("UPDATE periods SET params_json = ? WHERE company_id = ? AND period = ?").run(
        JSON.stringify(params),
        companyId,
        period
      );
      logAudit(user.email, companyId, "ACTUALIZAR_PARAMETROS", `Parámetros actualizados para ${period} (UF ${params.uf}, UTM ${params.utm})`);
    }
    if (status === "ABIERTO" || status === "CERRADO") {
      db.prepare("UPDATE periods SET status = ? WHERE company_id = ? AND period = ?").run(
        status,
        companyId,
        period
      );
      logAudit(user.email, companyId, "CAMBIAR_ESTADO_PERIODO", `Periodo ${period} marcado como ${status}`);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 });
  }
}
