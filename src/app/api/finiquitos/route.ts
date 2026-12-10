import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSessionUser } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  try {
    const { companyId, period, workerId, causalCodigo, causalArticulo, fechaTermino, totalPagar, detalle, registerPrevired } =
      await req.json();
    const db = getDb();
    const now = new Date().toISOString();
    const id = `fin_${crypto.randomUUID().slice(0, 8)}`;

    db.prepare(
      "INSERT INTO finiquitos_log (id, company_id, worker_id, causal_codigo, fecha_termino, total_pagar, detalle_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(id, companyId, workerId, String(causalCodigo), String(fechaTermino), Number(totalPagar || 0), JSON.stringify(detalle || {}), now);

    db.prepare("UPDATE workers SET fecha_finiquito = ? WHERE id = ?").run(String(fechaTermino), workerId);

    if (registerPrevired) {
      db.prepare(`
        INSERT INTO movements (id, company_id, period, worker_id, codigo_mov, fecha_desde, fecha_hasta, entidad_pagadora, dias_efecto, glosa, created_at)
        VALUES (?, ?, ?, ?, '2', ?, '', '', 0, ?, ?)
      `).run(
        `mov_${crypto.randomUUID().slice(0, 8)}`,
        companyId,
        period,
        workerId,
        String(fechaTermino),
        `Finiquito ${causalArticulo || causalCodigo} — Término ${fechaTermino}`,
        now
      );
    }

    logAudit(user.email, companyId, "EMITIR_FINIQUITO", `Finiquito trabajador ${workerId} (${causalArticulo || causalCodigo}) por $${totalPagar}`);
    return NextResponse.json({ id });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 });
  }
}
