import { serviceDB, failure } from "@/lib/server";
import { sheetRows } from "@/lib/sync";
import { timingSafeEqual } from "node:crypto";
export async function GET(req: Request) {
  const expected = `Bearer ${process.env.CRON_SECRET || ""}`,
    actual = req.headers.get("authorization") || "";
  if (
    !process.env.CRON_SECRET ||
    Buffer.byteLength(actual) !== Buffer.byteLength(expected) ||
    !timingSafeEqual(Buffer.from(actual), Buffer.from(expected))
  )
    return new Response("No autorizado", { status: 401 });
  try {
    const db = serviceDB(),
      { data: links, error } = await db
        .from("google_links")
        .select("*,events!inner(org_id,status,archived)")
        .limit(50);
    if (error) throw error;
    const results = [];
    for (const link of links || []) {
      if (
        link.events.archived ||
        ["finalizada", "cancelada"].includes(link.events.status)
      )
        continue;
      try {
        const rows = await sheetRows(link.events.org_id, link);
        const { error: e } = await db.rpc("import_google_job", {
          p_event: link.event_id,
          p_rows: rows,
        });
        if (e) throw e;
        await db
          .from("google_links")
          .update({ last_sync: new Date().toISOString(), last_error: null })
          .eq("event_id", link.event_id);
        results.push({ event: link.event_id, ok: true });
      } catch (e) {
        const message = e instanceof Error ? e.message : "Error";
        await db
          .from("google_links")
          .update({ last_error: message })
          .eq("event_id", link.event_id);
        results.push({ event: link.event_id, ok: false });
      }
    }
    return Response.json({ results });
  } catch (e) {
    return failure(e);
  }
}
