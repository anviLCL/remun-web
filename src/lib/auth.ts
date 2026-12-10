import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { UserSession } from "./types";

const COOKIE_NAME = "remunweb_session";
const SECRET = process.env.REMUNWEB_SECRET || "remunweb-chile-2026-local-session-secret-key";

const DEFAULT_WORKSPACE_USER: UserSession = {
  id: "u_admin",
  email: "admin@agrotrigo.cl",
  name: "Administrador RR.HH.",
  role: "ADMIN",
};

function sign(payloadB64: string): string {
  return crypto.createHmac("sha256", SECRET).update(payloadB64).digest("base64url");
}

export function createSessionToken(user: UserSession): string {
  const payload = Buffer.from(
    JSON.stringify({ ...user, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 }),
    "utf8"
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined | null): UserSession | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (sign(payload) !== sig) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return { id: parsed.id, email: parsed.email, name: parsed.name, role: parsed.role };
  } catch {
    return null;
  }
}

export async function getSessionUser(req?: Request): Promise<UserSession | null> {
  // 1. Check custom X-Remun-Token or Authorization Bearer header (proxy/iframe safe)
  try {
    const hdrs = await headers();
    const customToken = hdrs.get("x-remun-token");
    if (customToken) {
      const fromCustom = verifySessionToken(customToken.trim());
      if (fromCustom) return fromCustom;
    }
    const authHeader = hdrs.get("authorization") || hdrs.get("Authorization") || "";
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      const fromHeader = verifySessionToken(authHeader.slice(7).trim());
      if (fromHeader) return fromHeader;
    }
  } catch {
    // ignore
  }

  // 2. Check ?token= query param (for direct file downloads)
  if (req) {
    try {
      const { searchParams } = new URL(req.url);
      const qToken = searchParams.get("token");
      if (qToken) {
        const fromQuery = verifySessionToken(qToken);
        if (fromQuery) return fromQuery;
      }
    } catch {
      // ignore
    }
  }

  // 3. Check HTTP-only cookie
  try {
    const store = await cookies();
    const fromCookie = verifySessionToken(store.get(COOKIE_NAME)?.value);
    if (fromCookie) return fromCookie;
  } catch {
    // ignore
  }

  // 4. In strict public deployment (REMUNWEB_REQUIRE_LOGIN=true), require explicit login;
  //    in local/preview mode (where iframes block third-party cookies), resolve to workspace admin.
  if (process.env.REMUNWEB_REQUIRE_LOGIN === "true") {
    return null;
  }
  return DEFAULT_WORKSPACE_USER;
}

export async function setSessionCookie(user: UserSession): Promise<string> {
  const token = createSessionToken(user);
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return token;
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
