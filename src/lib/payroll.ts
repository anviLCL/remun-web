import { FINIQUITO_CAUSALES, SALUD_LIST } from "./constants";
import {
  AfpItem,
  CalculatedPayroll,
  Company,
  Movement,
  PayrollVariable,
  PeriodParams,
  Worker,
} from "./types";

export function getTaxTablePesos(params: PeriodParams) {
  const utm = Number(params.utm) || 72440;
  return params.taxTableUtm.map((row, idx) => ({
    ...row,
    desdePesos: idx === 0 ? 1 : Math.round(row.desdeUtm * utm) + 1,
    hastaPesos: Math.round(row.hastaUtm * utm),
    descuentoPesos: Math.round(row.descuentoUtm * utm),
  }));
}

export function defaultPayrollVariable(workerId: string): PayrollVariable {
  return {
    workerId,
    diasTrabajados: 30,
    horasExtras: 0,
    tratoCosecha: 0,
    otrosImponibles: 0,
    colacion: 45000,
    movilizacion: 35000,
    anticipo: 0,
    otrosDescuentos: 0,
    sofiaKilos: 0,
    sofiaDetalle: "",
  };
}

export function calculatePayroll(
  worker: Worker,
  varsInput: PayrollVariable | undefined,
  company: Company,
  params: PeriodParams,
  afps: AfpItem[],
  movements: Movement[]
): CalculatedPayroll {
  const vars = varsInput || defaultPayrollVariable(worker.id);

  if (worker.flags.noProcesa || worker.flags.bloqueado) {
    return {
      worker,
      vars,
      movements,
      skipped: true,
      sueldoBaseProp: 0,
      valorHorasExtras: 0,
      tratoCosecha: 0,
      otrosImponibles: 0,
      gratificacion: 0,
      totalImponible: 0,
      impAfp: 0,
      impAfc: 0,
      tramoAsigFam: "D",
      asigFamiliar: 0,
      colacion: 0,
      movilizacion: 0,
      totalNoImponible: 0,
      totalHaberes: 0,
      afpMonto: 0,
      saludLegal: 0,
      saludAdicional: 0,
      saludTotal: 0,
      saludCcaf: 0,
      saludFonasa: 0,
      afcTrab: 0,
      afcEmpleador: 0,
      apvMonto: 0,
      baseTributable: 0,
      impuestoUnico: 0,
      totalDescuentosLegales: 0,
      anticipo: 0,
      prestamo3Monto: 0,
      ahorroAfp: 0,
      otrosDescuentos: 0,
      totalOtrosDescuentos: 0,
      totalDescuentos: 0,
      liquidoPagar: 0,
      sisEmpleador: 0,
      espectVidaEmp: 0,
      rentProtegidaEmp: 0,
      mutualEmpleador: 0,
      totalAportesEmpleador: 0,
      totalCostoEmpleador: 0,
    };
  }

  const dias = Math.max(0, Math.min(30, Number(vars.diasTrabajados) || 0));
  const sueldoBaseProp = Math.round(((Number(worker.sueldoBase) || 0) / 30) * dias);
  const valorHorasExtras = Math.round(
    (Number(worker.sueldoBase) || 0) *
      (Number(params.facHHMensual) || 0.0079545) *
      (Number(vars.horasExtras) || 0)
  );
  const tratoCosecha = Math.round(Number(vars.tratoCosecha) || 0);
  const otrosImponibles = Math.round(Number(vars.otrosImponibles) || 0);

  const baseGrat = sueldoBaseProp + valorHorasExtras + tratoCosecha + otrosImponibles;
  let gratificacion = 0;
  if (worker.gratificacionTipo === "LEGAL") {
    const topeProp = Math.round(((Number(params.topeGratificacion) || 219115) / 30) * dias);
    gratificacion = Math.min(Math.round(baseGrat * 0.25), topeProp);
  } else if (worker.gratificacionTipo === "PACTADA") {
    gratificacion = Math.round(((Number(params.topeGratificacion) || 219115) / 30) * dias);
  }

  const totalImponible =
    sueldoBaseProp + valorHorasExtras + tratoCosecha + otrosImponibles + gratificacion;

  const topeAfpPesos = Math.round(
    (Number(params.topeAfpSalud) || 90) * (Number(params.uf) || 41439.89)
  );
  const topeAfcPesos = Math.round(
    (Number(params.topeImpAfc) || 135.2) * (Number(params.uf) || 41439.89)
  );
  const impAfp = Math.min(totalImponible, topeAfpPesos);
  const impAfc = Math.min(totalImponible, topeAfcPesos);

  // Cargas Familiares
  const tramoObj =
    params.cargasTramos.find((t) => totalImponible >= t.desde && totalImponible <= t.hasta) ||
    params.cargasTramos[3];
  const tramoLetters: ("A" | "B" | "C" | "D")[] = ["A", "B", "C", "D"];
  const tramoAsigFam = tramoLetters[(tramoObj?.tramo || 4) - 1] || "D";
  const valorCargaNorm = tramoObj ? Number(tramoObj.valorNormal) || 0 : 0;
  const valorCargaEsp = tramoObj ? Number(tramoObj.valorEspecial) || valorCargaNorm * 2 : 0;
  const asigFamiliar =
    (Number(worker.cargasNormales) || 0) * valorCargaNorm +
    (Number(worker.cargasEspeciales) || 0) * valorCargaEsp;

  const colacion = Math.round(((Number(vars.colacion) || 0) / 30) * dias);
  const movilizacion = Math.round(((Number(vars.movilizacion) || 0) / 30) * dias);
  const totalNoImponible = asigFamiliar + colacion + movilizacion;
  const totalHaberes = totalImponible + totalNoImponible;

  // AFP
  const afp = afps.find((a) => a.codigo === worker.afpCodigo) || afps[0] || { codigo: "34", nombre: "AFP Modelo", tasa: 10.58 };
  const afpMonto = Math.round(impAfp * (afp.tasa / 100));

  // Salud
  const salud = SALUD_LIST.find((s) => s.codigo === worker.saludCodigo) || SALUD_LIST[0];
  const saludLegal = Math.round(impAfp * 0.07);
  let saludTotal = saludLegal;
  if (salud.tipo === "ISAPRE") {
    let pactadoCLP = saludLegal;
    if (worker.pactadoTipo === "UF") {
      pactadoCLP = Math.round((Number(worker.pactadoValor) || 0) * (Number(params.uf) || 41439.89));
    } else if (worker.pactadoTipo === "PESOS") {
      pactadoCLP = Math.round(Number(worker.pactadoValor) || 0);
    } else {
      pactadoCLP = Math.round(impAfp * ((Number(worker.pactadoValor) || 7) / 100));
    }
    saludTotal = Math.max(saludLegal, pactadoCLP);
  }
  const saludAdicional = Math.max(0, saludTotal - saludLegal);

  let saludCcaf = 0;
  let saludFonasa = 0;
  if (salud.tipo === "FONASA") {
    if (company.tieneCcaf) {
      saludCcaf = Math.round(impAfp * ((Number(params.ccafPct) || 4.2) / 100));
      saludFonasa = Math.max(0, saludTotal - saludCcaf);
    } else {
      saludFonasa = saludTotal;
    }
  }

  // AFC
  let afcTrab = 0;
  let afcEmpleador = 0;
  if (worker.seguroCesantia) {
    if (worker.flags.onceAniosSC) {
      afcTrab = 0;
      afcEmpleador = Math.round(impAfc * 0.008);
    } else if (worker.tipoContrato === "Indefinido") {
      afcTrab = Math.round(impAfc * 0.006);
      afcEmpleador = Math.round(impAfc * 0.024);
    } else {
      afcTrab = 0;
      afcEmpleador = Math.round(impAfc * 0.03);
    }
  }

  const apvMonto = Math.round(Number(worker.apv) || 0);
  const baseTributable = Math.max(0, totalImponible - afpMonto - saludLegal - afcTrab - apvMonto);
  const taxRows = getTaxTablePesos(params);
  const taxRow =
    taxRows.find((r) => baseTributable >= r.desdePesos && baseTributable <= r.hastaPesos) ||
    taxRows[taxRows.length - 1];
  const impuestoUnico = taxRow
    ? Math.max(0, Math.round(baseTributable * taxRow.factor - taxRow.descuentoPesos))
    : 0;

  const totalDescuentosLegales = afpMonto + saludTotal + afcTrab + apvMonto + impuestoUnico;
  const anticipo = Math.round(Number(vars.anticipo) || 0);
  const prestamo3Monto = worker.flags.prestamo3 ? Math.round(baseTributable * 0.03) : 0;
  const ahorroAfp = Math.round(Number(worker.ahorroAfp) || 0);
  const otrosDescuentos = Math.round(Number(vars.otrosDescuentos) || 0);
  const totalOtrosDescuentos = anticipo + prestamo3Monto + ahorroAfp + otrosDescuentos;

  const totalDescuentos = totalDescuentosLegales + totalOtrosDescuentos;
  const liquidoPagar = totalHaberes - totalDescuentos;

  // Aportes Empleador (SIS + Reforma Previsional 2026 + Mutual)
  const sisEmpleador = worker.flags.afectoSIS
    ? Math.round(impAfp * ((Number(params.factorSIS) || 1.79) / 100))
    : 0;
  const espectVidaEmp = Math.round(impAfp * ((Number(params.pctEspectVida) || 0.71) / 100));
  const rentProtegidaEmp = Math.round(impAfp * ((Number(params.pctRentProtegida) || 0.9) / 100));
  const mutualEmpleador = Math.round(impAfp * ((Number(company.mutualTasa) || 0.93) / 100));
  const totalAportesEmpleador =
    sisEmpleador + afcEmpleador + espectVidaEmp + rentProtegidaEmp + mutualEmpleador;
  const totalCostoEmpleador = totalHaberes + totalAportesEmpleador;

  return {
    worker,
    vars,
    movements,
    skipped: false,
    sueldoBaseProp,
    valorHorasExtras,
    tratoCosecha,
    otrosImponibles,
    gratificacion,
    totalImponible,
    impAfp,
    impAfc,
    tramoAsigFam,
    asigFamiliar,
    colacion,
    movilizacion,
    totalNoImponible,
    totalHaberes,
    afpMonto,
    saludLegal,
    saludAdicional,
    saludTotal,
    saludCcaf,
    saludFonasa,
    afcTrab,
    afcEmpleador,
    apvMonto,
    baseTributable,
    impuestoUnico,
    totalDescuentosLegales,
    anticipo,
    prestamo3Monto,
    ahorroAfp,
    otrosDescuentos,
    totalOtrosDescuentos,
    totalDescuentos,
    liquidoPagar,
    sisEmpleador,
    espectVidaEmp,
    rentProtegidaEmp,
    mutualEmpleador,
    totalAportesEmpleador,
    totalCostoEmpleador,
  };
}

