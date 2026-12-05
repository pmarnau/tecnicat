import { requireUser, sameOrigin, failure } from "@/lib/server";
import { randomUUID } from "node:crypto";
export async function POST(req: Request) {
  try {
    await sameOrigin();
    const { db, member } = await requireUser(true),
      f = await req.formData(),
      file = f.get("file") as File,
      id = String(f.get("expense"));
    if (!file || file.size > 5_000_000) throw Error("Máximo 5 MB");
    const { data: e, error } = await db
      .from("expenses")
      .select("*")
      .eq("id", id)
      .single();
    if (error || !e) throw Error("Gasto no accesible");
    const bytes = Buffer.from(await file.arrayBuffer());
    const type =
      bytes.subarray(0, 5).toString() === "%PDF-"
        ? "application/pdf"
        : bytes
              .subarray(0, 8)
              .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
          ? "image/png"
          : bytes[0] === 255 && bytes[1] === 216
            ? "image/jpeg"
            : null;
    if (!type) throw Error("Solo PDF, PNG o JPEG válidos");
    const path = `${member.org_id}/${e.event_id}/${id}/${randomUUID()}`;
    const upload = await db.storage
      .from("receipts")
      .upload(path, bytes, { contentType: type, upsert: false });
    if (upload.error) throw upload.error;
    const saved = await db
      .from("expenses")
      .update({ attachment_path: path })
      .eq("id", id);
    if (saved.error) {
      await db.storage.from("receipts").remove([path]);
      throw saved.error;
    }
    return Response.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
export async function GET(req: Request) {
  try {
    const { db } = await requireUser(true),
      id = new URL(req.url).searchParams.get("expense");
    const { data: e, error } = await db
      .from("expenses")
      .select("attachment_path")
      .eq("id", id)
      .single();
    if (error || !e?.attachment_path) throw Error("Adjunto no accesible");
    const { data, error: err } = await db.storage
      .from("receipts")
      .createSignedUrl(e.attachment_path, 60, { download: true });
    if (err) throw err;
    return Response.json({ url: data.signedUrl });
  } catch (e) {
    return failure(e);
  }
}
