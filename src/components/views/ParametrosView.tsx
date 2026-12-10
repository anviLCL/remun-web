"use client";

import { authFetch } from "@/lib/apiClient";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { getTaxTablePesos } from "@/lib/payroll";
import { fmtCLP, fmtNum, periodLabel } from "@/lib/rut";
import { BootstrapPayload, PeriodParams } from "@/lib/types";

interface Props {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: "success" | "error" | "warning") => void;
}

export default function ParametrosView({ data, onRefresh, onToast }: Props) {
  const [params, setParams] = useState<PeriodParams>(data.activePeriod.params);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setParams(data.activePeriod.params);
  }, [data.activePeriod.id, data.activePeriod.params]);

  const taxRows = getTaxTablePesos(params);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch("/api/periods", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: data.activeCompany.id,
          period: data.activePeriod.period,
          params,
        }),
      });
      if (!res.ok) throw new Error("No se pudieron guardar los parámetros");
      await onRefresh();
      onToast(`Parámetros y Tabla de Impuesto guardados para ${periodLabel(data.activePeriod.period)}.`);
    } catch (err) {
      onToast(String(err), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-5 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Valores del Mes y Tabla de Impuesto — {periodLabel(data.activePeriod.period)}
          </h1>
          <p className="text-xs text-slate-500">
            Al editar la UF o UTM se recalculan automáticamente topes imponibles y todos los tramos en pesos del Impuesto Único.
          </p>
        </div>
        <button type="submit" disabled={busy} className="rw-btn-primary">
          <Save className="w-4 h-4" />
          Guardar Parámetros en BD
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <h2 className="text-sm font-semibold border-b border-slate-200 pb-2 text-slate-900">
            Indicadores, Topes y Reforma Previsional 2026
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="rw-label">Valor UF (CLP)</label>
              <input type="number" step="0.01" value={params.uf} onChange={(e) => setParams({ ...params, uf: Number(e.target.value) || 0 })} className="rw-input font-mono" />
            </div>
            <div>
              <label className="rw-label">Valor UTM (CLP)</label>
              <input type="number" value={params.utm} onChange={(e) => setParams({ ...params, utm: Number(e.target.value) || 0 })} className="rw-input font-mono font-semibold" />
            </div>
            <div>
              <label className="rw-label">Tope AFP / Salud (UF)</label>
              <input type="number" step="0.1" value={params.topeAfpSalud} onChange={(e) => setParams({ ...params, topeAfpSalud: Number(e.target.value) || 0 })} className="rw-input font-mono" />
              <div className="text-xs text-slate-400 font-mono mt-0.5">≈ {fmtCLP(params.topeAfpSalud * params.uf)}</div>
            </div>
            <div>
              <label className="rw-label">Tope Imp. AFC (UF)</label>
              <input type="number" step="0.1" value={params.topeImpAfc} onChange={(e) => setParams({ ...params, topeImpAfc: Number(e.target.value) || 0 })} className="rw-input font-mono" />
              <div className="text-xs text-slate-400 font-mono mt-0.5">≈ {fmtCLP(params.topeImpAfc * params.uf)}</div>
            </div>
            <div>
              <label className="rw-label">Factor SIS (%)</label>
              <input type="number" step="0.01" value={params.factorSIS} onChange={(e) => setParams({ ...params, factorSIS: Number(e.target.value) || 0 })} className="rw-input font-mono" />
            </div>
            <div>
              <label className="rw-label">Tope Gratificación (CLP)</label>
              <input type="number" value={params.topeGratificacion} onChange={(e) => setParams({ ...params, topeGratificacion: Number(e.target.value) || 0 })} className="rw-input font-mono" />
            </div>
            <div>
              <label className="rw-label">% Expectativa de Vida</label>
              <input type="number" step="0.01" value={params.pctEspectVida} onChange={(e) => setParams({ ...params, pctEspectVida: Number(e.target.value) || 0 })} className="rw-input font-mono" />
            </div>
            <div>
              <label className="rw-label">% Rentabilidad Protegida</label>
              <input type="number" step="0.01" value={params.pctRentProtegida} onChange={(e) => setParams({ ...params, pctRentProtegida: Number(e.target.value) || 0 })} className="rw-input font-mono" />
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <h2 className="text-sm font-semibold border-b border-slate-200 pb-2 text-slate-900">
            Sueldo Mínimo, Horas Extras y Distribución CCAF
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="rw-label">Sueldo Mínimo Mes</label>
              <input type="number" value={params.sueldoMinMes} onChange={(e) => setParams({ ...params, sueldoMinMes: Number(e.target.value) || 0 })} className="rw-input font-mono" />
            </div>
            <div>
              <label className="rw-label">S.M. Menor de Edad</label>
              <input type="number" value={params.smMenorEdad} onChange={(e) => setParams({ ...params, smMenorEdad: Number(e.target.value) || 0 })} className="rw-input font-mono" />
            </div>
            <div>
              <label className="rw-label">Factor H.H. Mensual (50%)</label>
              <input type="number" step="0.0000001" value={params.facHHMensual} onChange={(e) => setParams({ ...params, facHHMensual: Number(e.target.value) || 0 })} className="rw-input font-mono" />
            </div>
            <div>
              <label className="rw-label">Código Anticipo</label>
              <input type="number" value={params.codigoAnticipo} onChange={(e) => setParams({ ...params, codigoAnticipo: Number(e.target.value) || 311 })} className="rw-input font-mono" />
            </div>
            <div>
              <label className="rw-label">CCAF % (del 7% Salud)</label>
              <input type="number" step="0.1" value={params.ccafPct} onChange={(e) => setParams({ ...params, ccafPct: Number(e.target.value) || 0 })} className="rw-input font-mono" />
            </div>
            <div>
              <label className="rw-label">Fonasa % (del 7% Salud)</label>
              <input type="number" step="0.1" value={params.fonasaPct} onChange={(e) => setParams({ ...params, fonasaPct: Number(e.target.value) || 0 })} className="rw-input font-mono" />
            </div>
          </div>
        </div>
      </div>

      {/* Cargas Familiares */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200 font-semibold text-sm text-slate-900">
          Tramos de Cargas Familiares
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="text-left py-2 px-3">Tramo</th>
                <th className="text-right py-2 px-3">Desde ($)</th>
                <th className="text-right py-2 px-3">Hasta ($)</th>
                <th className="text-right py-2 px-3">Valor Normal ($)</th>
                <th className="text-right py-2 px-3">Valor Especial ($)</th>
              </tr>
            </thead>
            <tbody>
              {params.cargasTramos.map((t, idx) => (
                <tr key={t.tramo} className="border-t border-slate-200">
                  <td className="py-2 px-3 font-medium">Tramo {t.tramo}</td>
                  <td className="py-1.5 px-3">
                    <input
                      type="number"
                      value={t.desde}
                      onChange={(e) => {
                        const next = [...params.cargasTramos];
                        next[idx] = { ...next[idx], desde: Number(e.target.value) || 0 };
                        setParams({ ...params, cargasTramos: next });
                      }}
                      className="rw-input text-right font-mono"
                    />
                  </td>
                  <td className="py-1.5 px-3">
                    <input
                      type="number"
                      value={t.hasta}
                      onChange={(e) => {
                        const next = [...params.cargasTramos];
                        next[idx] = { ...next[idx], hasta: Number(e.target.value) || 0 };
                        setParams({ ...params, cargasTramos: next });
                      }}
                      className="rw-input text-right font-mono"
                    />
                  </td>
                  <td className="py-1.5 px-3">
                    <input
                      type="number"
                      value={t.valorNormal}
                      onChange={(e) => {
                        const next = [...params.cargasTramos];
                        next[idx] = { ...next[idx], valorNormal: Number(e.target.value) || 0 };
                        setParams({ ...params, cargasTramos: next });
                      }}
                      className="rw-input text-right font-mono"
                    />
                  </td>
                  <td className="py-1.5 px-3">
                    <input
                      type="number"
                      value={t.valorEspecial}
                      onChange={(e) => {
                        const next = [...params.cargasTramos];
                        next[idx] = { ...next[idx], valorEspecial: Number(e.target.value) || 0 };
                        setParams({ ...params, cargasTramos: next });
                      }}
                      className="rw-input text-right font-mono"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabla Impuesto Único Auto-recalculada */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
          <span className="font-semibold text-sm text-slate-900">
            Tabla Impuesto Único 2ª Categoría (calculada con UTM {fmtCLP(params.utm)})
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="py-2 px-3 text-center">Ln.</th>
                <th className="py-2 px-3 text-right">Desde ($)</th>
                <th className="py-2 px-3 text-right">Hasta ($)</th>
                <th className="py-2 px-3 text-right">Factor</th>
                <th className="py-2 px-3 text-right">Rebaja ($)</th>
                <th className="py-2 px-3 text-right border-l border-slate-200">Desde UTM</th>
                <th className="py-2 px-3 text-right">Hasta UTM</th>
                <th className="py-2 px-3 text-right">Rebaja UTM</th>
              </tr>
            </thead>
            <tbody>
              {taxRows.map((r) => (
                <tr key={r.ln} className="border-t border-slate-200 font-mono tabular-nums">
                  <td className="py-2 px-3 text-center font-semibold">{r.ln}</td>
                  <td className="py-2 px-3 text-right">{fmtNum(r.desdePesos)}</td>
                  <td className="py-2 px-3 text-right">{fmtNum(r.hastaPesos)}</td>
                  <td className="py-2 px-3 text-right font-semibold">{r.factor.toFixed(3)}</td>
                  <td className="py-2 px-3 text-right">{fmtNum(r.descuentoPesos)}</td>
                  <td className="py-2 px-3 text-right border-l border-slate-200 text-slate-500">{r.desdeUtm.toFixed(2)}</td>
                  <td className="py-2 px-3 text-right text-slate-500">{r.hastaUtm.toFixed(2)}</td>
                  <td className="py-2 px-3 text-right text-slate-500">{r.descuentoUtm.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </form>
  );
}
