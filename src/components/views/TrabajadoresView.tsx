"use client";

import { authFetch } from "@/lib/apiClient";

import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { BANCOS, CARGOS, SALUD_LIST, SECCIONES } from "@/lib/constants";
import { fmtCLP, formatRut, isValidRut } from "@/lib/rut";
import { BootstrapPayload, Worker } from "@/lib/types";

interface Props {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: "success" | "error" | "warning") => void;
}

const FLAG_DEFS: [keyof Worker["flags"], string][] = [
  ["afectoSIS", "Afecto SIS"],
  ["onceAniosSC", "11 Años S.C."],
  ["supervisor", "Supervisor"],
  ["menorEdad", "Menor Edad"],
  ["trabAgricola", "Trab. Agrícola"],
  ["retJudicial", "Ret. Judicial"],
  ["sueldoEmpresarial", "Sueldo Emp."],
  ["prestamo3", "3% Préstamo"],
  ["noProcesa", "No Procesa"],
  ["bloqueado", "Bloqueado"],
];

export default function TrabajadoresView({ data, onRefresh, onToast }: Props) {
  const [search, setSearch] = useState("");
  const [secFilter, setSecFilter] = useState("ALL");
  const [editing, setEditing] = useState<Worker | null>(null);
  const [rutValidMsg, setRutValidMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const filtered = data.workers.filter((w) => {
    const q = search.toLowerCase();
    const matchSec = secFilter === "ALL" || w.seccionCodigo === secFilter;
    const full = `${w.nombres} ${w.apellidoPaterno} ${w.apellidoMaterno}`.toLowerCase();
    const matchQ = !q || w.rut.toLowerCase().includes(q) || w.codigo.includes(q) || full.includes(q);
    return matchSec && matchQ;
  });

  function openNew() {
    const nextCod = String(data.workers.length + 1).padStart(3, "0");
    setRutValidMsg("");
    setEditing({
      id: "",
      companyId: data.activeCompany.id,
      codigo: nextCod,
      rut: "",
      rutNorm: "",
      validaRut: true,
      nombres: "",
      apellidoPaterno: "",
      apellidoMaterno: "",
      direccion: "",
      ciudad: data.activeCompany.ciudad || "Curicó",
      nacionalidad: "Chilena",
      fechaNacimiento: "1990-01-01",
      sexo: "M",
      estadoCivil: "S",
      cargasNormales: 0,
      cargasEspeciales: 0,
      tramo: 1,
      sueldoBase: data.activePeriod.params.sueldoMinMes,
      gratificacionTipo: "LEGAL",
      afpCodigo: "34",
      ahorroAfp: 0,
      apv: 0,
      saludCodigo: "07",
      pactadoTipo: "PORCENTAJE",
      pactadoValor: 7,
      seccionCodigo: "01",
      cargoCodigo: "101",
      tipoContrato: "Obra/Faena",
      tipoJornada: "Completa (42h)",
      seguroCesantia: true,
      fechaContrato: `${data.activePeriod.period}-01`,
      fechaTermino: "",
      fechaFiniquito: "",
      tipoTrabajador: "Activo",
      exCajaPrev: "",
      regImpositivo: "",
      codLibroElect: "101",
      tipoPago: "3",
      tipoCuenta: "1",
      banco: "BancoEstado",
      cuenta: "",
      correo: "",
      observaciones: "",
      flags: {
        afectoSIS: true,
        onceAniosSC: false,
        supervisor: false,
        menorEdad: false,
        trabAgricola: true,
        retJudicial: false,
        sueldoEmpresarial: false,
        prestamo3: false,
        noProcesa: false,
        bloqueado: false,
      },
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      const res = await authFetch("/api/workers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setEditing(null);
      await onRefresh();
      onToast(`Ficha de ${editing.nombres} ${editing.apellidoPaterno} guardada en BD.`);
    } catch (err) {
      onToast(String(err), "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    setBusy(true);
    try {
      await authFetch(`/api/workers?id=${encodeURIComponent(id)}&companyId=${data.activeCompany.id}`, { method: "DELETE" });
      setEditing(null);
      await onRefresh();
      onToast("Ficha eliminada.", "warning");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Ficha de Trabajadores — {data.activeCompany.razonSocial}
          </h1>
          <p className="text-xs text-slate-500">
            Maestro completo con Apellido Paterno/Materno separado para Previred 105 campos y validación RUT Módulo 11.
          </p>
        </div>
        <button onClick={openNew} className="rw-btn-primary">
          <Plus className="w-4 h-4" />
          Nuevo Trabajador
        </button>
      </div>

      <div className="flex flex-wrap gap-2.5 items-center">
        <div className="relative max-w-xs w-full">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar RUT, nombre o código..."
            className="rw-input !pl-8"
          />
        </div>
        <select value={secFilter} onChange={(e) => setSecFilter(e.target.value)} className="rw-input !w-auto">
          <option value="ALL">Todas las Secciones</option>
          {SECCIONES.map((s) => (
            <option key={s.codigo} value={s.codigo}>
              {s.codigo} - {s.nombre}
            </option>
          ))}
        </select>
        <span className="text-xs text-slate-500 ml-auto">{filtered.length} trabajadores</span>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="text-left py-2.5 px-3">Cód.</th>
                <th className="text-left py-2.5 px-3">RUT</th>
                <th className="text-left py-2.5 px-3">Nombre Completo</th>
                <th className="text-left py-2.5 px-3">Sección / Cargo</th>
                <th className="text-left py-2.5 px-3">Contrato</th>
                <th className="text-right py-2.5 px-3">Sueldo Base</th>
                <th className="text-left py-2.5 px-3">AFP / Salud</th>
                <th className="text-left py-2.5 px-3">Marcas</th>
                <th className="text-right py-2.5 px-3">Acción</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((w) => (
                <tr key={w.id} className="border-t border-slate-200 hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-mono">{w.codigo}</td>
                  <td className="py-2.5 px-3 font-mono whitespace-nowrap">{w.rut}</td>
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-slate-900">
                      {w.nombres} {w.apellidoPaterno} {w.apellidoMaterno}
                    </div>
                    <div className="text-slate-500">{w.correo || w.ciudad}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div>{SECCIONES.find((s) => s.codigo === w.seccionCodigo)?.nombre}</div>
                    <div className="text-slate-500">{CARGOS.find((c) => c.codigo === w.cargoCodigo)?.nombre}</div>
                  </td>
                  <td className="py-2.5 px-3">{w.tipoContrato}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">{fmtCLP(w.sueldoBase)}</td>
                  <td className="py-2.5 px-3">
                    <div>{data.afps.find((a) => a.codigo === w.afpCodigo)?.nombre.replace("AFP ", "")}</div>
                    <div className="text-slate-500">{SALUD_LIST.find((s) => s.codigo === w.saludCodigo)?.nombre}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex flex-wrap gap-1">
                      {w.flags.trabAgricola && <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">Agrícola</span>}
                      {w.flags.supervisor && <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">Sup.</span>}
                      {w.flags.bloqueado && <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">Bloq.</span>}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => {
                        setRutValidMsg("");
                        setEditing({ ...w, flags: { ...w.flags } });
                      }}
                      className="rw-btn-secondary !px-2.5 !py-1 text-xs"
                    >
                      Editar Ficha
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit/Create Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          onClick={(e) => e.target === e.currentTarget && setEditing(null)}
        >
          <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-sm text-slate-900">
                {editing.id ? "Editar Ficha de Trabajador" : "Nueva Ficha de Trabajador"}
              </h3>
              <button onClick={() => setEditing(null)} className="rw-btn-secondary !px-2 !py-1">✕</button>
            </div>
            <form onSubmit={handleSave} className="p-4 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="rw-label">RUT Trabajador *</label>
                  <input
                    required
                    value={editing.rut}
                    onChange={(e) => setEditing({ ...editing, rut: e.target.value })}
                    onBlur={(e) => {
                      const fmt = formatRut(e.target.value);
                      setEditing({ ...editing, rut: fmt });
                      setRutValidMsg(isValidRut(fmt) ? "RUT válido" : "RUT inválido (Mód. 11)");
                    }}
                    placeholder="12.345.678-9"
                    className="rw-input font-mono"
                  />
                  {rutValidMsg && (
                    <div className={`mt-0.5 ${rutValidMsg.includes("inválido") ? "text-red-600" : "text-emerald-700"}`}>
                      {rutValidMsg}
                    </div>
                  )}
                </div>
                <div>
                  <label className="rw-label">Código Interno</label>
                  <input value={editing.codigo} onChange={(e) => setEditing({ ...editing, codigo: e.target.value })} className="rw-input font-mono" />
                </div>
                <div className="flex items-end pb-1.5">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editing.validaRut}
                      onChange={(e) => setEditing({ ...editing, validaRut: e.target.checked })}
                      className="accent-teal-700"
                    />
                    Valida RUT (Mód. 11)
                  </label>
                </div>
                <div>
                  <label className="rw-label">Sexo</label>
                  <select value={editing.sexo} onChange={(e) => setEditing({ ...editing, sexo: e.target.value as "M" | "F" })} className="rw-input">
                    <option value="M">Masculino</option>
                    <option value="F">Femenino</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="rw-label">Nombres *</label>
                  <input required value={editing.nombres} onChange={(e) => setEditing({ ...editing, nombres: e.target.value })} className="rw-input" />
                </div>
                <div>
                  <label className="rw-label">Apellido Paterno *</label>
                  <input required value={editing.apellidoPaterno} onChange={(e) => setEditing({ ...editing, apellidoPaterno: e.target.value })} className="rw-input" />
                </div>
                <div>
                  <label className="rw-label">Apellido Materno</label>
                  <input value={editing.apellidoMaterno} onChange={(e) => setEditing({ ...editing, apellidoMaterno: e.target.value })} className="rw-input" />
                </div>

                <div className="sm:col-span-2">
                  <label className="rw-label">Dirección</label>
                  <input value={editing.direccion} onChange={(e) => setEditing({ ...editing, direccion: e.target.value })} className="rw-input" />
                </div>
                <div>
                  <label className="rw-label">Ciudad / Comuna</label>
                  <input value={editing.ciudad} onChange={(e) => setEditing({ ...editing, ciudad: e.target.value })} className="rw-input" />
                </div>
                <div>
                  <label className="rw-label">Nacionalidad</label>
                  <input value={editing.nacionalidad} onChange={(e) => setEditing({ ...editing, nacionalidad: e.target.value })} className="rw-input" />
                </div>

                <div>
                  <label className="rw-label">Sueldo Base (CLP)</label>
                  <input type="number" value={editing.sueldoBase} onChange={(e) => setEditing({ ...editing, sueldoBase: Number(e.target.value) || 0 })} className="rw-input font-mono" />
                </div>
                <div>
                  <label className="rw-label">Gratificación</label>
                  <select value={editing.gratificacionTipo} onChange={(e) => setEditing({ ...editing, gratificacionTipo: e.target.value as Worker["gratificacionTipo"] })} className="rw-input">
                    <option value="LEGAL">Legal 25% (Tope 4,75 IMM)</option>
                    <option value="PACTADA">Pactada</option>
                    <option value="NINGUNA">Sin Gratificación</option>
                  </select>
                </div>
                <div>
                  <label className="rw-label">Cargas Normales</label>
                  <input type="number" min={0} value={editing.cargasNormales} onChange={(e) => setEditing({ ...editing, cargasNormales: Number(e.target.value) || 0 })} className="rw-input font-mono" />
                </div>
                <div>
                  <label className="rw-label">Cargas Especiales</label>
                  <input type="number" min={0} value={editing.cargasEspeciales} onChange={(e) => setEditing({ ...editing, cargasEspeciales: Number(e.target.value) || 0 })} className="rw-input font-mono" />
                </div>

                <div className="sm:col-span-2">
                  <label className="rw-label">AFP</label>
                  <select value={editing.afpCodigo} onChange={(e) => setEditing({ ...editing, afpCodigo: e.target.value })} className="rw-input">
                    {data.afps.map((a) => (
                      <option key={a.codigo} value={a.codigo}>
                        ({a.codigo}) {a.nombre} — {a.tasa}%
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="rw-label">Ahorro AFP (Cta 2)</label>
                  <input type="number" min={0} value={editing.ahorroAfp} onChange={(e) => setEditing({ ...editing, ahorroAfp: Number(e.target.value) || 0 })} className="rw-input font-mono" />
                </div>
                <div>
                  <label className="rw-label">APV (CLP)</label>
                  <input type="number" min={0} value={editing.apv} onChange={(e) => setEditing({ ...editing, apv: Number(e.target.value) || 0 })} className="rw-input font-mono" />
                </div>

                <div className="sm:col-span-2">
                  <label className="rw-label">Sistema de Salud</label>
                  <select value={editing.saludCodigo} onChange={(e) => setEditing({ ...editing, saludCodigo: e.target.value })} className="rw-input">
                    {SALUD_LIST.map((s) => (
                      <option key={s.codigo} value={s.codigo}>
                        ({s.codigo}) {s.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="rw-label">Pactado</label>
                  <select value={editing.pactadoTipo} onChange={(e) => setEditing({ ...editing, pactadoTipo: e.target.value as Worker["pactadoTipo"] })} className="rw-input">
                    <option value="PORCENTAJE">7% Legal</option>
                    <option value="UF">UF</option>
                    <option value="PESOS">Pesos CLP</option>
                  </select>
                </div>
                <div>
                  <label className="rw-label">Valor Pactado</label>
                  <input type="number" step="0.01" value={editing.pactadoValor} onChange={(e) => setEditing({ ...editing, pactadoValor: Number(e.target.value) || 0 })} className="rw-input font-mono" />
                </div>

                <div>
                  <label className="rw-label">Sección</label>
                  <select value={editing.seccionCodigo} onChange={(e) => setEditing({ ...editing, seccionCodigo: e.target.value })} className="rw-input">
                    {SECCIONES.map((s) => (
                      <option key={s.codigo} value={s.codigo}>{s.nombre}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="rw-label">Cargo</label>
                  <select value={editing.cargoCodigo} onChange={(e) => setEditing({ ...editing, cargoCodigo: e.target.value })} className="rw-input">
                    {CARGOS.map((c) => (
                      <option key={c.codigo} value={c.codigo}>{c.nombre}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="rw-label">Tipo Contrato</label>
                  <select value={editing.tipoContrato} onChange={(e) => setEditing({ ...editing, tipoContrato: e.target.value as Worker["tipoContrato"] })} className="rw-input">
                    <option value="Obra/Faena">Obra/Faena</option>
                    <option value="Plazo Fijo">Plazo Fijo</option>
                    <option value="Indefinido">Indefinido</option>
                  </select>
                </div>
                <div>
                  <label className="rw-label">Fecha Contrato</label>
                  <input type="date" value={editing.fechaContrato} onChange={(e) => setEditing({ ...editing, fechaContrato: e.target.value })} className="rw-input" />
                </div>

                <div>
                  <label className="rw-label">Banco</label>
                  <select value={editing.banco} onChange={(e) => setEditing({ ...editing, banco: e.target.value })} className="rw-input">
                    {BANCOS.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="rw-label">N° Cuenta</label>
                  <input value={editing.cuenta} onChange={(e) => setEditing({ ...editing, cuenta: e.target.value })} className="rw-input font-mono" />
                </div>
                <div className="sm:col-span-2">
                  <label className="rw-label">Correo Electrónico</label>
                  <input type="email" value={editing.correo} onChange={(e) => setEditing({ ...editing, correo: e.target.value })} className="rw-input" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-3 rounded-md bg-slate-50 border border-slate-200">
                {FLAG_DEFS.map(([k, lbl]) => (
                  <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editing.flags[k])}
                      onChange={(e) => setEditing({ ...editing, flags: { ...editing.flags, [k]: e.target.checked } })}
                      className="accent-teal-700"
                    />
                    {lbl}
                  </label>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-between">
                <div>
                  {editing.id && (
                    <button type="button" onClick={() => handleDelete(editing.id)} className="rw-btn-secondary text-red-700">
                      Eliminar Ficha
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setEditing(null)} className="rw-btn-secondary">Cancelar</button>
                  <button type="submit" disabled={busy} className="rw-btn-primary">Grabar en BD</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
