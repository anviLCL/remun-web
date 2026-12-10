"use client";

import { authFetch } from "@/lib/apiClient";

import { useState } from "react";
import { CheckCircle2, Printer } from "lucide-react";
import { CARGOS, FINIQUITO_CAUSALES } from "@/lib/constants";
import { computeFiniquito } from "@/lib/payroll";
import { fmtCLP, fmtDateCL } from "@/lib/rut";
import { BootstrapPayload, CalculatedPayroll } from "@/lib/types";

interface Props {
  data: BootstrapPayload;
  payrolls: CalculatedPayroll[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: "success" | "error" | "warning") => void;
}

export default function FiniquitosView({ data, payrolls, onRefresh, onToast }: Props) {
  const [workerId, setWorkerId] = useState(data.workers[0]?.id || "");
  const [causalCodigo, setCausalCodigo] = useState("159-5");
  const [fechaTermino, setFechaTermino] = useState(`${data.activePeriod.period}-30`);
  const [diasVacacionesTomados, setDiasVacacionesTomados] = useState(0);
  const [diasInhabilesVac, setDiasInhabilesVac] = useState(2);
  const [avisoPrevioDado, setAvisoPrevioDado] = useState(true);
  const [descuentoAfcEmp, setDescuentoAfcEmp] = useState(0);
  const [otrosHaberesFin, setOtrosHaberesFin] = useState(0);
  const [otrosDescuentosFin, setOtrosDescuentosFin] = useState(0);
  const [ministroFe, setMinistroFe] = useState(`Inspección del Trabajo / Notaría Pública de ${data.activeCompany.ciudad}`);
  const [busy, setBusy] = useState(false);

  const p = payrolls.find((x) => x.worker.id === workerId) || payrolls[0];
  if (!p) {
    return <div className="p-6 text-center text-xs text-slate-500">Sin trabajadores en la empresa.</div>;
  }

  const w = p.worker;
  const c = data.activeCompany;
  const calc = computeFiniquito(p, data.activePeriod.params, {
    causalCodigo,
    fechaTermino,
    diasVacacionesTomados,
    diasInhabilesVac,
    avisoPrevioDado,
    descuentoAfcEmp,
    otrosHaberesFin,
    otrosDescuentosFin,
  });

  async function handlePersistFiniquito() {
    setBusy(true);
    try {
      const res = await authFetch("/api/finiquitos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: c.id,
          period: data.activePeriod.period,
          workerId: w.id,
          causalCodigo,
          causalArticulo: calc.causal.articulo,
          fechaTermino,
          totalPagar: calc.totalAPagar,
          detalle: calc,
          registerPrevired: true,
        }),
      });
      if (!res.ok) throw new Error("Error al guardar finiquito");
      await onRefresh();
      onToast(`Finiquito guardado y Movimiento de Retiro Previred (Cód. 2) registrado para ${w.nombres} ${w.apellidoPaterno}.`);
    } catch (e) {
      onToast(String(e), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Finiquitos de Trabajadores — {c.razonSocial}</h1>
          <p className="text-xs text-slate-500">
            Cálculo legal Chile (Art. 159 / 160 / 161 / 163 obra o faena), impresión oficial y registro directo del retiro en Previred (Cód. 2).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={handlePersistFiniquito} disabled={busy} className="rw-btn-secondary">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            Guardar y Registrar Retiro Previred (Cód. 2)
          </button>
          <button onClick={() => window.print()} className="rw-btn-primary">
            <Printer className="w-4 h-4" />
            Imprimir / PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 text-xs no-print">
          <h2 className="text-sm font-semibold border-b border-slate-200 pb-2 text-slate-900">Calculadora Legal</h2>
          <div>
            <label className="rw-label">Trabajador</label>
            <select value={w.id} onChange={(e) => setWorkerId(e.target.value)} className="rw-input">
              {data.workers.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.rut} — {x.nombres} {x.apellidoPaterno}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="rw-label">Causal Legal</label>
            <select value={causalCodigo} onChange={(e) => setCausalCodigo(e.target.value)} className="rw-input">
              {FINIQUITO_CAUSALES.map((x) => (
                <option key={x.codigo} value={x.codigo}>
                  {x.articulo} — {x.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="rw-label">Fecha Ingreso</label>
              <input readOnly value={fmtDateCL(w.fechaContrato)} className="rw-input font-mono bg-slate-50" />
            </div>
            <div>
              <label className="rw-label">Fecha Término *</label>
              <input type="date" value={fechaTermino} onChange={(e) => setFechaTermino(e.target.value)} className="rw-input" />
            </div>
            <div>
              <label className="rw-label">Días Vac. Tomados</label>
              <input type="number" step="0.5" min={0} value={diasVacacionesTomados} onChange={(e) => setDiasVacacionesTomados(Number(e.target.value) || 0)} className="rw-input font-mono" />
            </div>
            <div>
              <label className="rw-label">Días Inhábiles Vac.</label>
              <input type="number" min={0} value={diasInhabilesVac} onChange={(e) => setDiasInhabilesVac(Number(e.target.value) || 0)} className="rw-input font-mono" />
            </div>
          </div>

          {calc.causal.avisoPrevio && (
            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={avisoPrevioDado} onChange={(e) => setAvisoPrevioDado(e.target.checked)} className="accent-teal-700" />
                <span>Se dio aviso previo de 30 días</span>
              </label>
              <div>
                <label className="rw-label">Descuento Aporte Empleador AFC</label>
                <input type="number" min={0} value={descuentoAfcEmp} onChange={(e) => setDescuentoAfcEmp(Number(e.target.value) || 0)} className="rw-input font-mono" />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="rw-label">Otros Haberes</label>
              <input type="number" min={0} value={otrosHaberesFin} onChange={(e) => setOtrosHaberesFin(Number(e.target.value) || 0)} className="rw-input font-mono" />
            </div>
            <div>
              <label className="rw-label">Otros Descuentos</label>
              <input type="number" min={0} value={otrosDescuentosFin} onChange={(e) => setOtrosDescuentosFin(Number(e.target.value) || 0)} className="rw-input font-mono" />
            </div>
          </div>
          <div>
            <label className="rw-label">Ministro de Fe</label>
            <input value={ministroFe} onChange={(e) => setMinistroFe(e.target.value)} className="rw-input" />
          </div>
        </div>

        <div id="print-document-area" className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-4 text-xs leading-relaxed text-slate-800">
          <div className="text-center border-b border-slate-200 pb-3">
            <div className="text-base font-bold uppercase text-slate-900">FINIQUITO DE CONTRATO DE TRABAJO</div>
            <div className="text-slate-500">
              {c.razonSocial} · RUT {c.rut}
            </div>
          </div>

          <p>
            En <strong>{c.ciudad}</strong>, a <strong>{fmtDateCL(fechaTermino)}</strong>, entre{" "}
            <strong>{c.razonSocial}</strong>, RUT <strong>{c.rut}</strong>, representada por{" "}
            <strong>{c.representante}</strong>, y don(ña){" "}
            <strong>
              {w.nombres} {w.apellidoPaterno} {w.apellidoMaterno}
            </strong>
            , RUT <strong>{w.rut}</strong>, quien se desempeñó como{" "}
            <strong>{CARGOS.find((x) => x.codigo === w.cargoCodigo)?.nombre}</strong> ({w.tipoContrato}) desde el{" "}
            <strong>{fmtDateCL(w.fechaContrato)}</strong> hasta el <strong>{fmtDateCL(fechaTermino)}</strong>{" "}
            (antigüedad: <strong>{calc.years} años, {calc.remMonths} meses y {calc.remDays} días</strong>), se pone término
            a la relación laboral por <strong>{calc.causal.articulo}</strong> del Código del Trabajo (
            <em>{calc.causal.nombre}</em>).
          </p>

          <div className="border border-slate-200 rounded-md overflow-hidden">
            <div className="px-3 py-2 bg-slate-50 font-semibold border-b border-slate-200 flex justify-between">
              <span>DETALLE DE LIQUIDACIÓN DE FINIQUITO</span>
              <span className="font-mono text-slate-500">
                Base: {fmtCLP(calc.baseRemun)} ({fmtCLP(calc.valorDia)}/día)
              </span>
            </div>
            <div className="p-3 space-y-1.5">
              <div className="flex justify-between">
                <span>
                  Feriado Legal / Proporcional ({calc.diasHabilesPendientes} háb. + {diasInhabilesVac} inháb. ={" "}
                  {calc.diasTotalesVac} días)
                </span>
                <span className="font-mono tabular-nums font-medium">{fmtCLP(calc.montoFeriado)}</span>
              </div>
              {calc.montoIndemAnios > 0 && (
                <div className="flex justify-between">
                  <span>Indemnización por Años de Servicio ({calc.aniosIndem} años)</span>
                  <span className="font-mono tabular-nums font-medium">{fmtCLP(calc.montoIndemAnios)}</span>
                </div>
              )}
              {calc.montoAvisoPrevio > 0 && (
                <div className="flex justify-between">
                  <span>Indemnización Sustitutiva Aviso Previo</span>
                  <span className="font-mono tabular-nums font-medium">{fmtCLP(calc.montoAvisoPrevio)}</span>
                </div>
              )}
              {calc.montoIndemObra > 0 && (
                <div className="flex justify-between">
                  <span>Indemnización Obra o Faena Art. 163 ({calc.diasIndemObra} días)</span>
                  <span className="font-mono tabular-nums font-medium">{fmtCLP(calc.montoIndemObra)}</span>
                </div>
              )}
              {calc.otrosHab > 0 && (
                <div className="flex justify-between">
                  <span>Otros Haberes</span>
                  <span className="font-mono tabular-nums font-medium">{fmtCLP(calc.otrosHab)}</span>
                </div>
              )}
              {calc.descAfc > 0 && (
                <div className="flex justify-between text-red-700">
                  <span>(-) Descuento Aporte Empleador AFC</span>
                  <span className="font-mono tabular-nums">-{fmtCLP(calc.descAfc)}</span>
                </div>
              )}
              {calc.otrosDesc > 0 && (
                <div className="flex justify-between text-red-700">
                  <span>(-) Otros Descuentos</span>
                  <span className="font-mono tabular-nums">-{fmtCLP(calc.otrosDesc)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2.5 mt-2 border-t-2 border-slate-300 text-sm font-bold">
                <span>TOTAL LÍQUIDO A PAGAR</span>
                <span className="font-mono tabular-nums text-teal-700">{fmtCLP(calc.totalAPagar)}</span>
              </div>
            </div>
          </div>

          <p>
            El Trabajador recibe a su entera satisfacción la suma de <strong>{fmtCLP(calc.totalAPagar)}</strong>,
            otorgando el más amplio y completo finiquito respecto de las obligaciones laborales y previsionales, sin
            perjuicio de la facultad legal de formular reserva de derechos ante Ministro de Fe:{" "}
            <strong>{ministroFe}</strong>.
          </p>

          <div className="grid grid-cols-3 gap-6 pt-12 text-center">
            <div className="border-t border-slate-300 pt-2">
              <div className="font-semibold text-slate-900">{c.representante}</div>
              <div className="text-slate-500">Empleador</div>
            </div>
            <div className="border-t border-slate-300 pt-2">
              <div className="font-semibold text-slate-900">
                {w.nombres} {w.apellidoPaterno}
              </div>
              <div className="text-slate-500">Trabajador · RUT {w.rut}</div>
            </div>
            <div className="border-t border-slate-300 pt-2">
              <div className="font-semibold text-slate-900">Ministro de Fe</div>
              <div className="text-slate-500">Timbre y Firma</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
