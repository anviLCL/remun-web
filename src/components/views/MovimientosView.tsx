"use client";

import { authFetch } from "@/lib/apiClient";

import { useState } from "react";
import { Download, Plus, Trash2 } from "lucide-react";
import { PREVIRED_MOV_CODES, SECCIONES } from "@/lib/constants";
import { fmtDateCL, periodLabel } from "@/lib/rut";
import { BootstrapPayload } from "@/lib/types";

interface Props {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: "success" | "error" | "warning") => void;
  onExport: (type: "previred" | "lre" | "libro" | "banco") => void;
}

export default function MovimientosView({ data, onRefresh, onToast, onExport }: Props) {
  const [open, setOpen] = useState(false);
  const [workerId, setWorkerId] = useState(data.workers[0]?.id || "");
  const [codigoMov, setCodigoMov] = useState("3");
  const [fechaDesde, setFechaDesde] = useState(`${data.activePeriod.period}-05`);
  const [fechaHasta, setFechaHasta] = useState("");
  const [entidadPagadora, setEntidadPagadora] = useState("");
  const [diasEfecto, setDiasEfecto] = useState(0);
  const [glosa, setGlosa] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch("/api/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: data.activeCompany.id,
          period: data.activePeriod.period,
          workerId: workerId || data.workers[0]?.id,
          codigoMov,
          fechaDesde,
          fechaHasta,
          entidadPagadora,
          diasEfecto,
          glosa,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setOpen(false);
      setGlosa("");
      setFechaHasta("");
      setEntidadPagadora("");
      setDiasEfecto(0);
      await onRefresh();
      onToast("Movimiento Previred guardado en base de datos.");
    } catch (err) {
      onToast(String(err), "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    setBusy(true);
    try {
      await authFetch(`/api/movements?id=${encodeURIComponent(id)}&companyId=${data.activeCompany.id}`, { method: "DELETE" });
      await onRefresh();
      onToast("Movimiento eliminado.", "warning");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Movimientos de Trabajadores para Previred — {periodLabel(data.activePeriod.period)}
          </h1>
          <p className="text-xs text-slate-500">
            Registra altas, retiros, licencias médicas, accidentes del trabajo y permisos sin goce. Se exportan en el archivo plano Previred de 105 campos (incluye líneas adicionales <code>01</code> si hay más de 1 movimiento en el mes).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              if (!workerId && data.workers[0]) setWorkerId(data.workers[0].id);
              setOpen(true);
            }}
            className="rw-btn-primary"
          >
            <Plus className="w-4 h-4" />
            Registrar Movimiento
          </button>
          <button onClick={() => onExport("previred")} className="rw-btn-secondary">
            <Download className="w-4 h-4" />
            Exportar Previred 105 (;)
          </button>
        </div>
      </div>

      {/* Reference chips */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5">
        <div className="text-xs font-semibold text-slate-500 mb-2">Códigos Oficiales de Movimiento Previred</div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {PREVIRED_MOV_CODES.filter((c) => c.codigo !== "0").map((c) => (
            <span key={c.codigo} className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
              <strong className="font-mono text-slate-900">[{c.codigo}]</strong> {c.nombre}
            </span>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Movimientos del Periodo ({data.movements.length})</h2>
          <span className="text-xs text-slate-500">Trabajadores sin registro salen con Código [0]</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="text-left py-2.5 px-3">Trabajador</th>
                <th className="text-left py-2.5 px-3">Código Previred</th>
                <th className="text-left py-2.5 px-3">Desde</th>
                <th className="text-left py-2.5 px-3">Hasta</th>
                <th className="text-left py-2.5 px-3">RUT Entidad Pagadora</th>
                <th className="text-right py-2.5 px-3">Días Desc.</th>
                <th className="text-left py-2.5 px-3">Glosa</th>
                <th className="text-right py-2.5 px-3">Acción</th>
              </tr>
            </thead>
            <tbody>
              {data.movements.map((m) => {
                const w = data.workers.find((x) => x.id === m.workerId);
                const def = PREVIRED_MOV_CODES.find((c) => c.codigo === m.codigoMov);
                const badge =
                  m.codigoMov === "2"
                    ? "bg-red-50 text-red-700 border-red-200"
                    : ["3", "4", "6", "11"].includes(m.codigoMov)
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200";
                return (
                  <tr key={m.id} className="border-t border-slate-200 hover:bg-slate-50/70">
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">
                        {w ? `${w.nombres} ${w.apellidoPaterno} ${w.apellidoMaterno}`.trim() : "Eliminado"}
                      </div>
                      <div className="font-mono text-slate-500">{w?.rut || "—"}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-full font-medium border ${badge}`}>
                        [{m.codigoMov}] {def?.nombre || "Movimiento"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{fmtDateCL(m.fechaDesde) || "—"}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{fmtDateCL(m.fechaHasta) || "—"}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{m.entidadPagadora || "—"}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{m.diasEfecto}</td>
                    <td className="py-2.5 px-3 text-slate-600">{m.glosa || "—"}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={() => handleDelete(m.id)}
                        disabled={busy}
                        className="text-red-600 hover:text-red-800 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {data.movements.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Sin movimientos registrados en {periodLabel(data.activePeriod.period)}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-sm text-slate-900">Nuevo Movimiento de Personal (Previred)</h3>
              <button onClick={() => setOpen(false)} className="rw-btn-secondary !px-2 !py-1">✕</button>
            </div>
            <form onSubmit={handleSave} className="p-4 space-y-3 text-xs">
              <div>
                <label className="rw-label">Trabajador *</label>
                <select value={workerId} onChange={(e) => setWorkerId(e.target.value)} required className="rw-input">
                  {data.workers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.rut} — {w.nombres} {w.apellidoPaterno} ({SECCIONES.find((s) => s.codigo === w.seccionCodigo)?.nombre})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="rw-label">Código Movimiento Previred *</label>
                <select value={codigoMov} onChange={(e) => setCodigoMov(e.target.value)} required className="rw-input">
                  {PREVIRED_MOV_CODES.filter((c) => c.codigo !== "0").map((c) => (
                    <option key={c.codigo} value={c.codigo}>
                      [{c.codigo}] {c.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="rw-label">Fecha Desde *</label>
                  <input type="date" required value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} className="rw-input" />
                </div>
                <div>
                  <label className="rw-label">Fecha Hasta</label>
                  <input type="date" value={fechaHasta} onChange={(e) => setFechaHasta(e.target.value)} className="rw-input" />
                </div>
                <div>
                  <label className="rw-label">RUT Entidad Pagadora Subsidio</label>
                  <input
                    value={entidadPagadora}
                    onChange={(e) => setEntidadPagadora(e.target.value)}
                    placeholder="Ej: 61.603.000-0 (FONASA)"
                    className="rw-input font-mono"
                  />
                </div>
                <div>
                  <label className="rw-label">Días a descontar en Liquidación</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={diasEfecto}
                    onChange={(e) => setDiasEfecto(Number(e.target.value) || 0)}
                    className="rw-input font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="rw-label">Glosa / Observación</label>
                <input value={glosa} onChange={(e) => setGlosa(e.target.value)} placeholder="Ej: Licencia médica folio 98213" className="rw-input" />
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={() => setOpen(false)} className="rw-btn-secondary">Cancelar</button>
                <button type="submit" disabled={busy} className="rw-btn-primary">Grabar Movimiento</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
