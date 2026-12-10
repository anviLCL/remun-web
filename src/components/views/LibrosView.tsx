"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { SALUD_LIST, SECCIONES } from "@/lib/constants";
import { generatePrevired105 } from "@/lib/exporters";
import { fmtCLP, fmtDateCL, fmtNum, periodLabel } from "@/lib/rut";
import { BootstrapPayload, CalculatedPayroll } from "@/lib/types";

interface Props {
  data: BootstrapPayload;
  payrolls: CalculatedPayroll[];
  onExport: (type: "previred" | "lre" | "libro" | "banco") => void;
}

export default function LibrosView({ data, payrolls, onExport }: Props) {
  const [tab, setTab] = useState<"mensual" | "lre" | "previred" | "imposiciones">("mensual");
  const [orden, setOrden] = useState<"seccion" | "afp" | "cargo">("seccion");
  const [tipoImp, setTipoImp] = useState<"borrador" | "original">("borrador");
  const [seccion, setSeccion] = useState("ALL");

  const filtered = useMemo(() => {
    let list = payrolls.filter((p) => !p.skipped);
    if (seccion !== "ALL") list = list.filter((p) => p.worker.seccionCodigo === seccion);
    if (orden === "seccion") list = [...list].sort((a, b) => a.worker.seccionCodigo.localeCompare(b.worker.seccionCodigo));
    else if (orden === "afp") list = [...list].sort((a, b) => a.worker.afpCodigo.localeCompare(b.worker.afpCodigo));
    else list = [...list].sort((a, b) => a.worker.cargoCodigo.localeCompare(b.worker.cargoCodigo));
    return list;
  }, [payrolls, seccion, orden]);

  const previredPreview = useMemo(
    () => generatePrevired105(filtered, data.activeCompany, data.activePeriod.period),
    [filtered, data.activeCompany, data.activePeriod.period]
  );

  const mujeres = filtered.filter((p) => p.worker.sexo === "F").length;
  const varones = filtered.filter((p) => p.worker.sexo === "M").length;

  const afpSummary = useMemo(() => {
    const map: Record<string, { count: number; cotiz: number; sis: number; reforma: number }> = {};
    for (const p of filtered) {
      const name = data.afps.find((a) => a.codigo === p.worker.afpCodigo)?.nombre || p.worker.afpCodigo;
      if (!map[name]) map[name] = { count: 0, cotiz: 0, sis: 0, reforma: 0 };
      map[name].count++;
      map[name].cotiz += p.afpMonto;
      map[name].sis += p.sisEmpleador;
      map[name].reforma += p.espectVidaEmp + p.rentProtegidaEmp;
    }
    return map;
  }, [filtered, data.afps]);

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Libros de Remuneraciones y Exportaciones Oficiales
          </h1>
          <p className="text-xs text-slate-500">
            {data.activeCompany.razonSocial} · {periodLabel(data.activePeriod.period)} · Previred 105 campos separados por{" "}
            <code className="font-mono">;</code> y LRE Dirección del Trabajo
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => onExport("previred")} className="rw-btn-primary">
            <Download className="w-4 h-4" />
            Previred 105 (;)
          </button>
          <button onClick={() => onExport("lre")} className="rw-btn-secondary">
            <Download className="w-4 h-4" />
            L.E. (CSV DT)
          </button>
          <button onClick={() => onExport("libro")} className="rw-btn-secondary">
            Libro Excel (CSV)
          </button>
          <button onClick={() => onExport("banco")} className="rw-btn-secondary">
            Nómina Bancaria
          </button>
        </div>
      </div>

      {/* Filters bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 grid grid-cols-1 md:grid-cols-4 gap-3 items-center text-xs">
        <div>
          <div className="font-semibold text-slate-500 mb-1">Orden de Libro</div>
          <div className="flex gap-3">
            {(["seccion", "afp", "cargo"] as const).map((o) => (
              <label key={o} className="inline-flex items-center gap-1 cursor-pointer capitalize">
                <input type="radio" checked={orden === o} onChange={() => setOrden(o)} className="accent-teal-700" />
                {o === "afp" ? "AFP" : o}
              </label>
            ))}
          </div>
        </div>
        <div>
          <div className="font-semibold text-slate-500 mb-1">Tipo Impresión</div>
          <div className="flex gap-3">
            {(["borrador", "original"] as const).map((t) => (
              <label key={t} className="inline-flex items-center gap-1 cursor-pointer capitalize">
                <input type="radio" checked={tipoImp === t} onChange={() => setTipoImp(t)} className="accent-teal-700" />
                {t}
              </label>
            ))}
          </div>
        </div>
        <div>
          <select value={seccion} onChange={(e) => setSeccion(e.target.value)} className="rw-input">
            <option value="ALL">Todas las Secciones</option>
            {SECCIONES.map((s) => (
              <option key={s.codigo} value={s.codigo}>
                {s.codigo} - {s.nombre}
              </option>
            ))}
          </select>
        </div>
        <div className="flex justify-between md:justify-end gap-4">
          <div className="text-center"><div className="text-slate-500">Mujeres</div><div className="font-mono font-semibold">{mujeres}</div></div>
          <div className="text-center"><div className="text-slate-500">Varones</div><div className="font-mono font-semibold">{varones}</div></div>
          <div className="text-center"><div className="text-slate-500">Registros</div><div className="font-mono font-semibold text-teal-700">{filtered.length}</div></div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ["mensual", "Libro Remuneraciones Mensual"],
            ["previred", `Previred 105 Campos (${previredPreview.rowCount} líneas)`],
            ["lre", "Libro Electrónico DT (L.E.)"],
            ["imposiciones", "Resumen Imposiciones"],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap border ${
              tab === k
                ? "bg-teal-700 text-white border-transparent"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {tab === "mensual" && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="text-left py-2 px-2.5">RUT</th>
                  <th className="text-left py-2 px-2.5">Trabajador</th>
                  <th className="text-left py-2 px-2.5">Sección</th>
                  <th className="text-right py-2 px-2">S. Base</th>
                  <th className="text-right py-2 px-2">Trato</th>
                  <th className="text-right py-2 px-2">Grat.</th>
                  <th className="text-right py-2 px-2">Imponible</th>
                  <th className="text-right py-2 px-2">No Imp.</th>
                  <th className="text-right py-2 px-2">AFP</th>
                  <th className="text-right py-2 px-2">Salud</th>
                  <th className="text-right py-2 px-2">AFC</th>
                  <th className="text-right py-2 px-2">Imp. Único</th>
                  <th className="text-right py-2 px-2">Otros</th>
                  <th className="text-right py-2 px-2.5">Líquido</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.worker.id} className="border-t border-slate-200 hover:bg-slate-50/70">
                    <td className="py-2 px-2.5 font-mono tabular-nums whitespace-nowrap">{p.worker.rut}</td>
                    <td className="py-2 px-2.5 font-medium whitespace-nowrap">
                      {p.worker.apellidoPaterno} {p.worker.apellidoMaterno}, {p.worker.nombres}
                    </td>
                    <td className="py-2 px-2.5 text-slate-500 whitespace-nowrap">
                      {SECCIONES.find((s) => s.codigo === p.worker.seccionCodigo)?.nombre}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{fmtNum(p.sueldoBaseProp)}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{fmtNum(p.tratoCosecha)}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{fmtNum(p.gratificacion)}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums font-medium">{fmtNum(p.totalImponible)}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{fmtNum(p.totalNoImponible)}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{fmtNum(p.afpMonto)}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{fmtNum(p.saludTotal)}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{fmtNum(p.afcTrab)}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{fmtNum(p.impuestoUnico)}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{fmtNum(p.totalOtrosDescuentos)}</td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums font-semibold text-teal-700">
                      {fmtCLP(p.liquidoPagar)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-semibold border-t-2 border-slate-200">
                <tr>
                  <td colSpan={3} className="py-2.5 px-2.5 text-right">
                    TOTALES ({tipoImp.toUpperCase()}):
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono">{fmtNum(filtered.reduce((s, p) => s + p.sueldoBaseProp, 0))}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{fmtNum(filtered.reduce((s, p) => s + p.tratoCosecha, 0))}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{fmtNum(filtered.reduce((s, p) => s + p.gratificacion, 0))}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{fmtNum(filtered.reduce((s, p) => s + p.totalImponible, 0))}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{fmtNum(filtered.reduce((s, p) => s + p.totalNoImponible, 0))}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{fmtNum(filtered.reduce((s, p) => s + p.afpMonto, 0))}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{fmtNum(filtered.reduce((s, p) => s + p.saludTotal, 0))}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{fmtNum(filtered.reduce((s, p) => s + p.afcTrab, 0))}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{fmtNum(filtered.reduce((s, p) => s + p.impuestoUnico, 0))}</td>
                  <td className="py-2.5 px-2 text-right font-mono">{fmtNum(filtered.reduce((s, p) => s + p.totalOtrosDescuentos, 0))}</td>
                  <td className="py-2.5 px-2.5 text-right font-mono text-teal-700">
                    {fmtCLP(filtered.reduce((s, p) => s + p.liquidoPagar, 0))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {tab === "previred" && (
          <div className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-slate-600">
                Archivo plano oficial <strong>105 campos separados por punto y coma (<code>;</code>)</strong>. Incluye líneas{" "}
                <code>00</code> (principal) y <code>01</code> (movimientos adicionales), CCAF, Mutual, AFC y Reforma Previsional.
              </div>
              <button onClick={() => onExport("previred")} className="rw-btn-primary text-xs">
                <Download className="w-3.5 h-3.5" />
                Descargar .TXT Previred (105 campos)
              </button>
            </div>
            <pre className="p-3 rounded-md bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto max-h-96 leading-relaxed">
              {previredPreview.content || "Sin registros para exportar."}
            </pre>
          </div>
        )}

        {tab === "lre" && (
          <div className="overflow-x-auto">
            <div className="p-3 border-b border-slate-200 flex justify-between items-center text-xs">
              <span className="text-slate-600">Códigos oficiales Mi DT (LRE CSV separado por punto y coma)</span>
              <button onClick={() => onExport("lre")} className="rw-btn-primary text-xs">Descargar CSV L.E.</button>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 font-mono">
                <tr>
                  <th className="text-left py-2 px-2.5">1101 RUT</th>
                  <th className="text-left py-2 px-2.5">1102 Inicio</th>
                  <th className="text-right py-2 px-2">2101 Sueldo</th>
                  <th className="text-right py-2 px-2">2102 H.Extra</th>
                  <th className="text-right py-2 px-2">2105 Grat.</th>
                  <th className="text-right py-2 px-2">2109 Trato</th>
                  <th className="text-right py-2 px-2">3110 AFP</th>
                  <th className="text-right py-2 px-2">3141 Salud</th>
                  <th className="text-right py-2 px-2">3151 AFC</th>
                  <th className="text-right py-2 px-2">3161 Imp.</th>
                  <th className="text-right py-2 px-2.5">5501 Líquido</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.worker.id} className="border-t border-slate-200 font-mono tabular-nums">
                    <td className="py-2 px-2.5">{p.worker.rut}</td>
                    <td className="py-2 px-2.5">{fmtDateCL(p.worker.fechaContrato)}</td>
                    <td className="py-2 px-2 text-right">{fmtNum(p.sueldoBaseProp)}</td>
                    <td className="py-2 px-2 text-right">{fmtNum(p.valorHorasExtras)}</td>
                    <td className="py-2 px-2 text-right">{fmtNum(p.gratificacion)}</td>
                    <td className="py-2 px-2 text-right">{fmtNum(p.tratoCosecha)}</td>
                    <td className="py-2 px-2 text-right">{fmtNum(p.afpMonto)}</td>
                    <td className="py-2 px-2 text-right">{fmtNum(p.saludLegal)}</td>
                    <td className="py-2 px-2 text-right">{fmtNum(p.afcTrab)}</td>
                    <td className="py-2 px-2 text-right">{fmtNum(p.impuestoUnico)}</td>
                    <td className="py-2 px-2.5 text-right font-semibold text-teal-700">{fmtNum(p.liquidoPagar)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "imposiciones" && (
          <div className="p-4 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs">
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                <div className="text-slate-500">FONASA</div>
                <div className="font-mono font-semibold text-sm mt-0.5">{fmtCLP(filtered.reduce((s, p) => s + p.saludFonasa, 0))}</div>
              </div>
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                <div className="text-slate-500">{data.activeCompany.ccafNombre}</div>
                <div className="font-mono font-semibold text-sm mt-0.5">{fmtCLP(filtered.reduce((s, p) => s + p.saludCcaf, 0))}</div>
              </div>
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                <div className="text-slate-500">ISAPRES</div>
                <div className="font-mono font-semibold text-sm mt-0.5">
                  {fmtCLP(filtered.reduce((s, p) => s + (SALUD_LIST.find((x) => x.codigo === p.worker.saludCodigo)?.tipo === "ISAPRE" ? p.saludTotal : 0), 0))}
                </div>
              </div>
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                <div className="text-slate-500">AFC (Trab+Emp)</div>
                <div className="font-mono font-semibold text-sm mt-0.5">{fmtCLP(filtered.reduce((s, p) => s + p.afcTrab + p.afcEmpleador, 0))}</div>
              </div>
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Mutual ({data.activeCompany.mutualNombre})</div>
                <div className="font-mono font-semibold text-sm mt-0.5">{fmtCLP(filtered.reduce((s, p) => s + p.mutualEmpleador, 0))}</div>
              </div>
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Imp. Único (F29)</div>
                <div className="font-mono font-semibold text-sm mt-0.5">{fmtCLP(filtered.reduce((s, p) => s + p.impuestoUnico, 0))}</div>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="text-left py-2 px-3">Institución AFP</th>
                    <th className="text-right py-2 px-3">Afiliados</th>
                    <th className="text-right py-2 px-3">Cotización Trab.</th>
                    <th className="text-right py-2 px-3">SIS ({data.activePeriod.params.factorSIS}%)</th>
                    <th className="text-right py-2 px-3">
                      Reforma ({(data.activePeriod.params.pctEspectVida + data.activePeriod.params.pctRentProtegida).toFixed(2)}%)
                    </th>
                    <th className="text-right py-2 px-3">Total AFP</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(afpSummary).map(([name, d]) => (
                    <tr key={name} className="border-t border-slate-200">
                      <td className="py-2 px-3 font-medium">{name}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{d.count}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{fmtCLP(d.cotiz)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{fmtCLP(d.sis)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{fmtCLP(d.reforma)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">{fmtCLP(d.cotiz + d.sis + d.reforma)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
