import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  try {
    const b = await req.json();
    const companyId = String(b.companyId || "");
    const codigo = String(b.codigo || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    const descripcion = String(b.descripcion || `Cosecha ${codigo}`).trim();
    const precioKg = Math.max(0, Math.round(Number(b.precioKg) || 0));
    const haberCodigo = String(b.haberCodigo || "H010");
    const period = String(b.period || "");

    if (!companyId || !codigo) {
      return NextResponse.json({ error: "Código de fruta/faena obligatorio (ej: FE, FG, FQ)" }, { status: 400 });
    }

    const db = getDb();
    const id = `rate_${companyId}_${codigo}`;
    db.prepare(`
      INSERT INTO sofia_rates (id, company_id, codigo, descripcion, precio_kg, haber_codigo)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(company_id, codigo) DO UPDATE SET
        descripcion=excluded.descripcion,
        precio_kg=excluded.precio_kg,
        haber_codigo=excluded.haber_codigo
    `).run(id, companyId, codigo, descripcion, precioKg, haberCodigo);

    // Recalculate existing sofia_entries for this code in active period if provided
    if (period) {
      db.prepare(`
        UPDATE sofia_entries
        SET precio_kg = ?, monto_clp = CAST(ROUND(kilos * ?) AS INTEGER)
        WHERE company_id = ? AND period = ? AND codigo_fruta = ?
      `).run(precioKg, precioKg, companyId, period, codigo);

      db.prepare(`
        UPDATE sofia_uploads SET tarifa_aplicada = ?
        WHERE company_id = ? AND period = ? AND codigo_fruta = ?
      `).run(precioKg, companyId, period, codigo);
    }

    logAudit(user.email, companyId, "TARIFA_SOFIA", `Código ${codigo} actualizado a $${precioKg}/kg`);
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Falta id" }, { status: 400 });

  const db = getDb();
  db.prepare("DELETE FROM sofia_rates WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
