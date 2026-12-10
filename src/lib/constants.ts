import { AfpItem, PeriodParams } from "./types";

export const DEFAULT_PARAMS_2026_12: PeriodParams = {
  uf: 41439.89,
  utm: 72440,
  topeGratificacion: 219115,
  topeAfpSalud: 90,
  topeImpIps: 60,
  topeImpAfc: 135.2,
  factorSIS: 1.79,
  pctEspectVida: 0.71,
  pctRentProtegida: 0.9,
  sueldoMinMes: 553553,
  sueldoMinDia: 0,
  smMenorEdad: 412938,
  facHHMensual: 0.0079545,
  horasTrabDiario: 0,
  codigoAnticipo: 311,
  codigoPrest3: 0,
  ccafPct: 4.2,
  fonasaPct: 2.8,
  cargasTramos: [
    { tramo: 1, desde: 0, hasta: 649039, valorNormal: 22061, valorEspecial: 44122 },
    { tramo: 2, desde: 649040, hasta: 947990, valorNormal: 13870, valorEspecial: 27740 },
    { tramo: 3, desde: 947991, hasta: 1478539, valorNormal: 4382, valorEspecial: 8764 },
    { tramo: 4, desde: 1478540, hasta: 100000000, valorNormal: 0, valorEspecial: 0 },
  ],
  taxTableUtm: [
    { ln: 1, desdeUtm: 0.0, hastaUtm: 13.5, factor: 0.0, descuentoUtm: 0.0 },
    { ln: 2, desdeUtm: 13.5, hastaUtm: 30.0, factor: 0.04, descuentoUtm: 0.54 },
    { ln: 3, desdeUtm: 30.0, hastaUtm: 50.0, factor: 0.08, descuentoUtm: 1.74 },
    { ln: 4, desdeUtm: 50.0, hastaUtm: 70.0, factor: 0.135, descuentoUtm: 4.49 },
    { ln: 5, desdeUtm: 70.0, hastaUtm: 90.0, factor: 0.23, descuentoUtm: 11.14 },
    { ln: 6, desdeUtm: 90.0, hastaUtm: 120.0, factor: 0.304, descuentoUtm: 17.8 },
    { ln: 7, desdeUtm: 120.0, hastaUtm: 310.0, factor: 0.35, descuentoUtm: 23.32 },
    { ln: 8, desdeUtm: 310.0, hastaUtm: 900.0, factor: 0.4, descuentoUtm: 38.82 },
  ],
};

export const DEFAULT_AFPS: AfpItem[] = [
  { codigo: "03", nombre: "AFP Capital", tasa: 11.44 },
  { codigo: "05", nombre: "AFP Cuprum", tasa: 11.44 },
  { codigo: "08", nombre: "AFP Provida", tasa: 11.45 },
  { codigo: "29", nombre: "AFP PlanVital", tasa: 11.16 },
  { codigo: "33", nombre: "AFP Habitat", tasa: 11.27 },
  { codigo: "34", nombre: "AFP Modelo", tasa: 10.58 },
  { codigo: "35", nombre: "AFP Uno", tasa: 10.46 },
];

export const SALUD_LIST = [
  { codigo: "07", nombre: "FONASA", tipo: "FONASA" as const },
  { codigo: "01", nombre: "Banmédica", tipo: "ISAPRE" as const },
  { codigo: "02", nombre: "Consalud", tipo: "ISAPRE" as const },
  { codigo: "03", nombre: "Vida Tres", tipo: "ISAPRE" as const },
  { codigo: "04", nombre: "Colmena Golden Cross", tipo: "ISAPRE" as const },
  { codigo: "05", nombre: "Cruz Blanca", tipo: "ISAPRE" as const },
  { codigo: "10", nombre: "Nueva Masvida", tipo: "ISAPRE" as const },
  { codigo: "11", nombre: "Esencial", tipo: "ISAPRE" as const },
];

export const CCAF_LIST = [
  { codigo: "01", nombre: "CCAF Los Andes", tieneCcaf: true },
  { codigo: "02", nombre: "CCAF La Araucana", tieneCcaf: true },
  { codigo: "03", nombre: "CCAF Los Héroes", tieneCcaf: true },
  { codigo: "05", nombre: "CCAF 18 de Septiembre", tieneCcaf: true },
  { codigo: "00", nombre: "Sin CCAF", tieneCcaf: false },
];

export const MUTUAL_LIST = [
  { codigo: "01", nombre: "ACHS", tasa: 0.93 },
  { codigo: "02", nombre: "Mutual de Seguridad CChC", tasa: 0.93 },
  { codigo: "03", nombre: "IST", tasa: 0.93 },
  { codigo: "00", nombre: "ISL (Instituto de Seguridad Laboral)", tasa: 0.93 },
];

export const BANCOS = [
  "BancoEstado",
  "Banco de Chile",
  "BCI",
  "Banco Santander",
  "Scotiabank",
  "Itaú",
  "Banco Falabella",
  "Banco BICE",
];

