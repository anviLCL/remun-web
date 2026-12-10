import { CARGOS, SALUD_LIST, SECCIONES } from "./constants";
import { fmtDateSlash, splitRut } from "./rut";
import { CalculatedPayroll, Company } from "./types";

function sanitizeField(val: string | number | null | undefined): string {
  return String(val ?? "")
    .replace(/;/g, " ")
    .replace(/[\r\n]+/g, " ")
    .trim();
}

/**
 * Generates official Chilean PREVIRED 105-column flat file delimited by `;`
 * Supports multi-movement lines (`00` main line + `01` additional movement lines)
 */
export function generatePrevired105(
  payrolls: CalculatedPayroll[],
  company: Company,
  period: string
): { content: string; rowCount: number } {
  const [year, month] = period.split("-");
  const mmaaaa = `${month}${year}`; // e.g. 122026
  const lines: string[] = [];

  for (const p of payrolls) {
    if (p.skipped) continue;
    const w = p.worker;
    const { body: rutBody, dv: rutDv } = splitRut(w.rut);
    const saludDef = SALUD_LIST.find((s) => s.codigo === w.saludCodigo) || SALUD_LIST[0];
    const movs =
      p.movements.length > 0
        ? p.movements
        : [{ codigoMov: "0", fechaDesde: "", fechaHasta: "", entidadPagadora: "" }];

    movs.forEach((m, idx) => {
      const isMain = idx === 0;
      const fields: (string | number)[] = new Array(105).fill("");
      const { body: entBody, dv: entDv } = splitRut(m.entidadPagadora || "");

      // 1-17: Identificación y Movimiento de Personal
      fields[0] = rutBody; // 1. RUT Trabajador
      fields[1] = rutDv; // 2. DV
      fields[2] = sanitizeField(w.apellidoPaterno).toUpperCase().slice(0, 30); // 3. Apellido Paterno
      fields[3] = sanitizeField(w.apellidoMaterno).toUpperCase().slice(0, 30); // 4. Apellido Materno
      fields[4] = sanitizeField(w.nombres).toUpperCase().slice(0, 30); // 5. Nombres
      fields[5] = w.sexo; // 6. Sexo (M/F)
      fields[6] = w.nacionalidad.toLowerCase().startsWith("chil") ? "0" : "1"; // 7. Nacionalidad
      fields[7] = "01"; // 8. Tipo Pago (01 = Remuneraciones del mes)
      fields[8] = mmaaaa; // 9. Periodo Desde (MMAAAA)
      fields[9] = mmaaaa; // 10. Periodo Hasta (MMAAAA)
      fields[10] = "AFP"; // 11. Régimen Previsional
      fields[11] = "0"; // 12. Tipo Trabajador (0 = Activo)
      fields[12] = isMain ? p.vars.diasTrabajados : 0; // 13. Días Trabajados
      fields[13] = isMain ? "00" : "01"; // 14. Tipo de Línea (00 Principal, 01 Movimiento adicional)
      fields[14] = m.codigoMov || "0"; // 15. Código Movimiento Personal
      fields[15] = m.fechaDesde ? fmtDateSlash(m.fechaDesde) : ""; // 16. Fecha Desde Mov
      fields[16] = m.fechaHasta ? fmtDateSlash(m.fechaHasta) : ""; // 17. Fecha Hasta Mov

      // 18-25: Asignación Familiar
      fields[17] = isMain ? p.tramoAsigFam : ""; // 18. Tramo Asig Familiar (A/B/C/D)
      fields[18] = isMain ? w.cargasNormales : 0; // 19. Cargas Simples
      fields[19] = 0; // 20. Cargas Maternales
      fields[20] = isMain ? w.cargasEspeciales : 0; // 21. Cargas Inválidas
      fields[21] = isMain ? p.asigFamiliar : 0; // 22. Asignación Familiar
      fields[22] = 0; // 23. Asig Familiar Retroactiva
      fields[23] = 0; // 24. Reintegro Cargas Familiares
      fields[24] = "N"; // 25. Solicitud Trabajador Joven

      // 26-38: Datos AFP
      fields[25] = w.afpCodigo; // 26. Código AFP
      fields[26] = isMain ? p.impAfp : 0; // 27. Renta Imponible AFP
      fields[27] = isMain ? p.afpMonto : 0; // 28. Cotización Obligatoria AFP
      fields[28] = isMain ? p.sisEmpleador : 0; // 29. Cotización SIS Empleador
      fields[29] = isMain ? p.ahorroAfp : 0; // 30. Cuenta de Ahorro Voluntario AFP
      fields[30] = 0; // 31. Renta Imp Sustitutiva
      fields[31] = 0; // 32. Tasa Pactada Sustit.
      fields[32] = 0; // 33. Aporte Indemnización
      fields[33] = 0; // 34. N° Periodos
      fields[34] = ""; // 35. Desde Sustit.
      fields[35] = ""; // 36. Hasta Sustit.
      fields[36] = ""; // 37. Puesto Trabajo Pesado
      fields[37] = 0; // 38. % Trabajo Pesado

      // 39-55: APVI / APVC / Afiliado Voluntario
      fields[38] = isMain && p.apvMonto > 0 ? w.afpCodigo : "000"; // 39. Cod Inst APVI
      fields[39] = ""; // 40. N° Contrato APVI
      fields[40] = isMain && p.apvMonto > 0 ? "1" : "0"; // 41. Forma Pago APVI
      fields[41] = isMain ? p.apvMonto : 0; // 42. Cotización APVI
      fields[42] = 0; // 43. Depósitos Convenidos
      fields[43] = "000"; // 44. Cod Inst APVC
      fields[44] = ""; // 45. Contrato APVC
      fields[45] = "0"; // 46. Forma Pago APVC
      fields[46] = 0; // 47. Cotiz Trab APVC
      fields[47] = 0; // 48. Cotiz Emp APVC
      for (let i = 48; i <= 54; i++) fields[i] = "";

      // 56-67: IPS / FONASA / Ex Caja
      fields[55] = w.exCajaPrev || "0000"; // 56. Cod Ex Caja
      fields[56] = 0; // 57. Tasa Ex Caja
      fields[57] = 0; // 58. Renta Imp IPS
      fields[58] = 0; // 59. Cotiz Oblig IPS
      fields[59] = 0; // 60. Renta Imp Desahucio
      fields[60] = 0; // 61. Cod Ex Caja Desahucio
      fields[61] = 0; // 62. Tasa Desahucio
      fields[62] = 0; // 63. Cotiz Desahucio
      fields[63] = isMain ? p.saludFonasa : 0; // 64. Cotización FONASA (2.8% o 7%)
      fields[64] = 0; // 65. Cotización ISL
      fields[65] = 0; // 66. Bonificación Ley 15.386
      fields[66] = 0; // 67. Descuento Cargas Fam ISL

      // 68-75: ISAPRE / SALUD
      fields[67] = w.saludCodigo; // 68. Código Institución Salud
      fields[68] = ""; // 69. N° FUN
      fields[69] = isMain ? p.impAfp : 0; // 70. Renta Imponible Isapre
      fields[70] = saludDef.tipo === "ISAPRE" ? (w.pactadoTipo === "UF" ? "2" : "1") : "0"; // 71. Moneda Plan
      fields[71] = saludDef.tipo === "ISAPRE" ? w.pactadoValor : 0; // 72. Cotización Pactada
      fields[72] = isMain ? (saludDef.tipo === "ISAPRE" ? p.saludLegal : 0) : 0; // 73. Cotización Obligatoria Isapre
      fields[73] = isMain ? p.saludAdicional : 0; // 74. Cotización Adicional Voluntaria Isapre
      fields[74] = 0; // 75. Monto GES

      // 76-84: CCAF
      fields[75] = company.tieneCcaf ? company.ccafCodigo : "00"; // 76. Código CCAF
      fields[76] = isMain && company.tieneCcaf ? p.impAfp : 0; // 77. Renta Imponible CCAF
      fields[77] = 0; // 78. Créditos Personales CCAF
      fields[78] = 0; // 79. Descuento Dental CCAF
      fields[79] = 0; // 80. Descuento Leasing CCAF
      fields[80] = 0; // 81. Descuento Seguro Vida CCAF
      fields[81] = 0; // 82. Otros Descuentos CCAF
      fields[82] = isMain ? p.saludCcaf : 0; // 83. Cotización a CCAF No Afiliados Isapre (4.2%)
      fields[83] = 0; // 84. Desc Cargas Fam CCAF

      // 85-88: Mutualidad
      fields[84] = company.mutualCodigo || "01"; // 85. Código Mutualidad
      fields[85] = isMain ? p.impAfp : 0; // 86. Renta Imponible Mutualidad
      fields[86] = isMain ? p.mutualEmpleador : 0; // 87. Cotización Accidente del Trabajo
      fields[87] = "001"; // 88. Sucursal Pago Mutual

      // 89-91: Seguro de Cesantía (AFC)
      fields[88] = isMain ? p.impAfc : 0; // 89. Renta Imponible AFC
      fields[89] = isMain ? p.afcTrab : 0; // 90. Aporte Trabajador AFC
      fields[90] = isMain ? p.afcEmpleador : 0; // 91. Aporte Empleador AFC

      // 92-94: Entidad Pagadora Subsidio & Centro de Costo
      fields[91] = entBody; // 92. RUT Pagadora Subsidio
      fields[92] = entDv; // 93. DV Pagadora Subsidio
      fields[93] = w.seccionCodigo || "01"; // 94. Centro de Costo / Sucursal

      // 95-105: Campos complementarios y Reforma Previsional 2026
      fields[94] = isMain ? p.espectVidaEmp : 0; // 95. Aporte Empleador Expectativa de Vida
      fields[95] = isMain ? p.rentProtegidaEmp : 0; // 96. Aporte Empleador Rentabilidad Protegida
      for (let i = 96; i < 105; i++) fields[i] = "";

      lines.push(fields.map((v) => sanitizeField(v)).join(";"));
    });
  }

  return { content: lines.join("\r\n"), rowCount: lines.length };
}

