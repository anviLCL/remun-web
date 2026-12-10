"use client";

import { useState } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { setAuthToken } from "@/lib/apiClient";
import { UserSession } from "@/lib/types";

export default function LoginView({ onSuccess }: { onSuccess: (user: UserSession) => void }) {
  const [email, setEmail] = useState("admin@agrotrigo.cl");
  const [password, setPassword] = useState("admin123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error al iniciar sesión");
      } else {
        if (data.token) setAuthToken(data.token);
        onSuccess(data.user);
      }
    } catch {
      setError("No se pudo conectar con el servidor");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#f6f8fa]">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-sm p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-teal-700 text-white flex items-center justify-center font-bold text-sm tracking-tight">
              RW
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-900">RemunWeb Chile</h1>
              <p className="text-xs text-slate-500">Sistema de Remuneraciones Multi-Empresa & Sofía</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="rw-label" htmlFor="login-email">Correo Electrónico</label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rw-input"
              placeholder="admin@agrotrigo.cl"
            />
          </div>
          <div>
            <label className="rw-label" htmlFor="login-password">Contraseña</label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rw-input"
            />
          </div>

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="rw-btn-primary w-full !py-2.5">
            <Lock className="w-4 h-4" />
            {loading ? "Ingresando..." : "Ingresar a RemunWeb"}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 text-xs text-slate-500 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
          <div>
            Acceso inicial precargado: <code className="text-slate-700 font-mono">admin@agrotrigo.cl</code> /{" "}
            <code className="text-slate-700 font-mono">admin123</code>. Base de datos SQLite local persistente en{" "}
            <code className="text-slate-700 font-mono">data/remunweb.db</code>.
          </div>
        </div>
      </div>
    </div>
  );
}
