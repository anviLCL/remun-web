"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  BookOpen,
  Calculator,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Home,
  Layers,
  LogOut,
  Menu,
  Plus,
  Settings,
  Users,
  X,
} from "lucide-react";
import { authFetch, getAuthToken, setAuthToken } from "@/lib/apiClient";
import { calculatePayroll } from "@/lib/payroll";
import { fmtCLP, fmtNum, periodLabel } from "@/lib/rut";
import { BootstrapPayload, UserSession } from "@/lib/types";
import LoginView from "./LoginView";
import DashboardView from "./views/DashboardView";
import SofiaView from "./views/SofiaView";
import MovimientosView from "./views/MovimientosView";
import LiquidacionesView from "./views/LiquidacionesView";
import ContratosView from "./views/ContratosView";
import FiniquitosView from "./views/FiniquitosView";
import LibrosView from "./views/LibrosView";
import TrabajadoresView from "./views/TrabajadoresView";
import ParametrosView from "./views/ParametrosView";
import CodigosView from "./views/CodigosView";

interface Props {
  initialUser: UserSession | null;
  initialData?: BootstrapPayload | null;
}

export default function RemunWebApp({ initialUser, initialData = null }: Props) {
  const [user, setUser] = useState<UserSession | null>(initialUser);
  const [data, setData] = useState<BootstrapPayload | null>(initialData);
  const [loading, setLoading] = useState(Boolean(initialUser) && !initialData);
  const [view, setView] = useState("dashboard");
  const [mobileNav, setMobileNav] = useState(false);
  const [newPeriodOpen, setNewPeriodOpen] = useState(false);
  const [newPeriodVal, setNewPeriodVal] = useState("2027-01");
  const [toasts, setToasts] = useState<{ id: number; msg: string; type: "success" | "error" | "warning" }[]>([]);

  const addToast = useCallback((msg: string, type: "success" | "error" | "warning" = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3500);
  }, []);

  const loadWorkspace = useCallback(async (companyId?: string, period?: string) => {
    const params = new URLSearchParams();
    if (companyId) params.set("companyId", companyId);
    if (period) params.set("period", period);
    const res = await authFetch(`/api/bootstrap?${params.toString()}`, { cache: "no-store" });
    if (res.status === 401) {
      setAuthToken("");
      setUser(null);
      setData(null);
      setLoading(false);
      return;
    }
    const json: BootstrapPayload = await res.json();
    setData(json);
    setUser(json.user);
    setLoading(false);
  }, []);

  useEffect(() => {
    if ((user || getAuthToken()) && !data) {
      setLoading(true);
      loadWorkspace();
    }
  }, [user, data, loadWorkspace]);

  const payrolls = useMemo(() => {
    if (!data) return [];
    return data.workers.map((w) =>
      calculatePayroll(
        w,
        data.variables[w.id],
        data.activeCompany,
        data.activePeriod.params,
        data.afps,
        data.movements.filter((m) => m.workerId === w.id)
      )
    );
  }, [data]);

  async function handleLogout() {
    await authFetch("/api/auth/logout", { method: "POST" });
    setAuthToken("");
    setUser(null);
    setData(null);
  }

  async function handleCreatePeriod(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    const res = await authFetch("/api/periods", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companyId: data.activeCompany.id,
        period: newPeriodVal,
        copyFromPeriod: data.activePeriod.period,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast(json.error || "Error al crear periodo", "error");
      return;
    }
    setNewPeriodOpen(false);
    await loadWorkspace(data.activeCompany.id, newPeriodVal);
    addToast(`Nuevo periodo ${periodLabel(newPeriodVal)} creado.`);
  }

  function handleExport(type: "previred" | "lre" | "libro" | "banco") {
    if (!data) return;
    const token = getAuthToken();
    const qs = new URLSearchParams({
      type,
      companyId: data.activeCompany.id,
      period: data.activePeriod.period,
    });
    if (token) qs.set("token", token);
    window.location.href = `/api/exports?${qs.toString()}`;
    addToast(`Descargando archivo ${type.toUpperCase()}...`);
  }

  if (!user) {
    return (
      <LoginView
        onSuccess={(u) => {
          setUser(u);
          setLoading(true);
          loadWorkspace();
        }}
      />
    );
  }

  if (loading || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f8fa] text-xs text-slate-500">
        Cargando RemunWeb...
      </div>
    );
  }

  const refreshCurrent = async (nextCompanyId?: string) => {
    await loadWorkspace(nextCompanyId || data.activeCompany.id, nextCompanyId ? undefined : data.activePeriod.period);
  };

  const navSections = [
    {
      label: "Panel",
      items: [{ id: "dashboard", label: "Resumen del Periodo", icon: Home }],
    },
    {
      label: "Actualización & Sofía",
      items: [
        { id: "sofia", label: "Sistema Sofía (FE/FG/FQ)", icon: FileSpreadsheet, badge: data.sofiaUploads.length || undefined },
        { id: "movimientos", label: "Mov. Trabajadores Previred", icon: ArrowLeftRight, badge: data.movements.length },
        { id: "liquidaciones", label: "Liquidaciones del Mes", icon: Calculator },
      ],
    },
    {
      label: "Documentos Legales",
      items: [
        { id: "contratos", label: "Contratos de Trabajo", icon: FileText },
        { id: "finiquitos", label: "Finiquitos", icon: FileCheck2 },
      ],
    },
    {
      label: "Libros e Informes",
      items: [{ id: "libro", label: "Libros / L.E. / Previred 105", icon: BookOpen }],
    },
    {
      label: "Parámetros / Maestros",
      items: [
        { id: "trabajadores", label: "Ficha de Trabajadores", icon: Users },
        { id: "parametros", label: "Valores Mes e Impuesto", icon: Settings },
        { id: "codigos", label: "Empresas, AFPs y Auditoría", icon: Layers },
      ],
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fa]">
      {/* TOP BAR */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-2.5 min-w-0">
          <button onClick={() => setMobileNav(true)} className="lg:hidden rw-btn-secondary !p-1.5" aria-label="Menú">
            <Menu className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-7 h-7 rounded-md bg-teal-700 text-white flex items-center justify-center font-bold text-xs">RW</div>
            <div className="hidden sm:block leading-tight">
              <div className="font-semibold text-sm text-slate-900">RemunWeb</div>
              <div className="text-[11px] text-slate-500">SQLite Multi-Empresa</div>
            </div>
          </div>

          <span className="hidden md:inline-block h-5 w-px bg-slate-200 mx-1" />

          <div className="flex items-center gap-2 min-w-0">
            <select
              value={data.activeCompany.id}
              onChange={(e) => {
                loadWorkspace(e.target.value);
                addToast("Empresa cambiada.");
              }}
              className="rw-input !w-auto max-w-[175px] sm:max-w-[260px] font-medium"
            >
              {data.companies.map((c) => (
                <option key={c.id} value={c.id}>
                  ({c.codigo}) {c.razonSocial}
                </option>
              ))}
            </select>

            <select
              value={data.activePeriod.period}
              onChange={(e) => loadWorkspace(data.activeCompany.id, e.target.value)}
              className="rw-input !w-auto font-mono tabular-nums"
            >
              {data.periods.map((p) => (
                <option key={p.period} value={p.period}>
                  {periodLabel(p.period)}
                </option>
              ))}
            </select>

            <button onClick={() => setNewPeriodOpen(true)} className="hidden sm:inline-flex rw-btn-secondary !px-2 !py-1.5 text-xs">
              <Plus className="w-3.5 h-3.5" />
              Periodo
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden md:inline-block text-xs text-slate-500">{user.email}</span>
          <button onClick={handleLogout} className="rw-btn-secondary !px-2.5 !py-1.5 text-xs" title="Cerrar sesión">
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Salir</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0 relative">
        {mobileNav && (
          <div className="fixed inset-0 bg-black/40 z-30 lg:hidden" onClick={() => setMobileNav(false)} />
        )}

        {/* SIDEBAR */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transform transition-transform duration-150 shrink-0 no-print ${
            mobileNav ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          }`}
        >
          <div className="p-3 border-b border-slate-200 lg:hidden flex items-center justify-between">
            <span className="font-semibold text-sm">Módulos RemunWeb</span>
            <button onClick={() => setMobileNav(false)} className="rw-btn-secondary !p-1">
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto p-3 space-y-4">
            {navSections.map((sec) => (
              <div key={sec.label}>
                <div className="px-2.5 mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {sec.label}
                </div>
                <div className="space-y-0.5">
                  {sec.items.map((item) => {
                    const Icon = item.icon;
                    const active = view === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setView(item.id);
                          setMobileNav(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs text-left transition ${
                          active
                            ? "bg-teal-50 text-teal-800 font-semibold"
                            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${active ? "text-teal-700" : "text-slate-400"}`} />
                        <span className="truncate">{item.label}</span>
                        {item.badge !== undefined && (
                          <span className="ml-auto px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px] text-slate-700">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="p-3 border-t border-slate-200 text-xs space-y-1 bg-slate-50/60">
            <div className="flex justify-between text-slate-500">
              <span>UF Mes</span>
              <span className="font-mono font-medium text-slate-900">${fmtNum(data.activePeriod.params.uf, 2)}</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>UTM Mes</span>
              <span className="font-mono font-medium text-slate-900">{fmtCLP(data.activePeriod.params.utm)}</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>CCAF</span>
              <span className="text-slate-800 truncate max-w-[140px]">{data.activeCompany.ccafNombre}</span>
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 overflow-y-auto">
          {view === "dashboard" && <DashboardView data={data} payrolls={payrolls} onNavigate={setView} />}
          {view === "sofia" && <SofiaView data={data} onRefresh={refreshCurrent} onToast={addToast} onNavigate={setView} />}
          {view === "movimientos" && <MovimientosView data={data} onRefresh={refreshCurrent} onToast={addToast} onExport={handleExport} />}
          {view === "liquidaciones" && <LiquidacionesView data={data} payrolls={payrolls} onRefresh={refreshCurrent} onToast={addToast} />}
          {view === "contratos" && <ContratosView data={data} onRefresh={refreshCurrent} onToast={addToast} />}
          {view === "finiquitos" && <FiniquitosView data={data} payrolls={payrolls} onRefresh={refreshCurrent} onToast={addToast} />}
          {view === "libro" && <LibrosView data={data} payrolls={payrolls} onExport={handleExport} />}
          {view === "trabajadores" && <TrabajadoresView data={data} onRefresh={refreshCurrent} onToast={addToast} />}
          {view === "parametros" && <ParametrosView data={data} onRefresh={refreshCurrent} onToast={addToast} />}
          {view === "codigos" && <CodigosView data={data} onRefresh={refreshCurrent} onToast={addToast} />}
        </main>
      </div>

      {/* New Period Modal */}
      {newPeriodOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={(e) => e.target === e.currentTarget && setNewPeriodOpen(false)}
        >
          <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-semibold text-sm text-slate-900">Crear Nuevo Periodo</h3>
              <button onClick={() => setNewPeriodOpen(false)} className="rw-btn-secondary !px-2 !py-1">✕</button>
            </div>
            <form onSubmit={handleCreatePeriod} className="p-4 space-y-3 text-xs">
              <p className="text-slate-500">Se copiarán los parámetros legales actuales al nuevo periodo.</p>
              <div>
                <label className="rw-label">Periodo (AAAA-MM)</label>
                <input
                  required
                  pattern="\d{4}-\d{2}"
                  value={newPeriodVal}
                  onChange={(e) => setNewPeriodVal(e.target.value)}
                  className="rw-input font-mono"
                />
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={() => setNewPeriodOpen(false)} className="rw-btn-secondary">Cancelar</button>
                <button type="submit" className="rw-btn-primary">Crear Periodo</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-3.5 py-2.5 rounded-md shadow-md text-xs font-medium bg-white border flex items-center gap-2 ${
              t.type === "error"
                ? "border-red-300 text-red-800"
                : t.type === "warning"
                ? "border-amber-300 text-amber-800"
                : "border-emerald-300 text-emerald-800"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                t.type === "error" ? "bg-red-600" : t.type === "warning" ? "bg-amber-600" : "bg-emerald-600"
              }`}
            />
            <span>{t.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
