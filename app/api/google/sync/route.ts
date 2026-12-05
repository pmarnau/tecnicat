import { requireUser, sameOrigin, failure, assertImportableEvent } from "@/lib/server";
import { sheetRows } from "@/lib/sync";
export async function POST(req: Request) {
  try {
    await sameOrigin();
    const { db, member } = await requireUser(true),
      { event, automatic } = await req.json();
    await assertImportableEvent(db,event);
    const { data: link, error } = await db
      .from("google_links")
      .select("*")
      .eq("event_id", event)
      .single();
    if (error) throw Error("Vincula primer un full");
    if (
      automatic === true &&
      link.last_sync &&
      Date.now() - Date.parse(link.last_sync) < 55000
    )
      return Response.json({ skipped: true });
    try {
      const rows = await sheetRows(member.org_id, link);
      const { data, error: e } = await db.rpc("sync_registration_snapshot", {
        p_event: event,
        p_rows: rows,
        p_namespace: link.source_namespace,
      });
      if (e) throw e;
      await db
        .from("google_links")
        .update({ last_sync: new Date().toISOString(), last_error: null })
        .eq("event_id", event);
      return Response.json({ imported: data });
    } catch (e) {
      await db
        .from("google_links")
        .update({
          last_error:
            e instanceof Error ? e.message : "Error de sincronización",
        })
        .eq("event_id", event);
      throw e;
    }
  } catch (e) {
    return failure(e);
  }
}