export const SECCIONES = [
  { codigo: "01", nombre: "Cosecha Fruta" },
  { codigo: "02", nombre: "Packing y Embalaje" },
  { codigo: "03", nombre: "Maquinaria y Riego" },
  { codigo: "04", nombre: "Administración" },
];

export const CARGOS = [
  { codigo: "101", nombre: "Cosechero Temporero" },
  { codigo: "102", nombre: "Jefe de Cuadrilla" },
  { codigo: "103", nombre: "Embalador(a) Packing" },
  { codigo: "104", nombre: "Operador Tractor / Maquinaria" },
  { codigo: "105", nombre: "Control de Calidad" },
  { codigo: "106", nombre: "Administrativo RR.HH." },
  { codigo: "107", nombre: "Administrador de Fundo" },
];

export const CODIGOS_HABERES = {
  imponibles: [
    { codigo: "H001", nombre: "Sueldo Base", lre: "2101" },
    { codigo: "H002", nombre: "Horas Extras 50%", lre: "2102" },
    { codigo: "H003", nombre: "Gratificación Legal (Art. 50)", lre: "2105" },
    { codigo: "H010", nombre: "Trato / Bono Cosecha (Sofía)", lre: "2109" },
    { codigo: "H012", nombre: "Bono Producción / Calidad", lre: "2110" },
    { codigo: "H015", nombre: "Semana Corrida", lre: "2113" },
  ],
  noImponibles: [
    { codigo: "N001", nombre: "Asignación Colación", lre: "2201" },
    { codigo: "N002", nombre: "Asignación Movilización", lre: "2202" },
    { codigo: "N003", nombre: "Asignación Familiar (Cargas)", lre: "2203" },
    { codigo: "N004", nombre: "Viático Faena Agrícola", lre: "2204" },
  ],
  descuentos: [
    { codigo: "311", nombre: "Anticipo de Remuneraciones", lre: "3201" },
    { codigo: "315", nombre: "Préstamo Empresa / Cuota", lre: "3202" },
    { codigo: "320", nombre: "Retención Judicial", lre: "3205" },
    { codigo: "325", nombre: "Préstamo Solidario 3%", lre: "3161" },
    { codigo: "330", nombre: "Seguro Complementario Salud", lre: "3209" },
  ],
};

export const PREVIRED_MOV_CODES = [
  { codigo: "0", nombre: "Sin Movimiento en el Mes" },
  { codigo: "1", nombre: "Contratación a Plazo Indefinido" },
  { codigo: "2", nombre: "Retiro / Término de Contrato" },
  { codigo: "3", nombre: "Subsidio por Incapacidad Laboral (Licencia Médica)" },
  { codigo: "4", nombre: "Permiso Sin Goce de Sueldos" },
  { codigo: "5", nombre: "Incorporación en el Lugar de Trabajo" },
  { codigo: "6", nombre: "Accidentes del Trabajo (Mutual / ISL)" },
  { codigo: "7", nombre: "Contratación a Plazo Fijo / Obra o Faena" },
  { codigo: "8", nombre: "Cambio Contrato Plazo Fijo a Indefinido" },
  { codigo: "11", nombre: "Otros Movimientos (Ausentismos)" },
  { codigo: "12", nombre: "Reliquidación, Premio o Bono" },
  { codigo: "13", nombre: "Suspensión Temporal de Contrato" },
];

export const FINIQUITO_CAUSALES = [
  { codigo: "159-1", articulo: "Art. 159 N° 1", nombre: "Mutuo acuerdo de las partes", indAnios: false, avisoPrevio: false, indObra: false },
  { codigo: "159-2", articulo: "Art. 159 N° 2", nombre: "Renuncia del trabajador", indAnios: false, avisoPrevio: false, indObra: false },
  { codigo: "159-4", articulo: "Art. 159 N° 4", nombre: "Vencimiento del plazo convenido", indAnios: false, avisoPrevio: false, indObra: false },
  { codigo: "159-5", articulo: "Art. 159 N° 5", nombre: "Conclusión del trabajo o servicio (Término Cosecha / Faena)", indAnios: false, avisoPrevio: false, indObra: true },
  { codigo: "160-7", articulo: "Art. 160 N° 7", nombre: "Incumplimiento grave de las obligaciones del contrato", indAnios: false, avisoPrevio: false, indObra: false },
  { codigo: "161-1", articulo: "Art. 161 Inc. 1°", nombre: "Necesidades de la empresa, establecimiento o servicio", indAnios: true, avisoPrevio: true, indObra: false },
];

export const DEFAULT_SOFIA_RATES = [
  { codigo: "FE", descripcion: "Cosecha Fruta Exportación (FE)", precioKg: 750, haberCodigo: "H010" },
  { codigo: "FG", descripcion: "Cosecha Fruta Grande / Granel (FG)", precioKg: 650, haberCodigo: "H010" },
  { codigo: "FQ", descripcion: "Cosecha Fruta Quinta / IQF (FQ)", precioKg: 520, haberCodigo: "H010" },
];
