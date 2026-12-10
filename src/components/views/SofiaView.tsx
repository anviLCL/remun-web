"use client";

import { authFetch } from "@/lib/apiClient";

import { useMemo, useState } from "react";
import { CheckCircle2, Plus, Trash2, Upload, UserPlus } from "lucide-react";
import { fmtCLP, fmtNum, periodLabel } from "@/lib/rut";
import { BootstrapPayload } from "@/lib/types";

interface Props {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: "success" | "error" | "warning") => void;
  onNavigate: (view: string) => void;
}

const SAMPLE_FE = `16482910-3;42.50;07-12-2026
18234511-3;51.80;07-12-2026
14902318-6;30.40;07-12-2026
24819332-8;63.10;07-12-2026`;

const SAMPLE_FG = `16482910-3;58.40;07-12-2026
18234511-3;64.25;07-12-2026
19541209-K;49.80;07-12-2026
24819332-8;73.60;07-12-2026`;

const SAMPLE_FQ = `16482910-3;28.15;08-12-2026
18234511-3;33.90;08-12-2026
24819332-8;44.20;08-12-2026`;

export default function SofiaView({ data, onRefresh, onToast, onNavigate }: Props) {
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [editingPrices, setEditingPrices] = useState<Record<string, string>>({});

  const workerById = useMemo(() => new Map(data.workers.map((w) => [w.id, w])), [data.workers]);

  // Consolidate entries by worker/RUT across all fruit codes (FE, FG, FQ...)
  const consolidated = useMemo(() => {
    const map = new Map<
      string,
      {
        rutNorm: string;
        rutFmt: string;
        workerId: string | null;
        workerName: string;
        status: "OK" | "UNMATCHED" | "BLOCKED";
        totalKg: number;
        totalMonto: number;
        diasSet: Set<string>;
        byCode: Record<string, { kg: number; monto: number }>;
      }
    >();

    for (const e of data.sofiaEntries) {
      const w = e.workerId ? workerById.get(e.workerId) : undefined;
      const status = !w ? "UNMATCHED" : w.flags.bloqueado || w.flags.noProcesa ? "BLOCKED" : "OK";
      if (!map.has(e.rutNorm)) {
        map.set(e.rutNorm, {
          rutNorm: e.rutNorm,
          rutFmt: e.rutFmt,
          workerId: w ? w.id : null,
          workerName: w ? `${w.nombres} ${w.apellidoPaterno} ${w.apellidoMaterno}`.trim() : "RUT sin ficha en empresa",
          status,
          totalKg: 0,
          totalMonto: 0,
          diasSet: new Set(),
          byCode: {},
        });
      }
      const item = map.get(e.rutNorm)!;
      item.totalKg += e.kilos;
      item.totalMonto += e.montoClp;
      item.diasSet.add(e.fechaCosecha);
      if (!item.byCode[e.codigoFruta]) item.byCode[e.codigoFruta] = { kg: 0, monto: 0 };
      item.byCode[e.codigoFruta].kg += e.kilos;
      item.byCode[e.codigoFruta].monto += e.montoClp;
    }

    return Array.from(map.values()).sort((a, b) => b.totalMonto - a.totalMonto);
  }, [data.sofiaEntries, workerById]);

  const okRows = consolidated.filter((r) => r.status === "OK");
  const unmatchedRows = consolidated.filter((r) => r.status === "UNMATCHED");
  const totalKgAll = consolidated.reduce((s, r) => s + r.totalKg, 0);
  const totalMontoValid = okRows.reduce((s, r) => s + r.totalMonto, 0);

  async function saveRate(codigo: string, descripcion: string, precioKg: number) {
    setBusy(true);
    try {
      const res = await authFetch("/api/sofia/rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: data.activeCompany.id,
          period: data.activePeriod.period,
          codigo,
          descripcion,
          precioKg,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      await onRefresh();
      onToast(`Tarifa ${codigo} actualizada a ${fmtCLP(precioKg)}/kg y cosechas recalculadas.`);
    } catch (e) {
      onToast(String(e), "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddRate(e: React.FormEvent) {
    e.preventDefault();
    if (!newCode.trim()) return;
    await saveRate(newCode.trim().toUpperCase(), newDesc.trim() || `Cosecha ${newCode.toUpperCase()}`, Number(newPrice) || 0);
    setNewCode("");
    setNewDesc("");
    setNewPrice("");
  }

  async function uploadFilesPayload(files: { name: string; content: string }[]) {
    setBusy(true);
    try {
      const res = await authFetch("/api/sofia/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upload",
          companyId: data.activeCompany.id,
          period: data.activePeriod.period,
          files,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      await onRefresh();
      const summary = (json.results || [])
        .map((r: { filename: string; codigoFruta: string; added: number; duplicates: number; totalKilos: number }) =>
          `${r.filename} [${r.codigoFruta}]: +${r.added} reg (${r.totalKilos} kg)${r.duplicates ? `, ${r.duplicates} dup` : ""}`
        )
        .join(" | ");
      onToast(summary || "Carga completada");
    } catch (e) {
      onToast(String(e), "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleFileInput(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const payloads = await Promise.all(
      Array.from(fileList).map(
        (f) =>
          new Promise<{ name: string; content: string }>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve({ name: f.name, content: String(reader.result || "") });
            reader.readAsText(f, "UTF-8");
          })
      )
    );
    await uploadFilesPayload(payloads);
  }

  async function handleSampleMultiCode() {
    await uploadFilesPayload([
      { name: "07-12-2026_FE.csv", content: SAMPLE_FE },
      { name: "07-12-2026_FG.csv", content: SAMPLE_FG },
      { name: "08-12-2026_FQ.csv", content: SAMPLE_FQ },
    ]);
  }

  async function handleCreateMissingWorkers() {
    setBusy(true);
    try {
      const res = await authFetch("/api/sofia/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create-missing-workers",
          companyId: data.activeCompany.id,
          period: data.activePeriod.period,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      await onRefresh();
      onToast(`Se crearon ${json.created} fichas de temporeros (con Mov. Previred Cód. 7).`);
    } catch (e) {
      onToast(String(e), "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleApplyToPayroll() {
    setBusy(true);
    try {
      const res = await authFetch("/api/sofia/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "apply-to-payroll",
          companyId: data.activeCompany.id,
          period: data.activePeriod.period,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      await onRefresh();
      onToast(`Tratos Sofía aplicados en BD a ${json.applied} trabajadores del periodo ${periodLabel(data.activePeriod.period)}.`);
    } catch (e) {
      onToast(String(e), "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteUpload(uploadId: string) {
    setBusy(true);
    try {
      await authFetch(`/api/sofia/upload?uploadId=${encodeURIComponent(uploadId)}&companyId=${data.activeCompany.id}`, {
        method: "DELETE",
      });
      await onRefresh();
      onToast("Archivo diario eliminado del lote Sofía.", "warning");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Sistema Sofía — Cosecha por Kg y Tarifas Diferenciadas (FE / FG / FQ)
          </h1>
          <p className="text-xs text-slate-500">
            Sube uno o varios CSV diarios sin encabezado (<code className="font-mono">DD-MM-YYYY_FG.csv</code> →{" "}
            <code className="font-mono">RUT;KG;FECHA</code>). El sistema detecta el código (<code className="font-mono">FE</code>,{" "}
            <code className="font-mono">FG</code>, <code className="font-mono">FQ</code>, etc.) y aplica automáticamente su precio por kilo.
          </p>
        </div>
        <button onClick={handleSampleMultiCode} disabled={busy} className="rw-btn-secondary">
          Probar con 3 CSV (FE + FG + FQ)
        </button>
      </div>

      {/* Tarifas por Código + Dropzone */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFileInput(e.dataTransfer.files);
          }}
          className={`lg:col-span-2 rounded-lg border-2 border-dashed p-6 flex flex-col items-center justify-center text-center space-y-3 transition ${
            dragOver ? "border-teal-600 bg-teal-50/60" : "border-slate-300 bg-white"
          }`}
        >
          <div className="w-10 h-10 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900">Arrastra tus CSV diarios de Sofía</div>
            <div className="text-xs text-slate-500 mt-1">
              Ej: <code className="font-mono">07-12-2026_FG.csv</code>, <code className="font-mono">07-12-2026_FE.csv</code>,{" "}
              <code className="font-mono">08-12-2026_FQ.csv</code>
            </div>
          </div>
          <label className="rw-btn-primary cursor-pointer">
            Seleccionar Archivo(s) .CSV
            <input
              type="file"
              accept=".csv,.txt"
              multiple
              className="hidden"
              onChange={(e) => {
                handleFileInput(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          <p className="text-xs text-slate-400">Protección anti-duplicados por RUT + Fecha + Código</p>
        </div>

        {/* Tarifas por código (FE, FG, FQ...) */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Tarifario por Código Sofía ($ / Kilogramo)</h2>
            <span className="text-xs text-slate-500">Al guardar recalcula las cargas del periodo</span>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-md overflow-hidden">
            {data.sofiaRates.map((r) => {
              const val = editingPrices[r.codigo] ?? String(r.precioKg);
              const dirty = Number(val) !== r.precioKg;
              return (
                <div key={r.id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs bg-white">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 font-mono font-bold">
                      {r.codigo}
                    </span>
                    <span className="font-medium text-slate-800">{r.descripcion}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">$/kg</span>
                    <input
                      type="number"
                      min={0}
                      value={val}
                      onChange={(e) => setEditingPrices((p) => ({ ...p, [r.codigo]: e.target.value }))}
                      className="rw-input !w-24 text-right font-mono tabular-nums font-semibold"
                    />
                    <button
                      disabled={!dirty || busy}
                      onClick={() => saveRate(r.codigo, r.descripcion, Number(val) || 0)}
                      className="rw-btn-secondary !px-2.5 !py-1 text-xs disabled:opacity-40"
                    >
                      Guardar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add new code */}
          <form onSubmit={handleAddRate} className="grid grid-cols-12 gap-2 pt-1">
            <input
              placeholder="Cód (ej: FA)"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.toUpperCase())}
              className="rw-input col-span-3 font-mono uppercase"
              maxLength={6}
            />
            <input
              placeholder="Descripción (ej: Fruta Azul)"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="rw-input col-span-5"
            />
            <input
              type="number"
              placeholder="$/kg"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              className="rw-input col-span-2 font-mono text-right"
            />
            <button type="submit" disabled={busy || !newCode.trim()} className="rw-btn-secondary col-span-2 !px-2">
              <Plus className="w-3.5 h-3.5" />
              Agregar
            </button>
          </form>
        </div>
      </div>

      {/* Uploaded files log */}
      {data.sofiaUploads.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800">
              Archivos Diarios Cargados en {periodLabel(data.activePeriod.period)} ({data.sofiaUploads.length})
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="text-left py-2 px-3">Archivo</th>
                  <th className="text-left py-2 px-3">Código</th>
                  <th className="text-left py-2 px-3">Fecha Cosecha</th>
                  <th className="text-right py-2 px-3">Registros</th>
                  <th className="text-right py-2 px-3">Total Kg</th>
                  <th className="text-right py-2 px-3">Tarifa $/kg</th>
                  <th className="text-right py-2 px-3">Acción</th>
                </tr>
              </thead>
              <tbody>
                {data.sofiaUploads.map((u) => (
                  <tr key={u.id} className="border-t border-slate-200">
                    <td className="py-2 px-3 font-mono font-medium text-slate-800">{u.filename}</td>
                    <td className="py-2 px-3">
                      <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 font-mono font-semibold">
                        {u.codigoFruta}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums">{u.fechaCosecha}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{u.totalRegistros}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-medium">{fmtNum(u.totalKilos, 2)}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{fmtCLP(u.tarifaAplicada)}</td>
                    <td className="py-2 px-3 text-right">
                      <button
                        onClick={() => handleDeleteUpload(u.id)}
                        disabled={busy}
                        className="text-red-600 hover:text-red-800 inline-flex items-center gap-1"
                        title="Eliminar esta carga"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Consolidated by worker */}
      {consolidated.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Consolidado Mensual por Trabajador ({consolidated.length} RUTs)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Total acumulado: <strong className="font-mono text-slate-900">{fmtNum(totalKgAll, 2)} kg</strong> ·
                Válidos con ficha: <strong className="text-emerald-700">{okRows.length}</strong> ({fmtCLP(totalMontoValid)}) ·
                Sin ficha: <strong className="text-red-700">{unmatchedRows.length}</strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {unmatchedRows.length > 0 && (
                <button onClick={handleCreateMissingWorkers} disabled={busy} className="rw-btn-secondary">
                  <UserPlus className="w-4 h-4" />
                  Crear {unmatchedRows.length} Fichas Temporeros
                </button>
              )}
              <button onClick={handleApplyToPayroll} disabled={busy || okRows.length === 0} className="rw-btn-primary">
                <CheckCircle2 className="w-4 h-4" />
                Aplicar {okRows.length} Tratos a Liquidaciones
              </button>
              <button onClick={() => onNavigate("liquidaciones")} className="rw-btn-secondary">
                Ir a Liquidaciones →
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="text-left py-2.5 px-3">Estado</th>
                  <th className="text-left py-2.5 px-3">RUT</th>
                  <th className="text-left py-2.5 px-3">Trabajador</th>
                  <th className="text-left py-2.5 px-3">Desglose por Código (FE / FG / FQ)</th>
                  <th className="text-right py-2.5 px-3">Días</th>
                  <th className="text-right py-2.5 px-3">Total Kg</th>
                  <th className="text-right py-2.5 px-3">Monto Trato (CLP)</th>
                </tr>
              </thead>
              <tbody>
                {consolidated.map((r) => (
                  <tr key={r.rutNorm} className="border-t border-slate-200 hover:bg-slate-50/70">
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full font-medium border ${
                          r.status === "OK"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : r.status === "BLOCKED"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-red-50 text-red-700 border-red-200"
                        }`}
                      >
                        {r.status === "OK" ? "En Ficha" : r.status === "BLOCKED" ? "Bloqueado" : "Sin Ficha"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{r.rutFmt}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{r.workerName}</td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(r.byCode).map(([code, d]) => (
                          <span
                            key={code}
                            className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono tabular-nums text-slate-700"
                          >
                            <strong>{code}</strong>: {fmtNum(d.kg, 2)}kg ({fmtCLP(d.monto)})
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.diasSet.size}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">{fmtNum(r.totalKg, 2)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-teal-700">
                      {fmtCLP(r.totalMonto)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
