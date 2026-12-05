import { requireUser, sameOrigin, failure, assertImportableEvent } from "@/lib/server";
import { mapRows, detectDelimiter, type Mapping } from "@/lib/import";
import { detectRegistrationMapping, spreadsheetColumns } from "@/lib/registration-template";
import ExcelJS from "exceljs";
export async function POST(req: Request) {
  try {
    await sameOrigin();
    const { db } = await requireUser(true),
      form = await req.formData(),
      file = form.get("file") as File,
      event = String(form.get("event")),
      mapping = JSON.parse(String(form.get("mapping"))) as Mapping,
      source = String(form.get("source") || "");
    await assertImportableEvent(db,event);
    if (!file || file.size > 5_000_000)
      throw Error("Archivo requerido, máximo 5 MB");
    const wb = new ExcelJS.Workbook();
    if (file.name.toLowerCase().endsWith(".xlsx"))
      await wb.xlsx.load(await file.arrayBuffer());
    else if (file.name.toLowerCase().endsWith(".csv")) {
      const { Readable } = await import("node:stream");
      const bytes = Buffer.from(await file.arrayBuffer());
      await wb.csv.read(Readable.from([bytes]), {
        parserOptions: { delimiter: detectDelimiter(bytes.toString("utf8")) },
      });
    } else throw Error("Usa CSV o XLSX");
    const ws = wb.worksheets[0];
    if (!ws || ws.rowCount > 5001)
      throw Error("Hoja vacía o más de 5000 filas");
    const columns = spreadsheetColumns(Array.from({length: ws.columnCount}, (_, i) => ws.getRow(1).getCell(i + 1).text));
    const rows: Record<string, unknown>[] = [];
    ws.eachRow((row, i) => {
      if (i > 1)
        rows.push(
          Object.fromEntries(
            columns.map((c, j) => [c.key, row.getCell(j + 1).text]),
          ),
        );
    });
    const detected = mapping.template === "arsifel-v1" ? detectRegistrationMapping(columns) : mapping;
    const mapped = mapRows(rows, detected, source);
    if (form.get("preview") === "1") return Response.json({ count: mapped.length });
    const { data, error } = await db.rpc("import_registrations", {
      p_event: event,
      p_rows: mapped,
    });
    if (error) throw error;
    return Response.json({ imported: data });
  } catch (e) {
    return failure(e);
  }
}
