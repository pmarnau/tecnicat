import type { Mapping } from './import';
export const AUTO_MAPPING: Mapping = { id: '__auto__', name: '__auto__', template: 'arsifel-v1' };
const normalized = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const fields: Record<string, string[]> = {
  id: ['Marca temporal', 'Timestamp', 'Fecha y hora', 'Submitted at', 'Response ID', 'Identificador'],
  name: ['Nombre completo del patinador', 'Nombre completo del patinador/a', 'Nombre completo del patinador o patinadora', 'Nombre y apellidos del patinador/a', 'Nombre y apellidos', 'Nombre completo', 'Nom i cognoms', 'Nom', 'Nombre', 'Full name', 'Name', 'Nom complet del patinador/a', 'Nom complet del patinador o patinadora'],
  birth: ['Fecha de nacimiento del patinador', 'Fecha de nacimiento del patinador/a', 'Fecha de nacimiento', 'Date of birth', 'Data de naixement del patinador/a'],
  guardian: ['Nombre completo del padre/madre/tutor', 'Parent or guardian name', 'Nom complet del pare/mare/tutor'],
  phone: ['Teléfono de contacto', 'Teléfono', 'Phone', 'Telèfon de contacte'],
  email: ['Correo electrónico de contacto', 'Correo electrónico', 'Email', 'Email address', 'Correu electrònic de contacte'],
  modality: ['Nivel del patinador', 'Nivel del patinador/a', 'Nivel', 'Level', 'Nivell del patinador/a'],
  club: ['Club del patinador/a', 'Club', 'Club del patinador/a'],
  participant_document: ['DNI del patinador', 'DNI del patinador/a', 'DNI', 'DNI del patinador/a'],
  guardian_document: ['DNI del padre/madre/tutor', 'DNI del pare/mare/tutor'],
};
// Titles are stable across copied Forms; Google question IDs need not be.
export function detectRegistrationMapping(columns: { title: string; key: string }[], forms = false): Mapping {
  const result: Record<string, string> = {};
  for (const [field, titles] of Object.entries(fields)) {
    const matches = columns.filter(c => titles.some(t => normalized(c.title) === normalized(t)));
    if (matches[0]) result[field] = matches[0].key;
  }
  if (forms) result.id = '_responseId';
  const submitted = forms ? '_submitted' : result.id;
  result.id ||= result.participant_document || '__content_identity__';
  result.name ||= '__unnamed__';
  for (const c of columns) {
    const t = normalized(c.title);
    const field = t.startsWith('fotocopia de la fitxa federativa') ? 'federation_file'
      : t.startsWith('pren habitualment algun tipus de medicacio') ? 'medication'
      : t.startsWith('si es que si hi ha alguna cosa') ? 'medical_notes'
      : t.startsWith('altres observacions a tenir en compte') ? 'observations'
      : t.startsWith('declaro que totes les dades') ? 'data_declaration'
      : t.startsWith('autoritzo que la imatge') ? 'image_consent'
      : t.startsWith('autoritzo el patinador o patinadora') ? 'consent' : '';
    if (field) {
      result[field] ||= c.key;
    }
  }
  return { ...result, flexible: true, submitted, source_columns: forms ? [{title: "Marca temporal", key: "_submitted"}, ...columns] : columns } as Mapping;
}

// Keep every column, including repeated or empty headings, without overwriting cells.
export function spreadsheetColumns(header: unknown[]) {
  const used = new Set<string>();
  return Array.from(header, (value, index) => {
    const base = String(value ?? '').trim() || `Columna ${index + 1}`;
    let title = base, suffix = 2;
    while (used.has(title)) title = `${base} (${suffix++})`;
    used.add(title);
    return { title, key: title };
  });
}
