import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  try {
    const b = await req.json();
    const { companyId, period, workerId } = b;
    if (!companyId || !period || !workerId) {
      return NextResponse.json({ error: "Faltan parámetros obligatorios" }, { status: 400 });
    }

    const db = getDb();
    const now = new Date().toISOString();
    const id = `pv_${workerId}_${period}`;

    db.prepare(`
      INSERT INTO payroll_variables (
        id, company_id, period, worker_id, dias_trabajados, horas_extras, trato_cosecha,
        otros_imponibles, colacion, movilizacion, anticipo, otros_descuentos, sofia_kilos, sofia_detalle, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(company_id, period, worker_id) DO UPDATE SET
        dias_trabajados=excluded.dias_trabajados,
        horas_extras=excluded.horas_extras,
        trato_cosecha=excluded.trato_cosecha,
        otros_imponibles=excluded.otros_imponibles,
        colacion=excluded.colacion,
        movilizacion=excluded.movilizacion,
        anticipo=excluded.anticipo,
        otros_descuentos=excluded.otros_descuentos,
        sofia_kilos=excluded.sofia_kilos,
        sofia_detalle=excluded.sofia_detalle,
        updated_at=excluded.updated_at
    `).run(
      id, companyId, period, workerId,
      Number(b.diasTrabajados ?? 30),
      Number(b.horasExtras ?? 0),
      Number(b.tratoCosecha ?? 0),
      Number(b.otrosImponibles ?? 0),
      Number(b.colacion ?? 45000),
      Number(b.movilizacion ?? 35000),
      Number(b.anticipo ?? 0),
      Number(b.otrosDescuentos ?? 0),
      Number(b.sofiaKilos ?? 0),
      String(b.sofiaDetalle ?? ""),
      now
    );

    logAudit(user.email, companyId, "EDITAR_VARIABLES", `Variables ${period} trabajador ${workerId} actualizadas`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 });
  }
}