export interface FiniquitoParams {
  causalCodigo: string;
  fechaTermino: string;
  diasVacacionesTomados: number;
  diasInhabilesVac: number;
  avisoPrevioDado: boolean;
  descuentoAfcEmp: number;
  otrosHaberesFin: number;
  otrosDescuentosFin: number;
}

export function computeFiniquito(
  payroll: CalculatedPayroll,
  params: PeriodParams,
  input: FiniquitoParams
) {
  const w = payroll.worker;
  const causal = FINIQUITO_CAUSALES.find((x) => x.codigo === input.causalCodigo) || FINIQUITO_CAUSALES[3];
  const dInicio = new Date((w.fechaContrato || "2026-01-01") + "T00:00:00");
  const dFin = new Date((input.fechaTermino || "2026-12-30") + "T00:00:00");
  const diffDays = Math.max(1, Math.round((dFin.getTime() - dInicio.getTime()) / 86400000) + 1);
  const totalMonths = diffDays / 30.4375;
  const years = Math.floor(diffDays / 365);
  const remMonths = Math.floor((diffDays % 365) / 30);
  const remDays = (diffDays % 365) % 30;

  const tope90Uf = Math.round(90 * params.uf);
  const baseRemun = Math.min(
    tope90Uf,
    Math.max(w.sueldoBase, payroll.totalImponible + payroll.colacion + payroll.movilizacion)
  );
  const valorDia = Math.round(baseRemun / 30);

  const diasHabilesDevengados = Number((totalMonths * 1.25).toFixed(2));
  const diasHabilesPendientes = Math.max(
    0,
    Number((diasHabilesDevengados - (Number(input.diasVacacionesTomados) || 0)).toFixed(2))
  );
  const diasTotalesVac = Number(
    (
      diasHabilesPendientes +
      (diasHabilesPendientes > 0 ? Number(input.diasInhabilesVac) || 0 : 0)
    ).toFixed(2)
  );
  const montoFeriado = Math.round(diasTotalesVac * valorDia);

  let aniosIndem = 0;
  let montoIndemAnios = 0;
  if (causal.indAnios && diffDays >= 365) {
    aniosIndem = Math.min(11, years + (remMonths >= 6 ? 1 : 0));
    montoIndemAnios = aniosIndem * baseRemun;
  }

  const montoAvisoPrevio = causal.avisoPrevio && !input.avisoPrevioDado ? baseRemun : 0;

  let diasIndemObra = 0;
  let montoIndemObra = 0;
  if (causal.indObra && w.tipoContrato === "Obra/Faena" && diffDays >= 30) {
    diasIndemObra = Number((Math.floor(totalMonths) * 2.5).toFixed(1));
    montoIndemObra = Math.round(diasIndemObra * valorDia);
  }

  const otrosHab = Math.round(Number(input.otrosHaberesFin) || 0);
  const descAfc = causal.indAnios ? Math.round(Number(input.descuentoAfcEmp) || 0) : 0;
  const otrosDesc = Math.round(Number(input.otrosDescuentosFin) || 0);

  const totalHaberesFin = montoFeriado + montoIndemAnios + montoAvisoPrevio + montoIndemObra + otrosHab;
  const totalDescuentosFin = descAfc + otrosDesc;
  const totalAPagar = Math.max(0, totalHaberesFin - totalDescuentosFin);

  return {
    causal,
    diffDays,
    years,
    remMonths,
    remDays,
    baseRemun,
    valorDia,
    diasHabilesDevengados,
    diasHabilesPendientes,
    diasTotalesVac,
    montoFeriado,
    aniosIndem,
    montoIndemAnios,
    montoAvisoPrevio,
    diasIndemObra,
    montoIndemObra,
    otrosHab,
    descAfc,
    otrosDesc,
    totalHaberesFin,
    totalDescuentosFin,
    totalAPagar,
  };
}
