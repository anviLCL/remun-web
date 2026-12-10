export interface UserSession {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "OPERADOR" | "LECTURA";
}

export interface Company {
  id: string;
  codigo: string;
  razonSocial: string;
  rut: string;
  giro: string;
  representante: string;
  rutRep: string;
  direccion: string;
  ciudad: string;
  ccafCodigo: string;
  ccafNombre: string;
  tieneCcaf: boolean;
  mutualCodigo: string;
  mutualNombre: string;
  mutualTasa: number;
}

export interface CargaTramo {
  tramo: number;
  desde: number;
  hasta: number;
  valorNormal: number;
  valorEspecial: number;
}

export interface TaxTableUtmRow {
  ln: number;
  desdeUtm: number;
  hastaUtm: number;
  factor: number;
  descuentoUtm: number;
}

export interface PeriodParams {
  uf: number;
  utm: number;
  topeGratificacion: number;
  topeAfpSalud: number;
  topeImpIps: number;
  topeImpAfc: number;
  factorSIS: number;
  pctEspectVida: number;
  pctRentProtegida: number;
  sueldoMinMes: number;
  sueldoMinDia: number;
  smMenorEdad: number;
  facHHMensual: number;
  horasTrabDiario: number;
  codigoAnticipo: number;
  codigoPrest3: number;
  ccafPct: number;
  fonasaPct: number;
  cargasTramos: CargaTramo[];
  taxTableUtm: TaxTableUtmRow[];
}

export interface PeriodRecord {
  id: string;
  companyId: string;
  period: string;
  status: "ABIERTO" | "CERRADO";
  params: PeriodParams;
}

export interface WorkerFlags {
  afectoSIS: boolean;
  onceAniosSC: boolean;
  supervisor: boolean;
  menorEdad: boolean;
  trabAgricola: boolean;
  retJudicial: boolean;
  sueldoEmpresarial: boolean;
  prestamo3: boolean;
  noProcesa: boolean;
  bloqueado: boolean;
}

export interface Worker {
  id: string;
  companyId: string;
  codigo: string;
  rut: string;
  rutNorm: string;
  validaRut: boolean;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  direccion: string;
  ciudad: string;
  nacionalidad: string;
  fechaNacimiento: string;
  sexo: "M" | "F";
  estadoCivil: "S" | "C" | "D" | "V";
  cargasNormales: number;
  cargasEspeciales: number;
  tramo: number;
  sueldoBase: number;
  gratificacionTipo: "LEGAL" | "PACTADA" | "NINGUNA";
  afpCodigo: string;
  ahorroAfp: number;
  apv: number;
  saludCodigo: string;
  pactadoTipo: "PORCENTAJE" | "UF" | "PESOS";
  pactadoValor: number;
  seccionCodigo: string;
  cargoCodigo: string;
  tipoContrato: "Indefinido" | "Plazo Fijo" | "Obra/Faena";
  tipoJornada: string;
  seguroCesantia: boolean;
  fechaContrato: string;
  fechaTermino: string;
  fechaFiniquito: string;
  tipoTrabajador: string;
  exCajaPrev: string;
  regImpositivo: string;
  codLibroElect: string;
  tipoPago: string;
  tipoCuenta: string;
  banco: string;
  cuenta: string;
  correo: string;
  observaciones: string;
  flags: WorkerFlags;
}

export interface PayrollVariable {
  workerId: string;
  diasTrabajados: number;
  horasExtras: number;
  tratoCosecha: number;
  otrosImponibles: number;
  colacion: number;
  movilizacion: number;
  anticipo: number;
  otrosDescuentos: number;
  sofiaKilos: number;
  sofiaDetalle: string;
}

export interface Movement {
  id: string;
  companyId: string;
  period: string;
  workerId: string;
  codigoMov: string;
  fechaDesde: string;
  fechaHasta: string;
  entidadPagadora: string;
  diasEfecto: number;
  glosa: string;
}

export interface SofiaRate {
  id: string;
  companyId: string;
  codigo: string;
  descripcion: string;
  precioKg: number;
  haberCodigo: string;
}

export interface SofiaUpload {
  id: string;
  companyId: string;
  period: string;
  filename: string;
  codigoFruta: string;
  fechaCosecha: string;
  totalRegistros: number;
  totalKilos: number;
  tarifaAplicada: number;
  uploadedBy: string;
  createdAt: string;
}

export interface SofiaEntry {
  id: string;
  uploadId: string;
  companyId: string;
  period: string;
  rutNorm: string;
  rutFmt: string;
  codigoFruta: string;
  fechaCosecha: string;
  kilos: number;
  precioKg: number;
  montoClp: number;
  workerId: string | null;
}

export interface AfpItem {
  codigo: string;
  nombre: string;
  tasa: number;
}

export interface AuditLog {
  id: string;
  userEmail: string;
  companyId: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface CalculatedPayroll {
  worker: Worker;
  vars: PayrollVariable;
  movements: Movement[];
  skipped: boolean;
  sueldoBaseProp: number;
  valorHorasExtras: number;
  tratoCosecha: number;
  otrosImponibles: number;
  gratificacion: number;
  totalImponible: number;
  impAfp: number;
  impAfc: number;
  tramoAsigFam: "A" | "B" | "C" | "D";
  asigFamiliar: number;
  colacion: number;
  movilizacion: number;
  totalNoImponible: number;
  totalHaberes: number;
  afpMonto: number;
  saludLegal: number;
  saludAdicional: number;
  saludTotal: number;
  saludCcaf: number;
  saludFonasa: number;
  afcTrab: number;
  afcEmpleador: number;
  apvMonto: number;
  baseTributable: number;
  impuestoUnico: number;
  totalDescuentosLegales: number;
  anticipo: number;
  prestamo3Monto: number;
  ahorroAfp: number;
  otrosDescuentos: number;
  totalOtrosDescuentos: number;
  totalDescuentos: number;
  liquidoPagar: number;
  sisEmpleador: number;
  espectVidaEmp: number;
  rentProtegidaEmp: number;
  mutualEmpleador: number;
  totalAportesEmpleador: number;
  totalCostoEmpleador: number;
}

export interface BootstrapPayload {
  user: UserSession;
  companies: Company[];
  activeCompany: Company;
  periods: { period: string; status: "ABIERTO" | "CERRADO" }[];
  activePeriod: PeriodRecord;
  afps: AfpItem[];
  workers: Worker[];
  variables: Record<string, PayrollVariable>;
  movements: Movement[];
  sofiaRates: SofiaRate[];
  sofiaUploads: SofiaUpload[];
  sofiaEntries: SofiaEntry[];
  auditLogs: AuditLog[];
}
