import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";
import { DEFAULT_AFPS, DEFAULT_PARAMS_2026_12, DEFAULT_SOFIA_RATES } from "./constants";
import { cleanRut } from "./rut";
import {
  AfpItem,
  AuditLog,
  Company,
  Movement,
  PayrollVariable,
  PeriodParams,
  PeriodRecord,
  SofiaEntry,
  SofiaRate,
  SofiaUpload,
  Worker,
  WorkerFlags,
} from "./types";

const DATA_DIR = process.env.REMUNWEB_DATA_DIR || path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "remunweb.db");

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  if (!fs.existsSync(/*turbopackIgnore: true*/ DATA_DIR)) {
    fs.mkdirSync(/*turbopackIgnore: true*/ DATA_DIR, { recursive: true });
  }
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  initSchema(db);
  seedIfEmpty(db);
  dbInstance = db;
  return db;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'OPERADOR',
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY,
      codigo TEXT UNIQUE NOT NULL,
      razon_social TEXT NOT NULL,
      rut TEXT NOT NULL,
      giro TEXT NOT NULL DEFAULT '',
      representante TEXT NOT NULL DEFAULT '',
      rut_rep TEXT NOT NULL DEFAULT '',
      direccion TEXT NOT NULL DEFAULT '',
      ciudad TEXT NOT NULL DEFAULT '',
      ccaf_codigo TEXT NOT NULL DEFAULT '01',
      ccaf_nombre TEXT NOT NULL DEFAULT 'CCAF Los Andes',
      tiene_ccaf INTEGER NOT NULL DEFAULT 1,
      mutual_codigo TEXT NOT NULL DEFAULT '01',
      mutual_nombre TEXT NOT NULL DEFAULT 'ACHS',
      mutual_tasa REAL NOT NULL DEFAULT 0.93,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS periods (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      period TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ABIERTO',
      params_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(company_id, period)
    );

    CREATE TABLE IF NOT EXISTS afps (
      codigo TEXT PRIMARY KEY,
      nombre TEXT NOT NULL,
      tasa REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workers (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      codigo TEXT NOT NULL,
      rut TEXT NOT NULL,
      rut_norm TEXT NOT NULL,
      valida_rut INTEGER NOT NULL DEFAULT 1,
      nombres TEXT NOT NULL,
      apellido_paterno TEXT NOT NULL,
      apellido_materno TEXT NOT NULL DEFAULT '',
      direccion TEXT NOT NULL DEFAULT '',
      ciudad TEXT NOT NULL DEFAULT '',
      nacionalidad TEXT NOT NULL DEFAULT 'Chilena',
      fecha_nacimiento TEXT NOT NULL DEFAULT '1990-01-01',
      sexo TEXT NOT NULL DEFAULT 'M',
      estado_civil TEXT NOT NULL DEFAULT 'S',
      cargas_normales INTEGER NOT NULL DEFAULT 0,
      cargas_especiales INTEGER NOT NULL DEFAULT 0,
      tramo INTEGER NOT NULL DEFAULT 1,
      sueldo_base INTEGER NOT NULL DEFAULT 553553,
      gratificacion_tipo TEXT NOT NULL DEFAULT 'LEGAL',
      afp_codigo TEXT NOT NULL DEFAULT '34',
      ahorro_afp INTEGER NOT NULL DEFAULT 0,
      apv INTEGER NOT NULL DEFAULT 0,
      salud_codigo TEXT NOT NULL DEFAULT '07',
      pactado_tipo TEXT NOT NULL DEFAULT 'PORCENTAJE',
      pactado_valor REAL NOT NULL DEFAULT 7,
      seccion_codigo TEXT NOT NULL DEFAULT '01',
      cargo_codigo TEXT NOT NULL DEFAULT '101',
      tipo_contrato TEXT NOT NULL DEFAULT 'Obra/Faena',
      tipo_jornada TEXT NOT NULL DEFAULT 'Completa (42h)',
      seguro_cesantia INTEGER NOT NULL DEFAULT 1,
      fecha_contrato TEXT NOT NULL DEFAULT '',
      fecha_termino TEXT NOT NULL DEFAULT '',
      fecha_finiquito TEXT NOT NULL DEFAULT '',
      tipo_trabajador TEXT NOT NULL DEFAULT 'Activo',
      ex_caja_prev TEXT NOT NULL DEFAULT '',
      reg_impositivo TEXT NOT NULL DEFAULT '',
      cod_libro_elect TEXT NOT NULL DEFAULT '101',
      tipo_pago TEXT NOT NULL DEFAULT '3',
      tipo_cuenta TEXT NOT NULL DEFAULT '1',
      banco TEXT NOT NULL DEFAULT 'BancoEstado',
      cuenta TEXT NOT NULL DEFAULT '',
      correo TEXT NOT NULL DEFAULT '',
      observaciones TEXT NOT NULL DEFAULT '',
      flags_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payroll_variables (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      period TEXT NOT NULL,
      worker_id TEXT NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
      dias_trabajados INTEGER NOT NULL DEFAULT 30,
      horas_extras REAL NOT NULL DEFAULT 0,
      trato_cosecha INTEGER NOT NULL DEFAULT 0,
      otros_imponibles INTEGER NOT NULL DEFAULT 0,
      colacion INTEGER NOT NULL DEFAULT 45000,
      movilizacion INTEGER NOT NULL DEFAULT 35000,
      anticipo INTEGER NOT NULL DEFAULT 0,
      otros_descuentos INTEGER NOT NULL DEFAULT 0,
      sofia_kilos REAL NOT NULL DEFAULT 0,
      sofia_detalle TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE(company_id, period, worker_id)
    );

    CREATE TABLE IF NOT EXISTS movements (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      period TEXT NOT NULL,
      worker_id TEXT NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
      codigo_mov TEXT NOT NULL,
      fecha_desde TEXT NOT NULL DEFAULT '',
      fecha_hasta TEXT NOT NULL DEFAULT '',
      entidad_pagadora TEXT NOT NULL DEFAULT '',
      dias_efecto INTEGER NOT NULL DEFAULT 0,
      glosa TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sofia_rates (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      codigo TEXT NOT NULL,
      descripcion TEXT NOT NULL,
      precio_kg INTEGER NOT NULL DEFAULT 0,
      haber_codigo TEXT NOT NULL DEFAULT 'H010',
      UNIQUE(company_id, codigo)
    );

    CREATE TABLE IF NOT EXISTS sofia_uploads (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      period TEXT NOT NULL,
      filename TEXT NOT NULL,
      codigo_fruta TEXT NOT NULL,
      fecha_cosecha TEXT NOT NULL,
      total_registros INTEGER NOT NULL DEFAULT 0,
      total_kilos REAL NOT NULL DEFAULT 0,
      tarifa_aplicada INTEGER NOT NULL DEFAULT 0,
      uploaded_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sofia_entries (
      id TEXT PRIMARY KEY,
      upload_id TEXT NOT NULL REFERENCES sofia_uploads(id) ON DELETE CASCADE,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      period TEXT NOT NULL,
      rut_norm TEXT NOT NULL,
      rut_fmt TEXT NOT NULL,
      codigo_fruta TEXT NOT NULL,
      fecha_cosecha TEXT NOT NULL,
      kilos REAL NOT NULL DEFAULT 0,
      precio_kg INTEGER NOT NULL DEFAULT 0,
      monto_clp INTEGER NOT NULL DEFAULT 0,
      worker_id TEXT,
      UNIQUE(company_id, period, rut_norm, fecha_cosecha, codigo_fruta)
    );

    CREATE TABLE IF NOT EXISTS finiquitos_log (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      worker_id TEXT NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
      causal_codigo TEXT NOT NULL,
      fecha_termino TEXT NOT NULL,
      total_pagar INTEGER NOT NULL,
      detalle_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_email TEXT NOT NULL,
      company_id TEXT NOT NULL,
      action TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

function seedIfEmpty(db: DatabaseSync) {
  const now = new Date().toISOString();

  // Seed AFPs
  const afpCount = Number(db.prepare("SELECT COUNT(*) as c FROM afps").get()?.c || 0);
  if (afpCount === 0) {
    const ins = db.prepare("INSERT INTO afps (codigo, nombre, tasa) VALUES (?, ?, ?)");
    for (const a of DEFAULT_AFPS) ins.run(a.codigo, a.nombre, a.tasa);
  }

  // Seed default Admin User
  const userCount = Number(db.prepare("SELECT COUNT(*) as c FROM users").get()?.c || 0);
  if (userCount === 0) {
    const hash = bcrypt.hashSync("admin123", 10);
    db.prepare(
      "INSERT INTO users (id, email, name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run("u_admin", "admin@agrotrigo.cl", "Administrador RR.HH.", "ADMIN", hash, now);
  }

  // Seed Companies
  const compCount = Number(db.prepare("SELECT COUNT(*) as c FROM companies").get()?.c || 0);
  if (compCount > 0) return;

  const companies = [
    {
      id: "01",
      codigo: "01",
      razonSocial: "AGROTRIGO S.A.",
      rut: "76.412.890-7",
      giro: "Cultivo y cosecha de frutales y cereales",
      representante: "Carlos Eduardo Errázuriz Vial",
      rutRep: "9.845.120-3",
      direccion: "Camino Longitudinal Sur Km 188, Curicó",
      ciudad: "Curicó",
      ccafCodigo: "01",
      ccafNombre: "CCAF Los Andes",
      tieneCcaf: 1,
      mutualCodigo: "01",
      mutualNombre: "ACHS",
      mutualTasa: 0.93,
    },
    {
      id: "02",
      codigo: "02",
      razonSocial: "AGRÍCOLA VALLE SUR LTDA.",
      rut: "77.198.340-5",
      giro: "Producción agrícola y packing",
      representante: "Jorge Luis Matte Silva",
      rutRep: "10.221.450-1",
      direccion: "Ruta 5 Sur Km 250, Talca",
      ciudad: "Talca",
      ccafCodigo: "02",
      ccafNombre: "CCAF La Araucana",
      tieneCcaf: 1,
      mutualCodigo: "03",
      mutualNombre: "IST",
      mutualTasa: 0.93,
    },
    {
      id: "03",
      codigo: "03",
      razonSocial: "LOGÍSTICA DEL MAULE SPA",
      rut: "76.885.120-4",
      giro: "Transporte y servicios agroindustriales",
      representante: "Patricia Elena Larraín Ortiz",
      rutRep: "11.490.882-K",
      direccion: "Av. León Bustos 1420, Linares",
      ciudad: "Linares",
      ccafCodigo: "00",
      ccafNombre: "Sin CCAF",
      tieneCcaf: 0,
      mutualCodigo: "02",
      mutualNombre: "Mutual de Seguridad CChC",
      mutualTasa: 1.27,
    },
  ];

  const insComp = db.prepare(`
    INSERT INTO companies (id, codigo, razon_social, rut, giro, representante, rut_rep, direccion, ciudad, ccaf_codigo, ccaf_nombre, tiene_ccaf, mutual_codigo, mutual_nombre, mutual_tasa, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insPeriod = db.prepare(
    "INSERT INTO periods (id, company_id, period, status, params_json, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  );
  const insRate = db.prepare(
    "INSERT INTO sofia_rates (id, company_id, codigo, descripcion, precio_kg, haber_codigo) VALUES (?, ?, ?, ?, ?, ?)"
  );

  for (const c of companies) {
    insComp.run(
      c.id, c.codigo, c.razonSocial, c.rut, c.giro, c.representante, c.rutRep,
      c.direccion, c.ciudad, c.ccafCodigo, c.ccafNombre, c.tieneCcaf,
      c.mutualCodigo, c.mutualNombre, c.mutualTasa, now
    );
    insPeriod.run(`per_${c.id}_2026-12`, c.id, "2026-12", "ABIERTO", JSON.stringify(DEFAULT_PARAMS_2026_12), now);
    insPeriod.run(
      `per_${c.id}_2026-11`,
      c.id,
      "2026-11",
      "CERRADO",
      JSON.stringify({ ...DEFAULT_PARAMS_2026_12, uf: 41210.45, utm: 72110 }),
      now
    );
    for (const r of DEFAULT_SOFIA_RATES) {
      insRate.run(`rate_${c.id}_${r.codigo}`, c.id, r.codigo, r.descripcion, r.precioKg, r.haberCodigo);
    }
  }

  // Seed Workers (valid Modulo-11 RUTs with Paterno / Materno)
  const seedWorkers = [
    {
      id: "w1", companyId: "01", codigo: "001", rut: "16.482.910-3", nombres: "Juan Carlos", apPat: "Rojas", apMat: "Muñoz",
      dir: "Camino El Almendro Km 4", ciudad: "Curicó", nac: "Chilena", fnac: "1987-04-12", sexo: "M", ec: "C",
      cn: 2, ce: 0, sbase: 560000, afp: "34", aafp: 0, apv: 0, sal: "07", pt: "PORCENTAJE", pv: 7,
      sec: "01", car: "101", tc: "Obra/Faena", fc: "2026-10-15", ft: "2027-03-31", bco: "BancoEstado", cta: "16482910", tcta: "1",
      mail: "jrojas@agrotrigo.cl", obs: "Cuadrilla sector Norte - Cosecha fruta",
      flags: { afectoSIS: true, onceAniosSC: false, supervisor: false, menorEdad: false, trabAgricola: true, retJudicial: false, sueldoEmpresarial: false, prestamo3: false, noProcesa: false, bloqueado: false },
      vars: { dias: 30, he: 6, trato: 0, otrosImp: 0, col: 45000, mov: 35000, ant: 120000, otrosDesc: 0 }
    },
    {
      id: "w2", companyId: "01", codigo: "002", rut: "18.234.511-3", nombres: "María Elena", apPat: "González", apMat: "Soto",
      dir: "Villa Los Robles 214", ciudad: "Molina", nac: "Chilena", fnac: "1993-08-22", sexo: "F", ec: "S",
      cn: 1, ce: 0, sbase: 553553, afp: "33", aafp: 15000, apv: 0, sal: "07", pt: "PORCENTAJE", pv: 7,
      sec: "01", car: "101", tc: "Obra/Faena", fc: "2026-12-02", ft: "2027-02-28", bco: "BancoEstado", cta: "18234511", tcta: "1",
      mail: "mgonzalez@agrotrigo.cl", obs: "Temporera cosecha FG/FE",
      flags: { afectoSIS: true, onceAniosSC: false, supervisor: false, menorEdad: false, trabAgricola: true, retJudicial: false, sueldoEmpresarial: false, prestamo3: false, noProcesa: false, bloqueado: false },
      vars: { dias: 29, he: 4, trato: 0, otrosImp: 0, col: 45000, mov: 35000, ant: 100000, otrosDesc: 0 }
    },
    {
      id: "w3", companyId: "01", codigo: "003", rut: "14.902.318-6", nombres: "Pedro Antonio", apPat: "Valenzuela", apMat: "Díaz",
      dir: "Parcela 12 Santa Rosa", ciudad: "Curicó", nac: "Chilena", fnac: "1981-02-05", sexo: "M", ec: "C",
      cn: 2, ce: 0, sbase: 890000, afp: "08", aafp: 0, apv: 35000, sal: "07", pt: "PORCENTAJE", pv: 7,
      sec: "01", car: "102", tc: "Indefinido", fc: "2014-03-01", ft: "", bco: "BCI", cta: "44982103", tcta: "3",
      mail: "pvalenzuela@agrotrigo.cl", obs: "Jefe de cuadrilla cosecha",
      flags: { afectoSIS: true, onceAniosSC: true, supervisor: true, menorEdad: false, trabAgricola: true, retJudicial: false, sueldoEmpresarial: false, prestamo3: false, noProcesa: false, bloqueado: false },
      vars: { dias: 30, he: 8, trato: 0, otrosImp: 80000, col: 50000, mov: 40000, ant: 200000, otrosDesc: 0 }
    },
    {
      id: "w4", companyId: "01", codigo: "004", rut: "19.541.209-K", nombres: "Camila Fernanda", apPat: "Araya", apMat: "Morales",
      dir: "Av. España 1045", ciudad: "Curicó", nac: "Chilena", fnac: "1997-11-19", sexo: "F", ec: "S",
      cn: 0, ce: 0, sbase: 620000, afp: "35", aafp: 0, apv: 0, sal: "07", pt: "PORCENTAJE", pv: 7,
      sec: "02", car: "103", tc: "Plazo Fijo", fc: "2026-10-01", ft: "2027-04-30", bco: "Banco Santander", cta: "009812344", tcta: "1",
      mail: "caraya@agrotrigo.cl", obs: "Línea 2 Packing",
      flags: { afectoSIS: true, onceAniosSC: false, supervisor: false, menorEdad: false, trabAgricola: true, retJudicial: false, sueldoEmpresarial: false, prestamo3: false, noProcesa: false, bloqueado: false },
      vars: { dias: 26, he: 10, trato: 0, otrosImp: 45000, col: 45000, mov: 35000, ant: 150000, otrosDesc: 0 }
    },
    {
      id: "w5", companyId: "01", codigo: "005", rut: "15.320.774-7", nombres: "Luis Alberto", apPat: "Paredes", apMat: "Contreras",
      dir: "Sector Sarmiento s/n", ciudad: "Curicó", nac: "Chilena", fnac: "1983-06-30", sexo: "M", ec: "C",
      cn: 3, ce: 0, sbase: 760000, afp: "03", aafp: 0, apv: 0, sal: "07", pt: "PORCENTAJE", pv: 7,
      sec: "03", car: "104", tc: "Indefinido", fc: "2019-05-10", ft: "", bco: "Banco de Chile", cta: "0012457801", tcta: "3",
      mail: "lparedes@agrotrigo.cl", obs: "Operador tractor y pulverizadora",
      flags: { afectoSIS: true, onceAniosSC: false, supervisor: false, menorEdad: false, trabAgricola: true, retJudicial: false, sueldoEmpresarial: false, prestamo3: false, noProcesa: false, bloqueado: false },
      vars: { dias: 30, he: 12, trato: 0, otrosImp: 50000, col: 50000, mov: 40000, ant: 180000, otrosDesc: 25000 }
    },
    {
      id: "w6", companyId: "01", codigo: "006", rut: "13.845.102-K", nombres: "Andrea Patricia", apPat: "Fuentes", apMat: "Lagos",
      dir: "Merced 620 Depto 302", ciudad: "Curicó", nac: "Chilena", fnac: "1979-09-14", sexo: "F", ec: "C",
      cn: 1, ce: 0, sbase: 1450000, afp: "05", aafp: 0, apv: 80000, sal: "04", pt: "UF", pv: 4.15,
      sec: "04", car: "106", tc: "Indefinido", fc: "2018-01-15", ft: "", bco: "Banco de Chile", cta: "0098451200", tcta: "3",
      mail: "afuentes@agrotrigo.cl", obs: "Encargada Remuneraciones y RR.HH.",
      flags: { afectoSIS: true, onceAniosSC: false, supervisor: true, menorEdad: false, trabAgricola: false, retJudicial: false, sueldoEmpresarial: false, prestamo3: false, noProcesa: false, bloqueado: false },
      vars: { dias: 30, he: 0, trato: 0, otrosImp: 100000, col: 60000, mov: 50000, ant: 300000, otrosDesc: 0 }
    },
    {
      id: "w7", companyId: "01", codigo: "007", rut: "12.671.409-2", nombres: "Rodrigo Ignacio", apPat: "Vidal", apMat: "Sepúlveda",
      dir: "Los Niches Parcela 7", ciudad: "Curicó", nac: "Chilena", fnac: "1975-12-03", sexo: "M", ec: "C",
      cn: 2, ce: 0, sbase: 2650000, afp: "33", aafp: 0, apv: 150000, sal: "01", pt: "UF", pv: 6.8,
      sec: "04", car: "107", tc: "Indefinido", fc: "2012-08-01", ft: "", bco: "BCI", cta: "77120094", tcta: "3",
      mail: "rvidal@agrotrigo.cl", obs: "Administrador General del Fundo",
      flags: { afectoSIS: true, onceAniosSC: true, supervisor: true, menorEdad: false, trabAgricola: false, retJudicial: false, sueldoEmpresarial: false, prestamo3: false, noProcesa: false, bloqueado: false },
      vars: { dias: 30, he: 0, trato: 0, otrosImp: 250000, col: 80000, mov: 80000, ant: 500000, otrosDesc: 0 }
    },
    {
      id: "w8", companyId: "01", codigo: "008", rut: "24.819.332-8", nombres: "Jean Pierre", apPat: "Joseph", apMat: "",
      dir: "Pasaje La Obra 88", ciudad: "Teno", nac: "Haitiana", fnac: "1994-03-17", sexo: "M", ec: "S",
      cn: 0, ce: 0, sbase: 553553, afp: "35", aafp: 0, apv: 0, sal: "07", pt: "PORCENTAJE", pv: 7,
      sec: "01", car: "101", tc: "Obra/Faena", fc: "2026-11-05", ft: "2027-02-28", bco: "BancoEstado", cta: "24819332", tcta: "1",
      mail: "jpjoseph@gmail.com", obs: "Cosechero temporada alta",
      flags: { afectoSIS: true, onceAniosSC: false, supervisor: false, menorEdad: false, trabAgricola: true, retJudicial: false, sueldoEmpresarial: false, prestamo3: false, noProcesa: false, bloqueado: false },
      vars: { dias: 30, he: 5, trato: 0, otrosImp: 0, col: 45000, mov: 35000, ant: 100000, otrosDesc: 0 }
    },
    {
      id: "w9", companyId: "02", codigo: "001", rut: "17.112.480-8", nombres: "Héctor Mauricio", apPat: "Navarro", apMat: "Pérez",
      dir: "Camino Real 450", ciudad: "Talca", nac: "Chilena", fnac: "1989-07-11", sexo: "M", ec: "C",
      cn: 1, ce: 0, sbase: 610000, afp: "34", aafp: 0, apv: 0, sal: "07", pt: "PORCENTAJE", pv: 7,
      sec: "01", car: "101", tc: "Obra/Faena", fc: "2026-11-01", ft: "2027-03-15", bco: "BancoEstado", cta: "17112480", tcta: "1",
      mail: "hnavarro@vallesur.cl", obs: "Cosecha fruta exportación",
      flags: { afectoSIS: true, onceAniosSC: false, supervisor: false, menorEdad: false, trabAgricola: true, retJudicial: false, sueldoEmpresarial: false, prestamo3: false, noProcesa: false, bloqueado: false },
      vars: { dias: 30, he: 4, trato: 165000, otrosImp: 0, col: 40000, mov: 30000, ant: 120000, otrosDesc: 0 }
    },
    {
      id: "w10", companyId: "02", codigo: "002", rut: "16.905.211-5", nombres: "Claudia Isabel", apPat: "Mendoza", apMat: "Bravo",
      dir: "1 Norte 890", ciudad: "Talca", nac: "Chilena", fnac: "1988-01-29", sexo: "F", ec: "S",
      cn: 2, ce: 0, sbase: 740000, afp: "33", aafp: 0, apv: 0, sal: "07", pt: "PORCENTAJE", pv: 7,
      sec: "02", car: "105", tc: "Indefinido", fc: "2022-04-01", ft: "", bco: "Banco Santander", cta: "007723104", tcta: "3",
      mail: "cmendoza@vallesur.cl", obs: "Control de calidad packing",
      flags: { afectoSIS: true, onceAniosSC: false, supervisor: true, menorEdad: false, trabAgricola: true, retJudicial: false, sueldoEmpresarial: false, prestamo3: false, noProcesa: false, bloqueado: false },
      vars: { dias: 30, he: 6, trato: 0, otrosImp: 60000, col: 45000, mov: 35000, ant: 150000, otrosDesc: 0 }
    },
    {
      id: "w11", companyId: "03", codigo: "001", rut: "15.880.129-9", nombres: "Sergio Alejandro", apPat: "Tapia", apMat: "Herrera",
      dir: "Longitudinal Sur Km 195", ciudad: "Linares", nac: "Chilena", fnac: "1984-10-08", sexo: "M", ec: "C",
      cn: 1, ce: 0, sbase: 980000, afp: "08", aafp: 0, apv: 0, sal: "07", pt: "PORCENTAJE", pv: 7,
      sec: "03", car: "104", tc: "Indefinido", fc: "2021-06-01", ft: "", bco: "BCI", cta: "33901122", tcta: "3",
      mail: "stapia@logmaule.cl", obs: "Conductor camión frigorífico",
      flags: { afectoSIS: true, onceAniosSC: false, supervisor: false, menorEdad: false, trabAgricola: false, retJudicial: false, sueldoEmpresarial: false, prestamo3: false, noProcesa: false, bloqueado: false },
      vars: { dias: 30, he: 14, trato: 0, otrosImp: 90000, col: 60000, mov: 50000, ant: 250000, otrosDesc: 0 }
    },
  ];

  const insW = db.prepare(`
    INSERT INTO workers (
      id, company_id, codigo, rut, rut_norm, valida_rut, nombres, apellido_paterno, apellido_materno,
      direccion, ciudad, nacionalidad, fecha_nacimiento, sexo, estado_civil,
      cargas_normales, cargas_especiales, tramo, sueldo_base, gratificacion_tipo,
      afp_codigo, ahorro_afp, apv, salud_codigo, pactado_tipo, pactado_valor,
      seccion_codigo, cargo_codigo, tipo_contrato, tipo_jornada, seguro_cesantia,
      fecha_contrato, fecha_termino, fecha_finiquito, tipo_trabajador, ex_caja_prev, reg_impositivo, cod_libro_elect,
      tipo_pago, tipo_cuenta, banco, cuenta, correo, observaciones, flags_json, created_at
    ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'LEGAL', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Completa (42h)', 1, ?, ?, '', 'Activo', '', '', '101', '3', ?, ?, ?, ?, ?, ?, ?)
  `);
  const insVar = db.prepare(`
    INSERT INTO payroll_variables (id, company_id, period, worker_id, dias_trabajados, horas_extras, trato_cosecha, otros_imponibles, colacion, movilizacion, anticipo, otros_descuentos, sofia_kilos, sofia_detalle, updated_at)
    VALUES (?, ?, '2026-12', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '', ?)
  `);

  for (const w of seedWorkers) {
    insW.run(
      w.id, w.companyId, w.codigo, w.rut, cleanRut(w.rut), w.nombres, w.apPat, w.apMat,
      w.dir, w.ciudad, w.nac, w.fnac, w.sexo, w.ec,
      w.cn, w.ce, w.sbase, w.afp, w.aafp, w.apv, w.sal, w.pt, w.pv,
      w.sec, w.car, w.tc, w.fc, w.ft, w.tcta, w.bco, w.cta, w.mail, w.obs,
      JSON.stringify(w.flags), now
    );
    insVar.run(
      `pv_${w.id}_2026-12`, w.companyId, w.id, w.vars.dias, w.vars.he, w.vars.trato,
      w.vars.otrosImp, w.vars.col, w.vars.mov, w.vars.ant, w.vars.otrosDesc, now
    );
  }

  // Seed initial Previred movements
  const insMov = db.prepare(
    "INSERT INTO movements (id, company_id, period, worker_id, codigo_mov, fecha_desde, fecha_hasta, entidad_pagadora, dias_efecto, glosa, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );
  insMov.run("m1", "01", "2026-12", "w2", "7", "2026-12-02", "", "", 0, "Contratación temporera cosecha FG/FE", now);
  insMov.run("m2", "01", "2026-12", "w4", "3", "2026-12-10", "2026-12-13", "61.603.000-0", 4, "Licencia médica común (4 días) - FONASA", now);
}

// =========================================================================
// MAPPERS & QUERY HELPERS
// =========================================================================
export function mapCompany(r: Record<string, unknown>): Company {
  return {
    id: String(r.id),
    codigo: String(r.codigo),
    razonSocial: String(r.razon_social),
    rut: String(r.rut),
    giro: String(r.giro || ""),
    representante: String(r.representante || ""),
    rutRep: String(r.rut_rep || ""),
    direccion: String(r.direccion || ""),
    ciudad: String(r.ciudad || ""),
    ccafCodigo: String(r.ccaf_codigo || "00"),
    ccafNombre: String(r.ccaf_nombre || "Sin CCAF"),
    tieneCcaf: Boolean(r.tiene_ccaf),
    mutualCodigo: String(r.mutual_codigo || "01"),
    mutualNombre: String(r.mutual_nombre || "ACHS"),
    mutualTasa: Number(r.mutual_tasa ?? 0.93),
  };
}

export function mapWorker(r: Record<string, unknown>): Worker {
  return {
    id: String(r.id),
    companyId: String(r.company_id),
    codigo: String(r.codigo),
    rut: String(r.rut),
    rutNorm: String(r.rut_norm),
    validaRut: Boolean(r.valida_rut),
    nombres: String(r.nombres),
    apellidoPaterno: String(r.apellido_paterno),
    apellidoMaterno: String(r.apellido_materno || ""),
    direccion: String(r.direccion || ""),
    ciudad: String(r.ciudad || ""),
    nacionalidad: String(r.nacionalidad || "Chilena"),
    fechaNacimiento: String(r.fecha_nacimiento || ""),
    sexo: (r.sexo === "F" ? "F" : "M"),
    estadoCivil: (["S", "C", "D", "V"].includes(String(r.estado_civil)) ? String(r.estado_civil) : "S") as Worker["estadoCivil"],
    cargasNormales: Number(r.cargas_normales || 0),
    cargasEspeciales: Number(r.cargas_especiales || 0),
    tramo: Number(r.tramo || 1),
    sueldoBase: Number(r.sueldo_base || 0),
    gratificacionTipo: (r.gratificacion_tipo || "LEGAL") as Worker["gratificacionTipo"],
    afpCodigo: String(r.afp_codigo || "34"),
    ahorroAfp: Number(r.ahorro_afp || 0),
    apv: Number(r.apv || 0),
    saludCodigo: String(r.salud_codigo || "07"),
    pactadoTipo: (r.pactado_tipo || "PORCENTAJE") as Worker["pactadoTipo"],
    pactadoValor: Number(r.pactado_valor ?? 7),
    seccionCodigo: String(r.seccion_codigo || "01"),
    cargoCodigo: String(r.cargo_codigo || "101"),
    tipoContrato: (r.tipo_contrato || "Obra/Faena") as Worker["tipoContrato"],
    tipoJornada: String(r.tipo_jornada || "Completa (42h)"),
    seguroCesantia: Boolean(r.seguro_cesantia),
    fechaContrato: String(r.fecha_contrato || ""),
    fechaTermino: String(r.fecha_termino || ""),
    fechaFiniquito: String(r.fecha_finiquito || ""),
    tipoTrabajador: String(r.tipo_trabajador || "Activo"),
    exCajaPrev: String(r.ex_caja_prev || ""),
    regImpositivo: String(r.reg_impositivo || ""),
    codLibroElect: String(r.cod_libro_elect || "101"),
    tipoPago: String(r.tipo_pago || "3"),
    tipoCuenta: String(r.tipo_cuenta || "1"),
    banco: String(r.banco || "BancoEstado"),
    cuenta: String(r.cuenta || ""),
    correo: String(r.correo || ""),
    observaciones: String(r.observaciones || ""),
    flags: JSON.parse(String(r.flags_json || "{}")) as WorkerFlags,
  };
}

export function logAudit(userEmail: string, companyId: string, action: string, detail: string) {
  const db = getDb();
  db.prepare(
    "INSERT INTO audit_logs (id, user_email, company_id, action, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(`aud_${crypto.randomUUID().slice(0, 8)}`, userEmail, companyId, action, detail, new Date().toISOString());
}

export function loadWorkspaceData(companyIdParam?: string, periodParam?: string) {
  const db = getDb();
  const companies = db.prepare("SELECT * FROM companies ORDER BY codigo ASC").all().map(mapCompany);
  const activeCompany = companies.find((c) => c.id === companyIdParam) || companies[0];

  const periodRows = db
    .prepare("SELECT * FROM periods WHERE company_id = ? ORDER BY period DESC")
    .all(activeCompany.id);

  let activePeriodRow = periodRows.find((r) => String(r.period) === periodParam) || periodRows[0];
  if (!activePeriodRow) {
    const defPer = "2026-12";
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO periods (id, company_id, period, status, params_json, created_at) VALUES (?, ?, ?, 'ABIERTO', ?, ?)"
    ).run(`per_${activeCompany.id}_${defPer}`, activeCompany.id, defPer, JSON.stringify(DEFAULT_PARAMS_2026_12), now);
    activePeriodRow = db
      .prepare("SELECT * FROM periods WHERE company_id = ? AND period = ?")
      .get(activeCompany.id, defPer)!;
    periodRows.push(activePeriodRow);
  }

  const activePeriod: PeriodRecord = {
    id: String(activePeriodRow.id),
    companyId: String(activePeriodRow.company_id),
    period: String(activePeriodRow.period),
    status: (activePeriodRow.status === "CERRADO" ? "CERRADO" : "ABIERTO"),
    params: JSON.parse(String(activePeriodRow.params_json)) as PeriodParams,
  };

  const periods = periodRows.map((r) => ({
    period: String(r.period),
    status: (r.status === "CERRADO" ? "CERRADO" : "ABIERTO") as "ABIERTO" | "CERRADO",
  }));

  const afps: AfpItem[] = db
    .prepare("SELECT * FROM afps ORDER BY codigo ASC")
    .all()
    .map((r) => ({ codigo: String(r.codigo), nombre: String(r.nombre), tasa: Number(r.tasa) }));

  const workers = db
    .prepare("SELECT * FROM workers WHERE company_id = ? ORDER BY codigo ASC")
    .all(activeCompany.id)
    .map(mapWorker);

  const varRows = db
    .prepare("SELECT * FROM payroll_variables WHERE company_id = ? AND period = ?")
    .all(activeCompany.id, activePeriod.period);
  const variables: Record<string, PayrollVariable> = {};
  for (const r of varRows) {
    const wid = String(r.worker_id);
    variables[wid] = {
      workerId: wid,
      diasTrabajados: Number(r.dias_trabajados),
      horasExtras: Number(r.horas_extras),
      tratoCosecha: Number(r.trato_cosecha),
      otrosImponibles: Number(r.otros_imponibles),
      colacion: Number(r.colacion),
      movilizacion: Number(r.movilizacion),
      anticipo: Number(r.anticipo),
      otrosDescuentos: Number(r.otros_descuentos),
      sofiaKilos: Number(r.sofia_kilos),
      sofiaDetalle: String(r.sofia_detalle || ""),
    };
  }

  const movements: Movement[] = db
    .prepare("SELECT * FROM movements WHERE company_id = ? AND period = ? ORDER BY created_at DESC")
    .all(activeCompany.id, activePeriod.period)
    .map((r) => ({
      id: String(r.id),
      companyId: String(r.company_id),
      period: String(r.period),
      workerId: String(r.worker_id),
      codigoMov: String(r.codigo_mov),
      fechaDesde: String(r.fecha_desde || ""),
      fechaHasta: String(r.fecha_hasta || ""),
      entidadPagadora: String(r.entidad_pagadora || ""),
      diasEfecto: Number(r.dias_efecto || 0),
      glosa: String(r.glosa || ""),
    }));

  const sofiaRates: SofiaRate[] = db
    .prepare("SELECT * FROM sofia_rates WHERE company_id = ? ORDER BY codigo ASC")
    .all(activeCompany.id)
    .map((r) => ({
      id: String(r.id),
      companyId: String(r.company_id),
      codigo: String(r.codigo),
      descripcion: String(r.descripcion),
      precioKg: Number(r.precio_kg),
      haberCodigo: String(r.haber_codigo || "H010"),
    }));

  const sofiaUploads: SofiaUpload[] = db
    .prepare("SELECT * FROM sofia_uploads WHERE company_id = ? AND period = ? ORDER BY created_at DESC")
    .all(activeCompany.id, activePeriod.period)
    .map((r) => ({
      id: String(r.id),
      companyId: String(r.company_id),
      period: String(r.period),
      filename: String(r.filename),
      codigoFruta: String(r.codigo_fruta),
      fechaCosecha: String(r.fecha_cosecha),
      totalRegistros: Number(r.total_registros),
      totalKilos: Number(r.total_kilos),
      tarifaAplicada: Number(r.tarifa_aplicada),
      uploadedBy: String(r.uploaded_by || ""),
      createdAt: String(r.created_at),
    }));

  // Keep sofia_entries worker_id synchronized with existing workers
  const workerByRut = new Map(workers.map((w) => [w.rutNorm, w.id]));
  const sofiaEntries: SofiaEntry[] = db
    .prepare("SELECT * FROM sofia_entries WHERE company_id = ? AND period = ? ORDER BY fecha_cosecha ASC")
    .all(activeCompany.id, activePeriod.period)
    .map((r) => {
      const rutNorm = String(r.rut_norm);
      return {
        id: String(r.id),
        uploadId: String(r.upload_id),
        companyId: String(r.company_id),
        period: String(r.period),
        rutNorm,
        rutFmt: String(r.rut_fmt),
        codigoFruta: String(r.codigo_fruta),
        fechaCosecha: String(r.fecha_cosecha),
        kilos: Number(r.kilos),
        precioKg: Number(r.precio_kg),
        montoClp: Number(r.monto_clp),
        workerId: workerByRut.get(rutNorm) || null,
      };
    });

  const auditLogs: AuditLog[] = db
    .prepare("SELECT * FROM audit_logs WHERE company_id = ? ORDER BY created_at DESC LIMIT 30")
    .all(activeCompany.id)
    .map((r) => ({
      id: String(r.id),
      userEmail: String(r.user_email),
      companyId: String(r.company_id),
      action: String(r.action),
      detail: String(r.detail),
      createdAt: String(r.created_at),
    }));

  return {
    companies,
    activeCompany,
    periods,
    activePeriod,
    afps,
    workers,
    variables,
    movements,
    sofiaRates,
    sofiaUploads,
    sofiaEntries,
    auditLogs,
  };
}
