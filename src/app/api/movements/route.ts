import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSessionUser } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  try {
    const b = await req.json();
    const { companyId, period, workerId, codigoMov, fechaDesde, fechaHasta, entidadPagadora, diasEfecto, glosa } = b;
    if (!companyId || !period || !workerId || !codigoMov) {
      return NextResponse.json({ error: "Faltan datos del movimiento" }, { status: 400 });
    }
    const db = getDb();
    const id = `mov_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO movements (id, company_id, period, worker_id, codigo_mov, fecha_desde, fecha_hasta, entidad_pagadora, dias_efecto, glosa, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, companyId, period, workerId, String(codigoMov),
      String(fechaDesde || ""), String(fechaHasta || ""), String(entidadPagadora || ""),
      Number(diasEfecto || 0), String(glosa || ""), now
    );

    const diasDesc = Number(diasEfecto || 0);
    if (diasDesc > 0) {
      const existingVar = db
        .prepare("SELECT * FROM payroll_variables WHERE company_id = ? AND period = ? AND worker_id = ?")
        .get(companyId, period, workerId);
      const nextDias = Math.max(0, 30 - diasDesc);
      if (existingVar) {
        db.prepare("UPDATE payroll_variables SET dias_trabajados = ?, updated_at = ? WHERE id = ?").run(
          nextDias, now, String(existingVar.id)
        );
      } else {
        db.prepare(`
          INSERT INTO payroll_variables (id, company_id, period, worker_id, dias_trabajados, horas_extras, trato_cosecha, otros_imponibles, colacion, movilizacion, anticipo, otros_descuentos, sofia_kilos, sofia_detalle, updated_at)
          VALUES (?, ?, ?, ?, ?, 0, 0, 0, 45000, 35000, 0, 0, 0, '', ?)
        `).run(`pv_${workerId}_${period}`, companyId, period, workerId, nextDias, now);
      }
    }

    logAudit(user.email, companyId, "MOVIMIENTO_PREVIRED", `Cód. [${codigoMov}] trabajador ${workerId} (${fechaDesde || ""})`);
    return NextResponse.json({ id });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const companyId = searchParams.get("companyId") || "01";
  if (!id) return NextResponse.json({ error: "Falta id" }, { status: 400 });

  const db = getDb();
  db.prepare("DELETE FROM movements WHERE id = ?").run(id);
  logAudit(user.email, companyId, "ELIMINAR_MOVIMIENTO", `Movimiento ${id} eliminado`);
  return NextResponse.json({ ok: true });
}
