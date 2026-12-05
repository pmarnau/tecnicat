import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
export async function serverDB() {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (values) => {
          try {
            values.forEach(({ name, value, options }) =>
              jar.set(name, value, options),
            );
          } catch {}
        },
      },
    },
  );
}
export function serviceDB() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
export async function requireUser(admin = false) {
  const db = await serverDB();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user) throw Error("No autorizado");
  const { data: m } = await db
    .from("memberships")
    .select("*")
    .eq("user_id", user.id)
    .single();
  if (!m || (admin && m.role !== "admin")) throw Error("Acceso denegado");
  return { db, user, member: m };
}
export async function sameOrigin() {
  const h = await headers();
  if (h.get("origin") !== new URL(process.env.APP_URL!).origin)
    throw Error("Origen no autorizado");
}
export function failure(e: unknown) {
  return Response.json(
    {
      error:
        e instanceof Error
          ? e.message
          : String((e as { message?: string })?.message || "Error inesperado"),
    },
    { status: 400 },
  );
}

export async function assertImportableEvent(db: Awaited<ReturnType<typeof serverDB>>, eventId: string) {
  const { data: event, error } = await db.from("events").select("archived,privacy_locked,status").eq("id",eventId).single();
  if (error || !event) throw Error("No s’ha trobat la tecnificació o no hi tens accés.");
  if (event.privacy_locked) throw Error("Aquesta tecnificació té les dades anonimitzades i no es pot tornar a importar.");
  if (event.archived) throw Error("Aquesta tecnificació està arxivada. Entra a Editar tecnificació i prem Recuperar tecnificació abans d’importar.");
  if (["finalizada","cancelada"].includes(event.status)) throw Error("La tecnificació està finalitzada o cancel·lada. Revisa’n l’estat a Editar tecnificació abans d’importar.");
}
