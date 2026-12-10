"use client";

let memoryToken = "";
const STORAGE_KEY = "remunweb_token";

export function getAuthToken(): string {
  if (memoryToken) return memoryToken;
  try {
    const stored = typeof window !== "undefined" ? window.sessionStorage.getItem(STORAGE_KEY) : null;
    if (stored) {
      memoryToken = stored;
      return stored;
    }
  } catch {
    // ignore
  }
  return "";
}

export function setAuthToken(token: string) {
  memoryToken = token;
  try {
    if (typeof window !== "undefined") {
      if (token) window.sessionStorage.setItem(STORAGE_KEY, token);
      else window.sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = getAuthToken();
  const headers = new Headers(init.headers || {});
  if (token) {
    headers.set("X-Remun-Token", token);
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(input, { ...init, headers, credentials: "include" });
}
