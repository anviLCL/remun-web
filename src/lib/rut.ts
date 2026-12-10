export function cleanRut(rut: string): string {
  return String(rut || "").replace(/[^0-9kK]/g, "").toUpperCase();
}

export function formatRut(rut: string): string {
  const clean = cleanRut(rut);
  if (clean.length < 2) return clean;
  return clean.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "-" + clean.slice(-1);
}

export function splitRut(rut: string): { body: string; dv: string } {
  const clean = cleanRut(rut);
  if (clean.length < 2) return { body: clean, dv: "" };
  return { body: clean.slice(0, -1), dv: clean.slice(-1) };
}

export function isValidRut(rut: string): boolean {
  const clean = cleanRut(rut);
  if (clean.length < 7) return false;
  const body = clean.slice(0, -1);
  const dv = clean.slice(-1);
  let sum = 0;
  let mul = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body[i], 10) * mul;
    mul = mul === 7 ? 2 : mul + 1;
  }
  const res = 11 - (sum % 11);
  const expected = res === 11 ? "0" : res === 10 ? "K" : String(res);
  return dv === expected;
}

export function fmtCLP(val: number): string {
  return "$" + Math.round(Number(val) || 0).toLocaleString("es-CL");
}

export function fmtNum(val: number, dec = 0): string {
  return (Number(val) || 0).toLocaleString("es-CL", {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  });
}

export function fmtDateCL(iso: string): string {
  if (!iso) return "";
  const parts = iso.split("-");
  return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : iso;
}

export function fmtDateSlash(iso: string): string {
  if (!iso) return "";
  const parts = iso.split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
}

export function periodLabel(p: string): string {
  const [y, m] = (p || "2026-12").split("-");
  const months = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
  return `${y} / ${m} (${months[parseInt(m, 10) - 1] || m})`;
}