/**
 * Generates Dirección del Trabajo LRE (Libro de Remuneraciones Electrónico) CSV delimited by `;`
 */
export function generateLreCsv(payrolls: CalculatedPayroll[]): string {
  const header = [
    "1101", // RUT Trabajador
    "1102", // Fecha inicio contrato
    "1103", // Fecha término contrato
    "1105", // Código tipo impuesto/LRE
    "2101", // Sueldo
    "2102", // Sobresueldo (Horas Extras)
    "2105", // Gratificación legal
    "2109", // Tratos / Bonos Cosecha
    "2110", // Otros haberes imponibles
    "2201", // Colación
    "2202", // Movilización
    "2203", // Asignación Familiar
    "3110", // Cotización obligatoria AFP
    "3141", // Cotización obligatoria Salud 7%
    "3143", // Cotización adicional Salud
    "3151", // Seguro Cesantía trabajador
    "3161", // Impuesto Único 2a Categoría
    "3201", // Anticipos
    "5201", // Total Haberes
    "5210", // Total Haberes Imponibles
    "5301", // Total Descuentos
    "5501", // Líquido a Pagar
  ].join(";");

  const rows = payrolls
    .filter((p) => !p.skipped)
    .map((p) =>
      [
        p.worker.rut,
        p.worker.fechaContrato,
        p.worker.fechaFiniquito || "",
        p.worker.codLibroElect || "101",
        p.sueldoBaseProp,
        p.valorHorasExtras,
        p.gratificacion,
        p.tratoCosecha,
        p.otrosImponibles,
        p.colacion,
        p.movilizacion,
        p.asigFamiliar,
        p.afpMonto,
        p.saludLegal,
        p.saludAdicional,
        p.afcTrab,
        p.impuestoUnico,
        p.anticipo,
        p.totalHaberes,
        p.totalImponible,
        p.totalDescuentos,
        p.liquidoPagar,
      ].join(";")
    );

  return "\uFEFF" + [header, ...rows].join("\r\n");
}

