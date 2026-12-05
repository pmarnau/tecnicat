import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { serviceDB } from "./server";
function key() {
  const k = Buffer.from(process.env.TOKEN_ENCRYPTION_KEY || "", "base64");
  if (k.length !== 32) throw Error("Configura TOKEN_ENCRYPTION_KEY");
  return k;
}
export function encrypt(s: string) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([c.update(s, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), encrypted]).toString("base64");
}
function decrypt(s: string) {
  const b = Buffer.from(s, "base64"),
    d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString();
}
export const redirectURI = () =>
  new URL("/api/google/callback", process.env.APP_URL).toString();
export async function exchange(params: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      ...params,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok)
    throw Error("Google rechazó la autorización. Reconecta la cuenta.");
  return res.json();
}
export async function google(org: string, path: string) {
  const db = serviceDB();
  const { data, error } = await db.rpc("read_google_token", { p_org: org });
  if (error || !data) throw Error("Conecta una cuenta de Google");
  const token = await exchange({
    grant_type: "refresh_token",
    refresh_token: decrypt(data),
  });
  const res = await fetch(path, {
    headers: { Authorization: `Bearer ${token.access_token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok)
    throw Error(`Google API: ${res.status}. Comprueba permisos y recurso.`);
  return res.json();
}
