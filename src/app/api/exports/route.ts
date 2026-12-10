import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { loadWorkspaceData, logAudit } from "@/lib/db";
import { calculatePayroll } from "@/lib/payroll";
import {
  generateLibroExcelCsv,
  generateLreCsv,
  generateNominaBancariaCsv,
  generatePrevired105,
} from "@/lib/exporters";

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "previred";
  const companyId = searchParams.get("companyId") || undefined;
  const period = searchParams.get("period") || undefined;

  const ws = loadWorkspaceData(companyId, period);
  const payrolls = ws.workers.map((w) =>
    calculatePayroll(
      w,
      ws.variables[w.id],
      ws.activeCompany,
      ws.activePeriod.params,
      ws.afps,
      ws.movements.filter((m) => m.workerId === w.id)
    )
  );

  let content = "";
  let filename = "";
  const contentType = "text/csv; charset=utf-8";

  if (type === "previred") {
    const out = generatePrevired105(payrolls, ws.activeCompany, ws.activePeriod.period);
    content = out.content;
    filename = `PREVIRED_105_${ws.activeCompany.codigo}_${ws.activePeriod.period}.txt`;
    logAudit(user.email, ws.activeCompany.id, "EXPORTAR_PREVIRED", `${filename} (${out.rowCount} líneas, 105 campos)`);
  } else if (type === "lre") {
    content = generateLreCsv(payrolls);
    filename = `LRE_DT_${ws.activeCompany.codigo}_${ws.activePeriod.period}.csv`;
    logAudit(user.email, ws.activeCompany.id, "EXPORTAR_LRE", filename);
  } else if (type === "banco") {
    content = generateNominaBancariaCsv(payrolls, ws.activeCompany, ws.activePeriod.period);
    filename = `NOMINA_BANCARIA_${ws.activeCompany.codigo}_${ws.activePeriod.period}.csv`;
    logAudit(user.email, ws.activeCompany.id, "EXPORTAR_BANCO", filename);
  } else {
    content = generateLibroExcelCsv(payrolls);
    filename = `LIBRO_REMUN_${ws.activeCompany.codigo}_${ws.activePeriod.period}.csv`;
    logAudit(user.email, ws.activeCompany.id, "EXPORTAR_LIBRO", filename);
  }

  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
