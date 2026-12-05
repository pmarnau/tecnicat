import { requireUser, failure } from "@/lib/server";
import { detectRegistrationMapping } from "@/lib/registration-template";
import { google } from "@/lib/google";
export async function GET(req: Request) {
  try {
    const { member } = await requireUser(true),
      u = new URL(req.url),
      form = u.searchParams.get("form"),
      folder = u.searchParams.get("folder");
    const sheet = u.searchParams.get("sheet");
    if (sheet) {
      const data = await google(member.org_id, `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheet)}/values/A1%3AAZ1?valueRenderOption=FORMATTED_VALUE`);
      const header = (data.values?.[0] || []) as string[];
      const mapping = detectRegistrationMapping(header.map(h => ({ title: h, key: h })));
      return Response.json({ recognized: true, fields: Object.keys(mapping).length });
    }
    if (form)
      return Response.json(
        await google(
          member.org_id,
          `https://forms.googleapis.com/v1/forms/${encodeURIComponent(form)}`,
        ),
      );
    if (folder && !/^[a-zA-Z0-9_-]+$/.test(folder))
      throw Error("Carpeta inválida");
    const q =
      "trashed = false and " +
      (folder ? `'${folder}' in parents and ` : "") +
      "(mimeType = 'application/vnd.google-apps.folder' or mimeType = 'application/vnd.google-apps.spreadsheet' or mimeType = 'application/vnd.google-apps.form')";
    const p = new URLSearchParams({
      q,
      pageSize: "100",
      fields: "nextPageToken,files(id,name,mimeType)",
      ...(u.searchParams.get("pageToken")
        ? { pageToken: u.searchParams.get("pageToken")! }
        : {}),
    });
    return Response.json(
      await google(
        member.org_id,
        `https://www.googleapis.com/drive/v3/files?${p}`,
      ),
    );
  } catch (e) {
    return failure(e);
  }
}