export function generateLibroExcelCsv(payrolls: CalculatedPayroll[]): string {
  const header = [
    "RUT",
    "APELLIDO_PATERNO",
    "APELLIDO_MATERNO",
    "NOMBRES",
    "SECCION",
    "CARGO",
    "DIAS",
    "SUELDO_BASE",
    "KG_SOFIA",
    "TRATO_SOFIA",
    "HORAS_EXTRAS",
    "OTROS_IMP",
    "GRATIFICACION",
    "TOTAL_IMPONIBLE",
    "ASIG_FAMILIAR",
    "COLACION",
    "MOVILIZACION",
    "TOTAL_HABERES",
    "AFP",
    "SALUD",
    "AFC",
    "APV",
    "IMPUESTO_UNICO",
    "ANTICIPO",
    "OTROS_DESC",
    "TOTAL_DESCUENTOS",
    "LIQUIDO_PAGAR",
    "COSTO_EMPRESA",
  ].join(";");

  const rows = payrolls
    .filter((p) => !p.skipped)
    .map((p) => {
      const sec = SECCIONES.find((s) => s.codigo === p.worker.seccionCodigo)?.nombre || "";
      const cargo = CARGOS.find((c) => c.codigo === p.worker.cargoCodigo)?.nombre || "";
      return [
        p.worker.rut,
        sanitizeField(p.worker.apellidoPaterno),
        sanitizeField(p.worker.apellidoMaterno),
        sanitizeField(p.worker.nombres),
        sec,
        cargo,
        p.vars.diasTrabajados,
        p.sueldoBaseProp,
        p.vars.sofiaKilos.toFixed(2),
        p.tratoCosecha,
        p.valorHorasExtras,
        p.otrosImponibles,
        p.gratificacion,
        p.totalImponible,
        p.asigFamiliar,
        p.colacion,
        p.movilizacion,
        p.totalHaberes,
        p.afpMonto,
        p.saludTotal,
        p.afcTrab,
        p.apvMonto,
        p.impuestoUnico,
        p.anticipo,
        p.otrosDescuentos + p.ahorroAfp + p.prestamo3Monto,
        p.totalDescuentos,
        p.liquidoPagar,
        p.totalCostoEmpleador,
      ].join(";");
    });

  return "\uFEFF" + [header, ...rows].join("\r\n");
}

export function generateNominaBancariaCsv(
  payrolls: CalculatedPayroll[],
  company: Company,
  period: string
): string {
  const tipoCta: Record<string, string> = {
    "1": "Cuenta Vista / RUT",
    "2": "Cuenta Ahorro",
    "3": "Cuenta Corriente",
    "0": "Sin Cuenta",
  };
  const header = "RUT_BENEFICIARIO;NOMBRE_BENEFICIARIO;BANCO;TIPO_CUENTA;NUMERO_CUENTA;MONTO_CLP;CORREO;GLOSA";
  const rows = payrolls
    .filter((p) => !p.skipped && p.worker.tipoPago === "3")
    .map((p) =>
      [
        p.worker.rut,
        sanitizeField(`${p.worker.nombres} ${p.worker.apellidoPaterno} ${p.worker.apellidoMaterno}`),
        sanitizeField(p.worker.banco),
        tipoCta[p.worker.tipoCuenta] || "Cuenta Vista",
        sanitizeField(p.worker.cuenta),
        p.liquidoPagar,
        sanitizeField(p.worker.correo),
        `Remuneracion ${period} ${sanitizeField(company.razonSocial)}`,
      ].join(";")
    );
  return "\uFEFF" + [header, ...rows].join("\r\n");
}
