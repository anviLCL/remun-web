"use client";

import { ArrowRight, BookOpen, FileSpreadsheet, FileText, Users } from "lucide-react";
import { SECCIONES } from "@/lib/constants";
import { fmtCLP, fmtNum, periodLabel } from "@/lib/rut";
import { BootstrapPayload, CalculatedPayroll } from "@/lib/types";

interface Props {
  data: BootstrapPayload;
  payrolls: CalculatedPayroll[];
  onNavigate: (view: string) => void;
}

export default function DashboardView({ data, payrolls, onNavigate }: Props) {
  const active = payrolls.filter((p) => !p.skipped);
  const totalImponible = active.reduce((s, p) => s + p.totalImponible, 0);
  const totalLiquido = active.reduce((s, p) => s + p.liquidoPagar, 0);
  const totalCosto = active.reduce((s, p) => s + p.totalCostoEmpleador, 0);
  const totalTratoSofia = active.reduce((s, p) => s + p.tratoCosecha, 0);
  const totalKilos = active.reduce((s, p) => s + (p.vars.sofiaKilos || 0), 0);
  const agricolas = active.filter((p) => p.worker.flags.trabAgricola).length;

  const bySec: Record<string, { count: number; trato: number; imponible: number; liquido: number; costo: number }> = {};
  for (const p of active) {
    const secName = SECCIONES.find((s) => s.codigo === p.worker.seccionCodigo)?.nombre || "Sin Sección";
    if (!bySec[secName]) bySec[secName] = { count: 0, trato: 0, imponible: 0, liquido: 0, costo: 0 };
    bySec[secName].count++;
    bySec[secName].trato += p.tratoCosecha;
    bySec[secName].imponible += p.totalImponible;
    bySec[secName].liquido += p.liquidoPagar;
    bySec[secName].costo += p.totalCostoEmpleador;
  }

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            {data.activeCompany.razonSocial} — {periodLabel(data.activePeriod.period)}
          </h1>
          <p className="text-xs text-slate-500">
            RUT {data.activeCompany.rut} · {data.activeCompany.giro} · {data.activeCompany.ccafNombre}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => onNavigate("sofia")} className="rw-btn-primary">
            <FileSpreadsheet className="w-4 h-4" />
            Importar CSV Sofía (FE/FG/FQ)
          </button>
          <button onClick={() => onNavigate("libro")} className="rw-btn-secondary">
            <BookOpen className="w-4 h-4" />
            Libros & Previred 105
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Trabajadores Procesados</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">{active.length}</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
              {agricolas} agrícolas
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Movimientos Previred mes: <strong className="font-mono text-slate-800">{data.movements.length}</strong>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Total Líquido a Pagar</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-teal-700">
            {fmtCLP(totalLiquido)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Total Imponible: <span className="font-mono tabular-nums text-slate-700">{fmtCLP(totalImponible)}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Tratos Cosecha (Sistema Sofía)</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {fmtCLP(totalTratoSofia)}
          </div>
          <div className="mt-2 text-xs">
            {totalTratoSofia > 0 ? (
              <span className="text-emerald-700 font-medium font-mono tabular-nums">
                {fmtNum(totalKilos, 2)} kg aplicados ({data.sofiaUploads.length} archivos)
              </span>
            ) : (
              <button onClick={() => onNavigate("sofia")} className="text-teal-700 hover:underline font-medium">
                Subir CSV diarios (FE / FG / FQ) →
              </button>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Costo Total Empresa</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {fmtCLP(totalCosto)}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            SIS {data.activePeriod.params.factorSIS}% · Reforma{" "}
            {(data.activePeriod.params.pctEspectVida + data.activePeriod.params.pctRentProtegida).toFixed(2)}%
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Section Breakdown */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Distribución por Sección</h2>
            <button onClick={() => onNavigate("liquidaciones")} className="text-xs text-teal-700 hover:underline">
              Ver Liquidaciones →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="text-left py-2.5 px-3 font-medium">Sección</th>
                  <th className="text-right py-2.5 px-3 font-medium">Trab.</th>
                  <th className="text-right py-2.5 px-3 font-medium">Trato Sofía</th>
                  <th className="text-right py-2.5 px-3 font-medium">Total Imponible</th>
                  <th className="text-right py-2.5 px-3 font-medium">Líquido a Pagar</th>
                  <th className="text-right py-2.5 px-3 font-medium">% Costo</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(bySec).map(([name, d]) => {
                  const share = totalCosto > 0 ? Math.round((d.costo / totalCosto) * 100) : 0;
                  return (
                    <tr key={name} className="border-t border-slate-200">
                      <td className="py-2.5 px-3 font-medium text-slate-800">{name}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{d.count}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fmtCLP(d.trato)}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{fmtCLP(d.imponible)}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-teal-700">
                        {fmtCLP(d.liquido)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500">{share}%</td>
                    </tr>
                  );
                })}
                {Object.keys(bySec).length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400">
                      No hay trabajadores activos en esta empresa.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quick actions + Sofia Rates summary */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 text-xs">
          <h2 className="text-sm font-semibold text-slate-900">Tarifas Sofía Activas ($/kg)</h2>
          <div className="grid grid-cols-3 gap-2">
            {data.sofiaRates.map((r) => (
              <div key={r.id} className="p-2.5 rounded-md bg-slate-50 border border-slate-200 text-center">
                <div className="font-mono font-bold text-teal-700">{r.codigo}</div>
                <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">{fmtCLP(r.precioKg)}</div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-2">
            <button
              onClick={() => onNavigate("movimientos")}
              className="w-full p-2.5 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-teal-700" />
                <div>
                  <div className="font-medium text-slate-800">Movimientos Previred</div>
                  <div className="text-slate-500">{data.movements.length} registros este mes</div>
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
            <button
              onClick={() => onNavigate("contratos")}
              className="w-full p-2.5 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal-700" />
                <div>
                  <div className="font-medium text-slate-800">Contratos & Finiquitos</div>
                  <div className="text-slate-500">Emisión PDF y cierre laboral</div>
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
