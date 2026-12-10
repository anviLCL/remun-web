"use client";

import { authFetch } from "@/lib/apiClient";

import { useState } from "react";
import { Building2, Plus } from "lucide-react";
import { CCAF_LIST, CODIGOS_HABERES, MUTUAL_LIST } from "@/lib/constants";
import { BootstrapPayload } from "@/lib/types";

interface Props {
  data: BootstrapPayload;
  onRefresh: (companyId?: string) => Promise<void>;
  onToast: (msg: string, type?: "success" | "error" | "warning") => void;
}

export default function CodigosView({ data, onRefresh, onToast }: Props) {
  const [tab, setTab] = useState<"empresas" | "afps" | "codigos" | "auditoria">("empresas");
  const [newCompOpen, setNewCompOpen] = useState(false);
  const [nc, setNc] = useState({
    codigo: String(data.companies.length + 1).padStart(2, "0"),
    razonSocial: "",
    rut: "",
    giro: "Actividad Agrícola y Comercial",
    representante: "",
    rutRep: "",
    direccion: "",
    ciudad: "Curicó",
    ccafCodigo: "01",
    mutualCodigo: "01",
  });

  async function updateAfpRate(codigo: string, tasa: number) {
    const res = await authFetch("/api/afps", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codigo, tasa, companyId: data.activeCompany.id }),
    });
    if (res.ok) {
      await onRefresh();
      onToast(`Tasa AFP (${codigo}) actualizada a ${tasa}%.`);
    }
  }

  async function createCompany(e: React.FormEvent) {
    e.preventDefault();
    const res = await authFetch("/api/companies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nc),
    });
    const json = await res.json();
    if (!res.ok) {
      onToast(json.error || "Error al crear empresa", "error");
      return;
    }
    setNewCompOpen(false);
    await onRefresh(json.id);
    onToast(`Empresa ${nc.razonSocial.toUpperCase()} creada con tarifas FE/FG/FQ iniciales.`);
  }

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Empresas, AFPs, Códigos LRE y Auditoría</h1>
          <p className="text-xs text-slate-500">Administración multi-empresa y trazabilidad de cambios del sistema.</p>
        </div>
        {tab === "empresas" && (
          <button
            onClick={() => {
              setNc({ ...nc, codigo: String(data.companies.length + 1).padStart(2, "0") });
              setNewCompOpen(true);
            }}
            className="rw-btn-primary"
          >
            <Plus className="w-4 h-4" />
            Nueva Empresa
          </button>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ["empresas", "Maestro de Empresas"],
            ["afps", "Fondos de Pensiones (AFP)"],
            ["codigos", "Códigos Haberes / Descuentos (LRE)"],
            ["auditoria", "Bitácora de Auditoría"],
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

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {tab === "empresas" && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="text-left py-2.5 px-3">Cód.</th>
                  <th className="text-left py-2.5 px-3">Razón Social</th>
                  <th className="text-left py-2.5 px-3">RUT</th>
                  <th className="text-left py-2.5 px-3">CCAF</th>
                  <th className="text-left py-2.5 px-3">Mutual</th>
                  <th className="text-right py-2.5 px-3">Acción</th>
                </tr>
              </thead>
              <tbody>
                {data.companies.map((c) => (
                  <tr key={c.id} className="border-t border-slate-200">
                    <td className="py-2.5 px-3 font-mono">{c.codigo}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{c.razonSocial}</td>
                    <td className="py-2.5 px-3 font-mono">{c.rut}</td>
                    <td className="py-2.5 px-3">{c.ccafNombre}</td>
                    <td className="py-2.5 px-3">
                      {c.mutualNombre} ({c.mutualTasa}%)
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {c.id === data.activeCompany.id ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                          Activa
                        </span>
                      ) : (
                        <button onClick={() => onRefresh(c.id)} className="rw-btn-secondary !px-2.5 !py-1 text-xs">
                          Seleccionar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "afps" && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="text-left py-2.5 px-3">Código Previred</th>
                  <th className="text-left py-2.5 px-3">Institución AFP</th>
                  <th className="text-right py-2.5 px-3">Tasa Cotización (%)</th>
                </tr>
              </thead>
              <tbody>
                {data.afps.map((a) => (
                  <tr key={a.codigo} className="border-t border-slate-200">
                    <td className="py-2 px-3 font-mono">{a.codigo}</td>
                    <td className="py-2 px-3 font-medium">{a.nombre}</td>
                    <td className="py-1.5 px-3 text-right">
                      <input
                        type="number"
                        step="0.01"
                        defaultValue={a.tasa}
                        onBlur={(e) => {
                          const v = Number(e.target.value);
                          if (v > 0 && v !== a.tasa) updateAfpRate(a.codigo, v);
                        }}
                        className="rw-input !w-24 text-right font-mono inline-block"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "codigos" && (
          <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {(
              [
                ["Haberes Imponibles", CODIGOS_HABERES.imponibles],
                ["Haberes No Imponibles", CODIGOS_HABERES.noImponibles],
                ["Descuentos", CODIGOS_HABERES.descuentos],
              ] as const
            ).map(([title, list]) => (
              <div key={title} className="border border-slate-200 rounded-md overflow-hidden">
                <div className="px-3 py-2 bg-slate-50 font-semibold border-b border-slate-200">{title}</div>
                <div className="divide-y divide-slate-200">
                  {list.map((x) => (
                    <div key={x.codigo} className="px-3 py-2 flex items-center justify-between">
                      <div>
                        <span className="font-mono font-semibold text-teal-700 mr-2">{x.codigo}</span>
                        <span>{x.nombre}</span>
                      </div>
                      <span className="font-mono text-slate-400">DT {x.lre}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "auditoria" && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="text-left py-2.5 px-3">Fecha / Hora</th>
                  <th className="text-left py-2.5 px-3">Usuario</th>
                  <th className="text-left py-2.5 px-3">Acción</th>
                  <th className="text-left py-2.5 px-3">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {data.auditLogs.map((l) => (
                  <tr key={l.id} className="border-t border-slate-200">
                    <td className="py-2 px-3 font-mono text-slate-500 whitespace-nowrap">
                      {new Date(l.createdAt).toLocaleString("es-CL")}
                    </td>
                    <td className="py-2 px-3">{l.userEmail}</td>
                    <td className="py-2 px-3 font-mono font-semibold text-teal-700">{l.action}</td>
                    <td className="py-2 px-3 text-slate-700">{l.detail}</td>
                  </tr>
                ))}
                {data.auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400">
                      Sin registros de auditoría aún.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Company Modal */}
      {newCompOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={(e) => e.target === e.currentTarget && setNewCompOpen(false)}
        >
          <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-lg overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                <Building2 className="w-4 h-4 text-teal-700" />
                Agregar Nueva Empresa
              </div>
              <button onClick={() => setNewCompOpen(false)} className="rw-btn-secondary !px-2 !py-1">✕</button>
            </div>
            <form onSubmit={createCompany} className="p-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="rw-label">Código *</label>
                  <input required value={nc.codigo} onChange={(e) => setNc({ ...nc, codigo: e.target.value })} className="rw-input font-mono" />
                </div>
                <div>
                  <label className="rw-label">RUT Empresa *</label>
                  <input required value={nc.rut} onChange={(e) => setNc({ ...nc, rut: e.target.value })} placeholder="77.123.456-K" className="rw-input font-mono" />
                </div>
                <div className="col-span-2">
                  <label className="rw-label">Razón Social *</label>
                  <input required value={nc.razonSocial} onChange={(e) => setNc({ ...nc, razonSocial: e.target.value })} placeholder="EXPORTADORA DEL SUR SPA" className="rw-input" />
                </div>
                <div>
                  <label className="rw-label">Representante Legal</label>
                  <input value={nc.representante} onChange={(e) => setNc({ ...nc, representante: e.target.value })} className="rw-input" />
                </div>
                <div>
                  <label className="rw-label">Ciudad</label>
                  <input value={nc.ciudad} onChange={(e) => setNc({ ...nc, ciudad: e.target.value })} className="rw-input" />
                </div>
                <div>
                  <label className="rw-label">CCAF</label>
                  <select value={nc.ccafCodigo} onChange={(e) => setNc({ ...nc, ccafCodigo: e.target.value })} className="rw-input">
                    {CCAF_LIST.map((c) => (
                      <option key={c.codigo} value={c.codigo}>{c.nombre}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="rw-label">Mutualidad</label>
                  <select value={nc.mutualCodigo} onChange={(e) => setNc({ ...nc, mutualCodigo: e.target.value })} className="rw-input">
                    {MUTUAL_LIST.map((m) => (
                      <option key={m.codigo} value={m.codigo}>{m.nombre}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={() => setNewCompOpen(false)} className="rw-btn-secondary">Cancelar</button>
                <button type="submit" className="rw-btn-primary">Crear Empresa</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
