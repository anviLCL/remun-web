"use client";

import { authFetch } from "@/lib/apiClient";

import { useState } from "react";
import { Printer, SlidersHorizontal } from "lucide-react";
import { CARGOS, SALUD_LIST, SECCIONES } from "@/lib/constants";
import { fmtCLP, fmtNum, periodLabel } from "@/lib/rut";
import { BootstrapPayload, CalculatedPayroll, PayrollVariable } from "@/lib/types";

interface Props {
  data: BootstrapPayload;
  payrolls: CalculatedPayroll[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: "success" | "error" | "warning") => void;
}

export default function LiquidacionesView({ data, payrolls, onRefresh, onToast }: Props) {
  const [editTarget, setEditTarget] = useState<CalculatedPayroll | null>(null);
  const [formVars, setFormVars] = useState<PayrollVariable | null>(null);
  const [payslipTarget, setPayslipTarget] = useState<CalculatedPayroll | null>(null);
  const [busy, setBusy] = useState(false);

  const active = payrolls.filter((p) => !p.skipped);
  const sumImp = active.reduce((s, p) => s + p.totalImponible, 0);
  const sumNoImp = active.reduce((s, p) => s + p.totalNoImponible, 0);
  const sumDesc = active.reduce((s, p) => s + p.totalDescuentos, 0);
  const sumLiq = active.reduce((s, p) => s + p.liquidoPagar, 0);

  async function handleSaveVars(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget || !formVars) return;
    setBusy(true);
    try {
      const res = await authFetch("/api/variables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: data.activeCompany.id,
          period: data.activePeriod.period,
          ...formVars,
        }),
      });
      if (!res.ok) throw new Error("Error al guardar variables");
      setEditTarget(null);
      await onRefresh();
      onToast("Variables mensuales guardadas y liquidación recalculada.");
    } catch (err) {
      onToast(String(err), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Liquidaciones de Remuneraciones — {periodLabel(data.activePeriod.period)}
          </h1>
          <p className="text-xs text-slate-500">
            Cálculo en tiempo real con persistencia SQLite. Edita días, horas extras, tratos Sofía o anticipos e imprime comprobantes oficiales.
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="text-left py-2.5 px-3">RUT / Trabajador</th>
                <th className="text-left py-2.5 px-3">Sección</th>
                <th className="text-right py-2.5 px-2">Días</th>
                <th className="text-right py-2.5 px-2">S. Base</th>
                <th className="text-right py-2.5 px-2">Trato Sofía</th>
                <th className="text-right py-2.5 px-2">H. Extras</th>
                <th className="text-right py-2.5 px-2">Gratific.</th>
                <th className="text-right py-2.5 px-2">Total Imp.</th>
                <th className="text-right py-2.5 px-2">No Imp.</th>
                <th className="text-right py-2.5 px-2">Desctos.</th>
                <th className="text-right py-2.5 px-3">Líquido</th>
                <th className="text-right py-2.5 px-3">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {payrolls.map((p) => {
                const afpName = data.afps.find((a) => a.codigo === p.worker.afpCodigo)?.nombre.replace("AFP ", "") || "";
                const secName = SECCIONES.find((s) => s.codigo === p.worker.seccionCodigo)?.nombre || "";
                return (
                  <tr key={p.worker.id} className={`border-t border-slate-200 hover:bg-slate-50/70 ${p.skipped ? "opacity-50" : ""}`}>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">
                        {p.worker.nombres} {p.worker.apellidoPaterno} {p.worker.apellidoMaterno}
                      </div>
                      <div className="font-mono text-slate-500">
                        {p.worker.rut} ·{" "}
                        {p.movements.length > 0 ? (
                          <span className="text-amber-700 font-semibold">
                            Mov[{p.movements.map((m) => m.codigoMov).join(",")}]
                          </span>
                        ) : (
                          afpName
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{secName}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{p.vars.diasTrabajados}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{fmtCLP(p.sueldoBaseProp)}</td>
                    <td className={`py-2.5 px-2 text-right font-mono tabular-nums ${p.tratoCosecha > 0 ? "text-emerald-700 font-semibold" : "text-slate-400"}`}>
                      {fmtCLP(p.tratoCosecha)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{fmtCLP(p.valorHorasExtras)}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{fmtCLP(p.gratificacion)}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums font-medium">{fmtCLP(p.totalImponible)}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{fmtCLP(p.totalNoImponible)}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-red-700">-{fmtCLP(p.totalDescuentos)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-teal-700">
                      {fmtCLP(p.liquidoPagar)}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1">
                      <button
                        onClick={() => {
                          setEditTarget(p);
                          setFormVars({ ...p.vars });
                        }}
                        className="rw-btn-secondary !px-2 !py-1 text-xs"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        Variables
                      </button>
                      <button onClick={() => setPayslipTarget(p)} className="rw-btn-primary !px-2 !py-1 text-xs">
                        Liquidación
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-slate-50 font-semibold border-t-2 border-slate-200">
              <tr>
                <td colSpan={7} className="py-2.5 px-3 text-right text-slate-700">
                  TOTALES ({active.length} trabajadores):
                </td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums">{fmtCLP(sumImp)}</td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums">{fmtCLP(sumNoImp)}</td>
                <td className="py-2.5 px-2 text-right font-mono tabular-nums text-red-700">-{fmtCLP(sumDesc)}</td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-teal-700">{fmtCLP(sumLiq)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Edit Variables Modal */}
      {editTarget && formVars && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={(e) => e.target === e.currentTarget && setEditTarget(null)}
        >
          <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-sm text-slate-900">
                  Variables Mensuales — {editTarget.worker.nombres} {editTarget.worker.apellidoPaterno}
                </h3>
                <p className="text-xs text-slate-500">
                  RUT {editTarget.worker.rut} · Sueldo Base: {fmtCLP(editTarget.worker.sueldoBase)}
                </p>
              </div>
              <button onClick={() => setEditTarget(null)} className="rw-btn-secondary !px-2 !py-1">✕</button>
            </div>
            <form onSubmit={handleSaveVars} className="p-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="rw-label">Días Trabajados (máx. 30)</label>
                  <input type="number" min={0} max={30} value={formVars.diasTrabajados} onChange={(e) => setFormVars({ ...formVars, diasTrabajados: Number(e.target.value) || 0 })} className="rw-input font-mono" />
                </div>
                <div>
                  <label className="rw-label">Horas Extras 50%</label>
                  <input type="number" step="0.5" min={0} value={formVars.horasExtras} onChange={(e) => setFormVars({ ...formVars, horasExtras: Number(e.target.value) || 0 })} className="rw-input font-mono" />
                </div>
                <div>
                  <label className="rw-label">Trato Cosecha Sofía (H010)</label>
                  <input type="number" min={0} value={formVars.tratoCosecha} onChange={(e) => setFormVars({ ...formVars, tratoCosecha: Number(e.target.value) || 0 })} className="rw-input font-mono" />
                </div>
                <div>
                  <label className="rw-label">Otros Haberes Imponibles</label>
                  <input type="number" min={0} value={formVars.otrosImponibles} onChange={(e) => setFormVars({ ...formVars, otrosImponibles: Number(e.target.value) || 0 })} className="rw-input font-mono" />
                </div>
                <div>
                  <label className="rw-label">Asignación Colación</label>
                  <input type="number" min={0} value={formVars.colacion} onChange={(e) => setFormVars({ ...formVars, colacion: Number(e.target.value) || 0 })} className="rw-input font-mono" />
                </div>
                <div>
                  <label className="rw-label">Asignación Movilización</label>
                  <input type="number" min={0} value={formVars.movilizacion} onChange={(e) => setFormVars({ ...formVars, movilizacion: Number(e.target.value) || 0 })} className="rw-input font-mono" />
                </div>
                <div>
                  <label className="rw-label">Anticipo (Cód. {data.activePeriod.params.codigoAnticipo})</label>
                  <input type="number" min={0} value={formVars.anticipo} onChange={(e) => setFormVars({ ...formVars, anticipo: Number(e.target.value) || 0 })} className="rw-input font-mono" />
                </div>
                <div>
                  <label className="rw-label">Otros Descuentos</label>
                  <input type="number" min={0} value={formVars.otrosDescuentos} onChange={(e) => setFormVars({ ...formVars, otrosDescuentos: Number(e.target.value) || 0 })} className="rw-input font-mono" />
                </div>
                <div>
                  <label className="rw-label">Detalle Cosecha Sofía</label>
                  <input value={formVars.sofiaDetalle} onChange={(e) => setFormVars({ ...formVars, sofiaDetalle: e.target.value })} className="rw-input" />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={() => setEditTarget(null)} className="rw-btn-secondary">Cancelar</button>
                <button type="submit" disabled={busy} className="rw-btn-primary">Guardar en BD</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Payslip Modal */}
      {payslipTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={(e) => e.target === e.currentTarget && setPayslipTarget(null)}
        >
          <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 flex items-center justify-between gap-2 no-print">
              <div className="font-semibold text-sm text-slate-900">
                Liquidación — {payslipTarget.worker.nombres} {payslipTarget.worker.apellidoPaterno}
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => window.print()} className="rw-btn-primary text-xs">
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir / PDF
                </button>
                <button onClick={() => setPayslipTarget(null)} className="rw-btn-secondary !px-2 !py-1">✕</button>
              </div>
            </div>

            <div id="print-document-area" className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="flex flex-wrap justify-between items-start gap-4 pb-3 border-b border-slate-200">
                <div>
                  <div className="text-base font-bold uppercase text-slate-900">{data.activeCompany.razonSocial}</div>
                  <div className="text-slate-500">
                    RUT {data.activeCompany.rut} · {data.activeCompany.giro} · {data.activeCompany.ccafNombre}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold uppercase text-slate-900">LIQUIDACIÓN DE REMUNERACIONES</div>
                  <div className="font-mono font-semibold text-teal-700">{periodLabel(data.activePeriod.period)}</div>
                  <div className="font-mono text-slate-500">
                    UF ${fmtNum(data.activePeriod.params.uf, 2)} · UTM {fmtCLP(data.activePeriod.params.utm)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-md bg-slate-50 border border-slate-200">
                <div>
                  <span className="text-slate-500 block">Trabajador</span>
                  <span className="font-semibold text-slate-900">
                    {payslipTarget.worker.nombres} {payslipTarget.worker.apellidoPaterno} {payslipTarget.worker.apellidoMaterno}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">RUT / Código</span>
                  <span className="font-mono font-medium">
                    {payslipTarget.worker.rut} ({payslipTarget.worker.codigo})
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Cargo / Sección</span>
                  <span>
                    {CARGOS.find((c) => c.codigo === payslipTarget.worker.cargoCodigo)?.nombre} ·{" "}
                    {SECCIONES.find((s) => s.codigo === payslipTarget.worker.seccionCodigo)?.nombre}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Contrato / Días</span>
                  <span>
                    {payslipTarget.worker.tipoContrato} · {payslipTarget.vars.diasTrabajados} días
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">AFP</span>
                  <span>{data.afps.find((a) => a.codigo === payslipTarget.worker.afpCodigo)?.nombre}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Salud</span>
                  <span>{SALUD_LIST.find((s) => s.codigo === payslipTarget.worker.saludCodigo)?.nombre}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Cargas Fam. (Tramo {payslipTarget.tramoAsigFam})</span>
                  <span>
                    {payslipTarget.worker.cargasNormales} Norm. / {payslipTarget.worker.cargasEspeciales} Esp.
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Forma Pago</span>
                  <span>
                    {payslipTarget.worker.banco} · Cta {payslipTarget.worker.cuenta || "—"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded-md overflow-hidden">
                  <div className="px-3 py-2 bg-slate-50 font-semibold border-b border-slate-200">HABERES</div>
                  <div className="p-3 space-y-1.5">
                    <div className="flex justify-between">
                      <span>Sueldo Base ({payslipTarget.vars.diasTrabajados} días)</span>
                      <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.sueldoBaseProp)}</span>
                    </div>
                    {payslipTarget.tratoCosecha > 0 && (
                      <div className="flex justify-between">
                        <span>
                          Trato Cosecha Sofía {payslipTarget.vars.sofiaDetalle ? `(${payslipTarget.vars.sofiaDetalle})` : ""}
                        </span>
                        <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.tratoCosecha)}</span>
                      </div>
                    )}
                    {payslipTarget.valorHorasExtras > 0 && (
                      <div className="flex justify-between">
                        <span>Horas Extras ({payslipTarget.vars.horasExtras} hrs)</span>
                        <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.valorHorasExtras)}</span>
                      </div>
                    )}
                    {payslipTarget.otrosImponibles > 0 && (
                      <div className="flex justify-between">
                        <span>Otros Haberes Imponibles</span>
                        <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.otrosImponibles)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Gratificación Legal (Art. 50)</span>
                      <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.gratificacion)}</span>
                    </div>
                    <div className="flex justify-between pt-1.5 border-t border-slate-200 font-semibold">
                      <span>TOTAL IMPONIBLE</span>
                      <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.totalImponible)}</span>
                    </div>
                    <div className="flex justify-between pt-2">
                      <span>Colación</span>
                      <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.colacion)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Movilización</span>
                      <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.movilizacion)}</span>
                    </div>
                    {payslipTarget.asigFamiliar > 0 && (
                      <div className="flex justify-between">
                        <span>Asignación Familiar</span>
                        <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.asigFamiliar)}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 mt-2 border-t-2 border-slate-300 font-bold text-sm">
                      <span>TOTAL HABERES</span>
                      <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.totalHaberes)}</span>
                    </div>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-md overflow-hidden">
                  <div className="px-3 py-2 bg-slate-50 font-semibold border-b border-slate-200">DESCUENTOS</div>
                  <div className="p-3 space-y-1.5">
                    <div className="flex justify-between">
                      <span>AFP Obligatorio</span>
                      <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.afpMonto)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Salud 7% Legal</span>
                      <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.saludLegal)}</span>
                    </div>
                    {payslipTarget.saludAdicional > 0 && (
                      <div className="flex justify-between">
                        <span>Adicional Plan Isapre</span>
                        <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.saludAdicional)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Seguro de Cesantía (AFC)</span>
                      <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.afcTrab)}</span>
                    </div>
                    {payslipTarget.apvMonto > 0 && (
                      <div className="flex justify-between">
                        <span>APV</span>
                        <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.apvMonto)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Impuesto Único 2ª Cat. (Base {fmtCLP(payslipTarget.baseTributable)})</span>
                      <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.impuestoUnico)}</span>
                    </div>
                    {payslipTarget.anticipo > 0 && (
                      <div className="flex justify-between pt-2 border-t border-slate-200">
                        <span>Anticipo (Cód. {data.activePeriod.params.codigoAnticipo})</span>
                        <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.anticipo)}</span>
                      </div>
                    )}
                    {payslipTarget.ahorroAfp > 0 && (
                      <div className="flex justify-between">
                        <span>Ahorro Voluntario AFP</span>
                        <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.ahorroAfp)}</span>
                      </div>
                    )}
                    {payslipTarget.otrosDescuentos > 0 && (
                      <div className="flex justify-between">
                        <span>Otros Descuentos</span>
                        <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.otrosDescuentos)}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 mt-2 border-t-2 border-slate-300 font-bold text-sm">
                      <span>TOTAL DESCUENTOS</span>
                      <span className="font-mono tabular-nums">{fmtCLP(payslipTarget.totalDescuentos)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded-md bg-slate-50 border border-slate-200">
                <div className="text-slate-600">
                  <div className="font-semibold text-slate-900">Aportes Patronales (Informativo)</div>
                  <div>
                    SIS: {fmtCLP(payslipTarget.sisEmpleador)} · AFC Emp: {fmtCLP(payslipTarget.afcEmpleador)} · Expect. Vida:{" "}
                    {fmtCLP(payslipTarget.espectVidaEmp)} · Rent. Protegida: {fmtCLP(payslipTarget.rentProtegidaEmp)} · Mutual:{" "}
                    {fmtCLP(payslipTarget.mutualEmpleador)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs uppercase font-semibold text-slate-500">ALCANCE LÍQUIDO</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-teal-700">
                    {fmtCLP(payslipTarget.liquidoPagar)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-10 pt-10 text-center text-slate-500">
                <div className="border-t border-slate-300 pt-2">Firma Empleador</div>
                <div className="border-t border-slate-300 pt-2">
                  Recibí Conforme — {payslipTarget.worker.nombres} {payslipTarget.worker.apellidoPaterno}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
