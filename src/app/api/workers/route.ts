import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getSessionUser } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";
import { cleanRut, formatRut, isValidRut } from "@/lib/rut";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  try {
    const w = await req.json();
    const rutFmt = formatRut(String(w.rut || ""));
    const rutNorm = cleanRut(rutFmt);
    const validaRut = w.validaRut !== false;

    if (validaRut && !isValidRut(rutFmt)) {
      return NextResponse.json(
        { error: "RUT inválido según Módulo 11. Corrige el dígito verificador o desmarca Valida RUT." },
        { status: 400 }
      );
    }

    const db = getDb();
    const id = w.id || `w_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const flagsJson = JSON.stringify(
      w.flags || {
        afectoSIS: true,
        onceAniosSC: false,
        supervisor: false,
        menorEdad: false,
        trabAgricola: true,
        retJudicial: false,
        sueldoEmpresarial: false,
        prestamo3: false,
        noProcesa: false,
        bloqueado: false,
      }
    );

    const exists = db.prepare("SELECT id FROM workers WHERE id = ?").get(id);
    if (exists) {
      db.prepare(`
        UPDATE workers SET
          codigo=?, rut=?, rut_norm=?, valida_rut=?, nombres=?, apellido_paterno=?, apellido_materno=?,
          direccion=?, ciudad=?, nacionalidad=?, fecha_nacimiento=?, sexo=?, estado_civil=?,
          cargas_normales=?, cargas_especiales=?, tramo=?, sueldo_base=?, gratificacion_tipo=?,
          afp_codigo=?, ahorro_afp=?, apv=?, salud_codigo=?, pactado_tipo=?, pactado_valor=?,
          seccion_codigo=?, cargo_codigo=?, tipo_contrato=?, tipo_jornada=?, seguro_cesantia=?,
          fecha_contrato=?, fecha_termino=?, fecha_finiquito=?, tipo_trabajador=?, ex_caja_prev=?,
          reg_impositivo=?, cod_libro_elect=?, tipo_pago=?, tipo_cuenta=?, banco=?, cuenta=?,
          correo=?, observaciones=?, flags_json=?
        WHERE id=?
      `).run(
        String(w.codigo || "001"), rutFmt, rutNorm, validaRut ? 1 : 0,
        String(w.nombres || ""), String(w.apellidoPaterno || ""), String(w.apellidoMaterno || ""),
        String(w.direccion || ""), String(w.ciudad || ""), String(w.nacionalidad || "Chilena"),
        String(w.fechaNacimiento || "1990-01-01"), String(w.sexo || "M"), String(w.estadoCivil || "S"),
        Number(w.cargasNormales || 0), Number(w.cargasEspeciales || 0), Number(w.tramo || 1),
        Number(w.sueldoBase || 0), String(w.gratificacionTipo || "LEGAL"),
        String(w.afpCodigo || "34"), Number(w.ahorroAfp || 0), Number(w.apv || 0),
        String(w.saludCodigo || "07"), String(w.pactadoTipo || "PORCENTAJE"), Number(w.pactadoValor ?? 7),
        String(w.seccionCodigo || "01"), String(w.cargoCodigo || "101"),
        String(w.tipoContrato || "Obra/Faena"), String(w.tipoJornada || "Completa (42h)"),
        w.seguroCesantia !== false ? 1 : 0,
        String(w.fechaContrato || ""), String(w.fechaTermino || ""), String(w.fechaFiniquito || ""),
        String(w.tipoTrabajador || "Activo"), String(w.exCajaPrev || ""), String(w.regImpositivo || ""),
        String(w.codLibroElect || "101"), String(w.tipoPago || "3"), String(w.tipoCuenta || "1"),
        String(w.banco || "BancoEstado"), String(w.cuenta || ""), String(w.correo || ""),
        String(w.observaciones || ""), flagsJson, id
      );
      logAudit(user.email, String(w.companyId), "EDITAR_TRABAJADOR", `${rutFmt} ${w.nombres} ${w.apellidoPaterno}`);
    } else {
      db.prepare(`
        INSERT INTO workers (
          id, company_id, codigo, rut, rut_norm, valida_rut, nombres, apellido_paterno, apellido_materno,
          direccion, ciudad, nacionalidad, fecha_nacimiento, sexo, estado_civil,
          cargas_normales, cargas_especiales, tramo, sueldo_base, gratificacion_tipo,
          afp_codigo, ahorro_afp, apv, salud_codigo, pactado_tipo, pactado_valor,
          seccion_codigo, cargo_codigo, tipo_contrato, tipo_jornada, seguro_cesantia,
          fecha_contrato, fecha_termino, fecha_finiquito, tipo_trabajador, ex_caja_prev, reg_impositivo, cod_libro_elect,
          tipo_pago, tipo_cuenta, banco, cuenta, correo, observaciones, flags_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, String(w.companyId), String(w.codigo || "001"), rutFmt, rutNorm, validaRut ? 1 : 0,
        String(w.nombres || ""), String(w.apellidoPaterno || ""), String(w.apellidoMaterno || ""),
        String(w.direccion || ""), String(w.ciudad || ""), String(w.nacionalidad || "Chilena"),
        String(w.fechaNacimiento || "1990-01-01"), String(w.sexo || "M"), String(w.estadoCivil || "S"),
        Number(w.cargasNormales || 0), Number(w.cargasEspeciales || 0), Number(w.tramo || 1),
        Number(w.sueldoBase || 0), String(w.gratificacionTipo || "LEGAL"),
        String(w.afpCodigo || "34"), Number(w.ahorroAfp || 0), Number(w.apv || 0),
        String(w.saludCodigo || "07"), String(w.pactadoTipo || "PORCENTAJE"), Number(w.pactadoValor ?? 7),
        String(w.seccionCodigo || "01"), String(w.cargoCodigo || "101"),
        String(w.tipoContrato || "Obra/Faena"), String(w.tipoJornada || "Completa (42h)"),
        w.seguroCesantia !== false ? 1 : 0,
        String(w.fechaContrato || ""), String(w.fechaTermino || ""), String(w.fechaFiniquito || ""),
        String(w.tipoTrabajador || "Activo"), String(w.exCajaPrev || ""), String(w.regImpositivo || ""),
        String(w.codLibroElect || "101"), String(w.tipoPago || "3"), String(w.tipoCuenta || "1"),
        String(w.banco || "BancoEstado"), String(w.cuenta || ""), String(w.correo || ""),
        String(w.observaciones || ""), flagsJson, now
      );
      logAudit(user.email, String(w.companyId), "CREAR_TRABAJADOR", `${rutFmt} ${w.nombres} ${w.apellidoPaterno}`);
    }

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
  db.prepare("DELETE FROM workers WHERE id = ?").run(id);
  logAudit(user.email, companyId, "ELIMINAR_TRABAJADOR", `Worker ID ${id} eliminado`);
  return NextResponse.json({ ok: true });
}
