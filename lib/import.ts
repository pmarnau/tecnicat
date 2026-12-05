import { createHash } from "node:crypto";
export type Mapping = {
  template?: string;
  flexible?: boolean;
  submitted?: string;
  source_columns?: { title: string; key: string }[];
  participant_document?: string;
  guardian_document?: string;
  federation_file?: string;
  medication?: string;
  medical_notes?: string;
  observations?: string;
  data_declaration?: string;
  image_consent?: string;
  id: string;
  name: string;
  club?: string;
  modality?: string;
  email?: string;
  guardian?: string;
  phone?: string;
  birth?: string;
  consent?: string;
  units?: string;
  sibling?: string;
};
export function mapRows(
  rows: Record<string, unknown>[],
  mapping: Mapping,
  source: string,
) {
  if (!mapping.id || !mapping.name || !source.trim())
    throw Error("L’identificador estable, el nom i l’origen són obligatoris");
  if (rows.length > 5000) throw Error("Màxim 5000 files");
  const seen = new Set<string>();
  const occurrences = new Map<string, number>();
  return rows.filter(row => Object.values(row).some(value => String(value ?? "").trim())).map((row, i) => {
    const get = (key?: string) => (key ? String(row[key] ?? "").trim() : "");
    let id = get(mapping.id);
    const name = get(mapping.name) || (mapping.flexible ? `Inscripció ${i + 1}` : '');
    if (!id && mapping.flexible) {
      const content = (mapping.source_columns || []).map(c => [c.title, get(c.key)]).sort((a,b) => a[0].localeCompare(b[0]));
      const digest = createHash('sha256').update(JSON.stringify(content)).digest('hex');
      const occurrence = (occurrences.get(digest) || 0) + 1;
      occurrences.set(digest, occurrence);
      id = `content:${digest}:${occurrence}`;
    }
    if (!id || !name)
      throw Error(`Fila ${i + 2}: falta l’identificador o el nom`);
    const source_key = createHash("sha256")
      .update(source + "\0" + id)
      .digest("hex");
    if (seen.has(source_key))
      throw Error(`Fila ${i + 2}: identificador duplicat`);
    seen.add(source_key);
    const units = mapping.units ? Number(get(mapping.units) || 1) : 1;
    if (!Number.isSafeInteger(units) || units < 1 || units > 1000)
      throw Error(`Fila ${i + 2}: unitats no vàlides`);
    return {
      source_key,
      name,
      club: get(mapping.club),
      modality: get(mapping.modality),
      units,
      sibling: ["sí", "si", "true", "1"].includes(
        get(mapping.sibling).toLowerCase(),
      ),
      sensitive: {
        email: get(mapping.email),
        guardian: get(mapping.guardian),
        phone: get(mapping.phone),
        birth: get(mapping.birth),
        consent: get(mapping.consent),
        submitted_at: get(mapping.submitted),
        source_position: i,
        ...(mapping.source_columns ? {source_columns: mapping.source_columns.map(c => ({title:c.title, value:get(c.key)}))} : {}),
        ...Object.fromEntries((["participant_document", "guardian_document", "federation_file", "medication", "medical_notes", "observations", "data_declaration", "image_consent"] as const).filter(k => mapping[k]).map(k => [k, get(mapping[k])])),
      } as Record<string, unknown>,
    };
  });
}
export const safeCell = (value: unknown) => {
  const s = String(value ?? "");
  return /^[=+@\-\t\r]/.test(s) ? "'" + s : s;
};

export function detectDelimiter(text: string) {
  const counts: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        i++;
        continue;
      }
      quoted = !quoted;
    }
    if (!quoted) {
      if (c === "\n" || c === "\r") break;
      if (c in counts) counts[c]++;
    }
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}
export function formResponseRow(r: {
  responseId: string;
  respondentEmail?: string;
  lastSubmittedTime?: string;
  answers?: Record<string, { textAnswers?: { answers: { value: string }[] }; fileUploadAnswers?: { answers: { fileId: string }[] } }>;
}): Record<string, unknown> {
  return {
    _responseId: r.responseId,
    _email: r.respondentEmail || "",
    _submitted: r.lastSubmittedTime,
    ...Object.fromEntries(
      Object.entries(r.answers || {}).map(([id, a]) => [
        id,
        a.fileUploadAnswers ? a.fileUploadAnswers.answers.map(v => `https://drive.google.com/file/d/${encodeURIComponent(v.fileId)}/view`).join("; ") : (a.textAnswers?.answers || []).map((v) => v.value).join("; "),
      ]),
    ),
  };
}
