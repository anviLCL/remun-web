import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getDb, logAudit } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import { UserSession } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    const db = getDb();
    const row = db.prepare("SELECT * FROM users WHERE LOWER(email) = ?").get(email);
    if (!row || !bcrypt.compareSync(password, String(row.password_hash))) {
      return NextResponse.json({ error: "Correo o contraseña incorrectos" }, { status: 401 });
    }

    const user: UserSession = {
      id: String(row.id),
      email: String(row.email),
      name: String(row.name),
      role: String(row.role) as UserSession["role"],
    };

    const token = await setSessionCookie(user);
    logAudit(user.email, "01", "LOGIN", "Inicio de sesión en RemunWeb");
    return NextResponse.json({ user, token });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
