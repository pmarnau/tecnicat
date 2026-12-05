import "server-only";
import { detectRegistrationMapping, spreadsheetColumns } from "./registration-template";
import { google } from "./google";
import { mapRows, formResponseRow, type Mapping } from "./import";
export async function sheetRows(
  org: string,
  link: {
    sheet_id: string;
    range: string;
    mapping: Mapping;
    source_namespace: string;
    form_id?: string;
  },
) {
  let mapping = link.mapping;
  if (mapping.template === 'arsifel-v1' && link.form_id) {
    const form = await google(org, `https://forms.googleapis.com/v1/forms/${encodeURIComponent(link.form_id)}`);
    mapping = detectRegistrationMapping((form.items || []).flatMap((i: any) => i.questionItem?.question ? [{title: i.title || '', key: i.questionItem.question.questionId}] : []), true);
  }
  if (mapping.id === "_responseId") {
    if (!link.form_id) throw Error("Indica el ID de Google Forms");
    const rows: Record<string, unknown>[] = [];
    let page = "";
    do {
      const params = new URLSearchParams({
        pageSize: "500",
        ...(page ? { pageToken: page } : {}),
      });
      const data = await google(
        org,
        `https://forms.googleapis.com/v1/forms/${encodeURIComponent(link.form_id)}/responses?${params}`,
      );
      for (const response of data.responses || [])
        rows.push(formResponseRow(response));
      if (rows.length > 5000)
        throw Error("Más de 5000 respuestas: divide la importación");
      page = data.nextPageToken || "";
    } while (page);
    return mapRows(rows, mapping, link.source_namespace);
  }
  const data = await google(
    org,
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(link.sheet_id)}/values/${encodeURIComponent(mapping.template === "arsifel-v1" ? "1:5002" : link.range)}?valueRenderOption=FORMATTED_VALUE`,
  );
  const [header, ...values] = (data.values || []) as string[][];
  if (!header?.length) throw Error("El full és buit");
  const columns = spreadsheetColumns(header);
  return mapRows(
    values.map((row) =>
      Object.fromEntries(columns.map((c, i) => [c.key, row[i] ?? ""])),
    ),
    mapping.template === "arsifel-v1" ? detectRegistrationMapping(columns) : mapping,
    link.source_namespace,
  );
}
