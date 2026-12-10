import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSessionUser } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";
import { cleanRut, formatRut, isValidRut } from "@/lib/rut";
import { DEFAULT_PARAMS_2026_12 } from "@/lib/constants";

function extractSofiaCode(filename: string): string {
  const m = filename.match(/_([A-Za-z0-9]+)\.[^.]+$/);
  return m ? m[1].toUpperCase() : "FG";
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  try {
    const body = await req.json();
    const { action, companyId, period } = body;
    const db = getDb();

    // ACTION 1: Upload 1 or more Sofia CSV files (RUT;KG;DD-MM-YYYY without header)
    if (action === "upload") {
      const files: { name: string; content: string; overrideCode?: string }[] = body.files || [];
      if (!files.length) return NextResponse.json({ error: "No se recibieron archivos" }, { status: 400 });

      const rateRows = db.prepare("SELECT codigo, precio_kg FROM sofia_rates WHERE company_id = ?").all(companyId);
      const rateMap = new Map(rateRows.map((r) => [String(r.codigo), Number(r.precio_kg)]));

      const workerRows = db.prepare("SELECT id, rut_norm FROM workers WHERE company_id = ?").all(companyId);
      const workerByRut = new Map(workerRows.map((w) => [String(w.rut_norm), String(w.id)]));

      const results: { filename: string; codigoFruta: string; added: number; duplicates: number; totalKilos: number; precioKg: number }[] = [];
      const now = new Date().toISOString();

      const insUpload = db.prepare(`
        INSERT INTO sofia_uploads (id, company_id, period, filename, codigo_fruta, fecha_cosecha, total_registros, total_kilos, tarifa_aplicada, uploaded_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const insEntry = db.prepare(`
        INSERT OR IGNORE INTO sofia_entries (id, upload_id, company_id, period, rut_norm, rut_fmt, codigo_fruta, fecha_cosecha, kilos, precio_kg, monto_clp, worker_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const file of files) {
        const codigoFruta = (file.overrideCode || extractSofiaCode(file.name)).toUpperCase();
        // Ensure code exists in sofia_rates so user can edit price immediately
        if (!rateMap.has(codigoFruta)) {
          const fallbackRate = 650;
          db.prepare(
            "INSERT OR IGNORE INTO sofia_rates (id, company_id, codigo, descripcion, precio_kg, haber_codigo) VALUES (?, ?, ?, ?, ?, 'H010')"
          ).run(`rate_${companyId}_${codigoFruta}`, companyId, codigoFruta, `Cosecha ${codigoFruta}`, fallbackRate);
          rateMap.set(codigoFruta, fallbackRate);
        }
        const precioKg = rateMap.get(codigoFruta) ?? 650;

        const lines = String(file.content || "")
          .replace(/\r\n/g, "\n")
          .replace(/\r/g, "\n")
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);

        if (lines.length === 0) continue;

        const sep = lines[0].includes(";") ? ";" : ",";
        const firstCols = lines[0].split(sep).map((c) => c.trim());
        const hasHeader = !/^\d{6,8}-?[\dkK]$/i.test(firstCols[0].replace(/\./g, ""));
        const startIdx = hasHeader ? 1 : 0;

        const uploadId = `su_${crypto.randomUUID().slice(0, 8)}`;
        let added = 0;
        let duplicates = 0;
        let totalKilos = 0;
        let firstFecha = period;

        // First insert upload placeholder (updated with totals after loop)
        insUpload.run(uploadId, companyId, period, file.name, codigoFruta, firstFecha, 0, 0, precioKg, user.email, now);

        for (let i = startIdx; i < lines.length; i++) {
          const cols = lines[i].split(sep).map((c) => c.trim());
          if (cols.length < 2) continue;
          const rutNorm = cleanRut(cols[0]);
          if (rutNorm.length < 7) continue;
          const rutFmt = formatRut(rutNorm);
          const kilos = parseFloat(String(cols[1]).replace(",", ".")) || 0;
          const fechaCosecha = cols[2] || period;
          if (added === 0) firstFecha = fechaCosecha;

          const montoClp = Math.round(kilos * precioKg);
          const workerId = workerByRut.get(rutNorm) || null;

          const res = insEntry.run(
            `se_${crypto.randomUUID().slice(0, 10)}`,
            uploadId,
            companyId,
            period,
            rutNorm,
            rutFmt,
            codigoFruta,
            fechaCosecha,
            kilos,
            precioKg,
            montoClp,
            workerId
          );

          if (Number(res.changes) > 0) {
            added++;
            totalKilos += kilos;
          } else {
            duplicates++;
          }
        }

        if (added > 0) {
          db.prepare(
            "UPDATE sofia_uploads SET fecha_cosecha = ?, total_registros = ?, total_kilos = ? WHERE id = ?"
          ).run(firstFecha, added, Number(totalKilos.toFixed(2)), uploadId);
        } else {
          db.prepare("DELETE FROM sofia_uploads WHERE id = ?").run(uploadId);
        }

        results.push({ filename: file.name, codigoFruta, added, duplicates, totalKilos: Number(totalKilos.toFixed(2)), precioKg });
      }

      logAudit(
        user.email,
        companyId,
        "IMPORTAR_SOFIA",
        results.map((r) => `${r.filename} (${r.codigoFruta}: ${r.added} reg, ${r.totalKilos} kg)`).join(" | ")
      );
      return NextResponse.json({ results });
    }

    // ACTION 2: Create missing seasonal worker files for unmatched RUTs in current period
    if (action === "create-missing-workers") {
      const existingRuts = new Set(
        db.prepare("SELECT rut_norm FROM workers WHERE company_id = ?").all(companyId).map((w) => String(w.rut_norm))
      );
      const unmatched = db
        .prepare("SELECT DISTINCT rut_norm, rut_fmt, codigo_fruta, MIN(fecha_cosecha) as min_fecha FROM sofia_entries WHERE company_id = ? AND period = ? GROUP BY rut_norm")
        .all(companyId, period)
        .filter((e) => !existingRuts.has(String(e.rut_norm)));

      const periodRow = db.prepare("SELECT params_json FROM periods WHERE company_id = ? AND period = ?").get(companyId, period);
      const smin = periodRow ? JSON.parse(String(periodRow.params_json)).sueldoMinMes : DEFAULT_PARAMS_2026_12.sueldoMinMes;
      const compRow = db.prepare("SELECT ciudad FROM companies WHERE id = ?").get(companyId);
      const ciudad = String(compRow?.ciudad || "Curicó");

      let nextNum = Number(db.prepare("SELECT COUNT(*) as c FROM workers WHERE company_id = ?").get(companyId)?.c || 0) + 1;
      const now = new Date().toISOString();
      const flagsJson = JSON.stringify({
        afectoSIS: true, onceAniosSC: false, supervisor: false, menorEdad: false, trabAgricola: true,
        retJudicial: false, sueldoEmpresarial: false, prestamo3: false, noProcesa: false, bloqueado: false,
      });

      const insW = db.prepare(`
        INSERT INTO workers (
          id, company_id, codigo, rut, rut_norm, valida_rut, nombres, apellido_paterno, apellido_materno,
          direccion, ciudad, nacionalidad, fecha_nacimiento, sexo, estado_civil,
          cargas_normales, cargas_especiales, tramo, sueldo_base, gratificacion_tipo,
          afp_codigo, ahorro_afp, apv, salud_codigo, pactado_tipo, pactado_valor,
          seccion_codigo, cargo_codigo, tipo_contrato, tipo_jornada, seguro_cesantia,
          fecha_contrato, fecha_termino, fecha_finiquito, tipo_trabajador, ex_caja_prev, reg_impositivo, cod_libro_elect,
          tipo_pago, tipo_cuenta, banco, cuenta, correo, observaciones, flags_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', 'Por completar', ?, 'Chilena', '1990-01-01', 'M', 'S', 0, 0, 1, ?, 'LEGAL', '34', 0, 0, '07', 'PORCENTAJE', 7, '01', '101', 'Obra/Faena', 'Completa (42h)', 1, ?, '', '', 'Activo', '', '', '101', '3', '1', 'BancoEstado', ?, '', ?, ?, ?)
      `);
      const insMov = db.prepare(
        "INSERT INTO movements (id, company_id, period, worker_id, codigo_mov, fecha_desde, fecha_hasta, entidad_pagadora, dias_efecto, glosa, created_at) VALUES (?, ?, ?, ?, '7', ?, '', '', 0, ?, ?)"
      );

      let created = 0;
      for (const u of unmatched) {
        const cod = String(nextNum++).padStart(3, "0");
        const wid = `w_${crypto.randomUUID().slice(0, 8)}`;
        const rutNorm = String(u.rut_norm);
        const rutFmt = String(u.rut_fmt);
        const codFruta = String(u.codigo_fruta);
        const fInicio = `${period}-01`;

        insW.run(
          wid, companyId, cod, rutFmt, rutNorm, isValidRut(rutFmt) ? 1 : 0,
          `Temporero`, `Cosecha #${cod}`, ciudad, smin, fInicio,
          rutNorm.slice(0, -1), `Alta rápida desde Sofía (${codFruta})`, flagsJson, now
        );
        db.prepare("UPDATE sofia_entries SET worker_id = ? WHERE company_id = ? AND period = ? AND rut_norm = ?").run(
          wid, companyId, period, rutNorm
        );
        insMov.run(`mov_${crypto.randomUUID().slice(0, 8)}`, companyId, period, wid, fInicio, `Alta automática temporero Sofía (${codFruta})`, now);
        created++;
      }

      logAudit(user.email, companyId, "ALTA_TEMPOREROS_SOFIA", `${created} fichas rápidas creadas con Mov. Previred Cód. 7`);
      return NextResponse.json({ created });
    }

    // ACTION 3: Apply consolidated Sofia harvest totals to payroll_variables
    if (action === "apply-to-payroll") {
      const workers = db.prepare("SELECT id, rut_norm FROM workers WHERE company_id = ?").all(companyId);
      const workerByRut = new Map(workers.map((w) => [String(w.rut_norm), String(w.id)]));

      const entries = db
        .prepare("SELECT rut_norm, codigo_fruta, kilos, monto_clp FROM sofia_entries WHERE company_id = ? AND period = ?")
        .all(companyId, period);

      const agg = new Map<string, { kilos: number; monto: number; byCode: Record<string, number> }>();
      for (const e of entries) {
        const wid = workerByRut.get(String(e.rut_norm));
        if (!wid) continue;
        const cur = agg.get(wid) || { kilos: 0, monto: 0, byCode: {} };
        const kg = Number(e.kilos);
        const code = String(e.codigo_fruta);
        cur.kilos += kg;
        cur.monto += Number(e.monto_clp);
        cur.byCode[code] = (cur.byCode[code] || 0) + kg;
        agg.set(wid, cur);
      }

      const now = new Date().toISOString();
      const upsertVar = db.prepare(`
        INSERT INTO payroll_variables (
          id, company_id, period, worker_id, dias_trabajados, horas_extras, trato_cosecha,
          otros_imponibles, colacion, movilizacion, anticipo, otros_descuentos, sofia_kilos, sofia_detalle, updated_at
        ) VALUES (?, ?, ?, ?, 30, 0, ?, 0, 45000, 35000, 0, 0, ?, ?, ?)
        ON CONFLICT(company_id, period, worker_id) DO UPDATE SET
          trato_cosecha = excluded.trato_cosecha,
          sofia_kilos = excluded.sofia_kilos,
          sofia_detalle = excluded.sofia_detalle,
          updated_at = excluded.updated_at
      `);

      let applied = 0;
      for (const [wid, data] of agg.entries()) {
        const detalle = Object.entries(data.byCode)
          .map(([c, kg]) => `${c}: ${kg.toFixed(2)}kg`)
          .join(" · ");
        upsertVar.run(`pv_${wid}_${period}`, companyId, period, wid, Math.round(data.monto), Number(data.kilos.toFixed(2)), detalle, now);
        applied++;
      }

      logAudit(user.email, companyId, "APLICAR_SOFIA_LIQUIDACIONES", `Tratos aplicados a ${applied} trabajadores en ${period}`);
      return NextResponse.json({ applied });
    }

    return NextResponse.json({ error: "Acción no reconocida" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const uploadId = searchParams.get("uploadId");
  const companyId = searchParams.get("companyId") || "01";
  const period = searchParams.get("period");
  const db = getDb();

  if (uploadId) {
    db.prepare("DELETE FROM sofia_uploads WHERE id = ?").run(uploadId);
    logAudit(user.email, companyId, "ELIMINAR_CARGA_SOFIA", `Carga ${uploadId} eliminada`);
  } else if (period) {
    db.prepare("DELETE FROM sofia_uploads WHERE company_id = ? AND period = ?").run(companyId, period);
    logAudit(user.email, companyId, "LIMPIAR_SOFIA_PERIODO", `Todas las cargas Sofía de ${period} eliminadas`);
  }
  return NextResponse.json({ ok: true });
}
