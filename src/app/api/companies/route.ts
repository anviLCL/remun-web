import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";
import { CCAF_LIST, DEFAULT_PARAMS_2026_12, DEFAULT_SOFIA_RATES, MUTUAL_LIST } from "@/lib/constants";
import { formatRut } from "@/lib/rut";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  try {
    const b = await req.json();
    const codigo = String(b.codigo || "").trim();
    const razonSocial = String(b.razonSocial || "").trim().toUpperCase();
    const rut = formatRut(String(b.rut || ""));
    if (!codigo || !razonSocial || !rut) {
      return NextResponse.json({ error: "Código, Razón Social y RUT son obligatorios" }, { status: 400 });
    }

    const ccafObj = CCAF_LIST.find((c) => c.codigo === String(b.ccafCodigo || "01")) || CCAF_LIST[0];
    const mutObj = MUTUAL_LIST.find((m) => m.codigo === String(b.mutualCodigo || "01")) || MUTUAL_LIST[0];
    const now = new Date().toISOString();
    const db = getDb();

    db.prepare(`
      INSERT INTO companies (id, codigo, razon_social, rut, giro, representante, rut_rep, direccion, ciudad, ccaf_codigo, ccaf_nombre, tiene_ccaf, mutual_codigo, mutual_nombre, mutual_tasa, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      codigo,
      codigo,
      razonSocial,
      rut,
      String(b.giro || "Actividad Agrícola y Comercial"),
      String(b.representante || "Representante Legal"),
      formatRut(String(b.rutRep || "10000000-0")),
      String(b.direccion || ""),
      String(b.ciudad || "Curicó"),
      ccafObj.codigo,
      ccafObj.nombre,
      ccafObj.tieneCcaf ? 1 : 0,
      mutObj.codigo,
      mutObj.nombre,
      Number(b.mutualTasa ?? mutObj.tasa),
      now
    );

    db.prepare(
      "INSERT INTO periods (id, company_id, period, status, params_json, created_at) VALUES (?, ?, '2026-12', 'ABIERTO', ?, ?)"
    ).run(`per_${codigo}_2026-12`, codigo, JSON.stringify(DEFAULT_PARAMS_2026_12), now);

    const insRate = db.prepare(
      "INSERT INTO sofia_rates (id, company_id, codigo, descripcion, precio_kg, haber_codigo) VALUES (?, ?, ?, ?, ?, ?)"
    );
    for (const r of DEFAULT_SOFIA_RATES) {
      insRate.run(`rate_${codigo}_${r.codigo}`, codigo, r.codigo, r.descripcion, r.precioKg, r.haberCodigo);
    }

    logAudit(user.email, codigo, "CREAR_EMPRESA", `Empresa ${razonSocial} (${rut}) creada`);
    return NextResponse.json({ id: codigo });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 });
  }
}
