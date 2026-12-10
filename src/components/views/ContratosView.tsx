"use client";

import { authFetch } from "@/lib/apiClient";

import { useState } from "react";
import { Printer, UserCheck } from "lucide-react";
import { CARGOS, SALUD_LIST, SECCIONES } from "@/lib/constants";
import { fmtCLP, fmtDateCL } from "@/lib/rut";
import { BootstrapPayload } from "@/lib/types";

interface Props {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: "success" | "error" | "warning") => void;
}

export default function ContratosView({ data, onRefresh, onToast }: Props) {
  const [workerId, setWorkerId] = useState(data.workers[0]?.id || "");
  const [faenaDetalle, setFaenaDetalle] = useState("Cosecha y recolección de fruta por kilogramos (Códigos FE / FG / FQ)");
  const [horario, setHorario] = useState("Lunes a Viernes de 08:00 a 16:30 hrs y Sábado de 08:00 a 13:00 hrs (42 hrs semanales, con 30 min colación)");
  const [colacion, setColacion] = useState(45000);
  const [movilizacion, setMovilizacion] = useState(35000);
  const [tratoClausula, setTratoClausula] = useState(
    "Adicionalmente se pagará bono/trato de cosecha según kilogramos recolectados diariamente en Sistema Sofía conforme al tarifario vigente por código (FE, FG, FQ)."
  );

  const w = data.workers.find((x) => x.id === workerId) || data.workers[0];
  if (!w) {
    return <div className="p-6 text-center text-xs text-slate-500">Agrega un trabajador primero para emitir contratos.</div>;
  }

  const c = data.activeCompany;
  const cargo = CARGOS.find((x) => x.codigo === w.cargoCodigo)?.nombre || "Trabajador";
  const seccion = SECCIONES.find((x) => x.codigo === w.seccionCodigo)?.nombre || "";
  const afp = data.afps.find((a) => a.codigo === w.afpCodigo)?.nombre || "";
  const salud = SALUD_LIST.find((s) => s.codigo === w.saludCodigo)?.nombre || "FONASA";

  async function registerAltaPrevired() {
    const cod = w.tipoContrato === "Indefinido" ? "1" : "7";
    const res = await authFetch("/api/movements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companyId: c.id,
        period: data.activePeriod.period,
        workerId: w.id,
        codigoMov: cod,
        fechaDesde: w.fechaContrato || `${data.activePeriod.period}-01`,
        fechaHasta: "",
        entidadPagadora: "",
        diasEfecto: 0,
        glosa: `Alta contrato ${w.tipoContrato} emitida desde Contratos`,
      }),
    });
    if (res.ok) {
      await onRefresh();
      onToast(`Movimiento de Alta Previred Cód. [${cod}] registrado en BD.`);
    }
  }

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Contratos de Trabajo — {c.razonSocial}</h1>
          <p className="text-xs text-slate-500">
            Emite contratos chilenos (Obra/Faena Agrícola, Plazo Fijo e Indefinido) listos para imprimir o guardar PDF.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={registerAltaPrevired} className="rw-btn-secondary">
            <UserCheck className="w-4 h-4" />
            Registrar Alta Previred
          </button>
          <button onClick={() => window.print()} className="rw-btn-primary">
            <Printer className="w-4 h-4" />
            Imprimir / PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 text-xs no-print">
          <h2 className="text-sm font-semibold border-b border-slate-200 pb-2 text-slate-900">Parámetros del Contrato</h2>
          <div>
            <label className="rw-label">Trabajador</label>
            <select value={w.id} onChange={(e) => setWorkerId(e.target.value)} className="rw-input">
              {data.workers.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.rut} — {x.nombres} {x.apellidoPaterno} ({x.tipoContrato})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="rw-label">Detalle Obra / Faena / Labores</label>
            <textarea rows={2} value={faenaDetalle} onChange={(e) => setFaenaDetalle(e.target.value)} className="rw-input" />
          </div>
          <div>
            <label className="rw-label">Distribución de Jornada</label>
            <textarea rows={2} value={horario} onChange={(e) => setHorario(e.target.value)} className="rw-input" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="rw-label">Colación</label>
              <input type="number" value={colacion} onChange={(e) => setColacion(Number(e.target.value) || 0)} className="rw-input font-mono" />
            </div>
            <div>
              <label className="rw-label">Movilización</label>
              <input type="number" value={movilizacion} onChange={(e) => setMovilizacion(Number(e.target.value) || 0)} className="rw-input font-mono" />
            </div>
          </div>
          <div>
            <label className="rw-label">Cláusula Trato / Sistema Sofía</label>
            <textarea rows={3} value={tratoClausula} onChange={(e) => setTratoClausula(e.target.value)} className="rw-input" />
          </div>
        </div>

        <div id="print-document-area" className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-4 text-xs leading-relaxed text-slate-800">
          <div className="text-center border-b border-slate-200 pb-3">
            <div className="text-base font-bold uppercase text-slate-900">
              CONTRATO DE TRABAJO ({w.tipoContrato.toUpperCase()})
            </div>
            <div className="text-slate-500">
              {c.razonSocial} · RUT {c.rut}
            </div>
          </div>

          <p>
            En <strong>{c.ciudad}</strong>, a <strong>{fmtDateCL(w.fechaContrato)}</strong>, entre{" "}
            <strong>{c.razonSocial}</strong>, RUT <strong>{c.rut}</strong>, representada legalmente por don(ña){" "}
            <strong>{c.representante}</strong>, RUT <strong>{c.rutRep}</strong>, domiciliados en {c.direccion}, en
            adelante <em>&quot;el Empleador&quot;</em>; y don(ña){" "}
            <strong>
              {w.nombres} {w.apellidoPaterno} {w.apellidoMaterno}
            </strong>
            , nacionalidad <strong>{w.nacionalidad}</strong>, nacido(a) el <strong>{fmtDateCL(w.fechaNacimiento)}</strong>,
            RUT <strong>{w.rut}</strong>, domiciliado(a) en {w.direccion}, comuna de {w.ciudad}, en adelante{" "}
            <em>&quot;el Trabajador&quot;</em>, se conviene el siguiente Contrato de Trabajo:
          </p>

          <p>
            <strong>PRIMERO (Servicios y lugar):</strong> El Trabajador se desempeñará como <strong>{cargo}</strong> en la
            sección <strong>{seccion}</strong>, realizando las labores de: {faenaDetalle}, en las dependencias y predios
            ubicados en {c.direccion}.
          </p>

          <p>
            <strong>SEGUNDO (Jornada):</strong> La jornada ordinaria será de <strong>{w.tipoJornada}</strong>, distribuida
            de la siguiente manera: {horario}. En faenas agrícolas regirán asimismo las normas especiales de los Arts. 88 y
            89 del Código del Trabajo.
          </p>

          <p>
            <strong>TERCERO (Remuneración):</strong> Sueldo base mensual de <strong>{fmtCLP(w.sueldoBase)}</strong>, más
            Gratificación Legal (Art. 50 Código del Trabajo). {w.flags.trabAgricola ? tratoClausula : ""} Además percibirá
            asignaciones no imponibles de Colación por <strong>{fmtCLP(colacion)}</strong> y Movilización por{" "}
            <strong>{fmtCLP(movilizacion)}</strong> proporcionales a los días trabajados. Pago mediante transferencia a{" "}
            {w.banco}, Cuenta N° <strong>{w.cuenta || "por informar"}</strong>.
          </p>

          <p>
            <strong>CUARTO (Duración):</strong>{" "}
            {w.tipoContrato === "Obra/Faena"
              ? `Contrato por Obra o Faena transitoria agrícola (Art. 93 y ss. Código del Trabajo) iniciado el ${fmtDateCL(w.fechaContrato)} hasta la conclusión de la faena indicada.`
              : w.tipoContrato === "Plazo Fijo"
              ? `Contrato a Plazo Fijo desde el ${fmtDateCL(w.fechaContrato)} hasta el ${fmtDateCL(w.fechaTermino) || "fecha de vencimiento pactada"}.`
              : `Contrato de duración Indefinida a contar del ${fmtDateCL(w.fechaContrato)}.`}
          </p>

          <p>
            <strong>QUINTO (Previsión):</strong> Afiliado a <strong>{afp}</strong> y sistema de salud{" "}
            <strong>{salud}</strong>, con Seguro de Cesantía (AFC) y cobertura contra accidentes del trabajo en{" "}
            <strong>{c.mutualNombre}</strong>.
          </p>

          <div className="grid grid-cols-2 gap-10 pt-12 text-center">
            <div className="border-t border-slate-300 pt-2">
              <div className="font-semibold text-slate-900">{c.representante}</div>
              <div className="text-slate-500">p.p. {c.razonSocial}</div>
            </div>
            <div className="border-t border-slate-300 pt-2">
              <div className="font-semibold text-slate-900">
                {w.nombres} {w.apellidoPaterno} {w.apellidoMaterno}
              </div>
              <div className="text-slate-500">Trabajador · RUT {w.rut}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
