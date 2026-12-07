"use client";
import {localize,useLanguage,languageLocale,translate,LanguageSwitch} from '@/components/language';

export function MappingEditor({
  value,
  onChange,
  questions,
}: {
  value: string;
  onChange: (s: string) => void;
  questions?: { id: string; title: string }[];
}) {
 useLanguage();

  let m: Record<string, string> = {};
  try {
    m = JSON.parse(value);
  } catch {}
  const labels: Record<string, string> = {
    id: "Columna d’identificador estable (o _responseId de Forms)",
    name: "Nom i cognoms",
    club: "Club",
    modality: "Modalitat",
    units: "Nombre de sessions o dies",
    sibling: "Descompte per germans (sí/no)",
    email: "Correu electrònic",
    guardian: "Tutor legal",
    phone: "Telèfon",
    birth: "Data de naixement",
    consent: "Autoritzacions",
  };
  return localize((
    <div className="form-grid">
      {Object.entries(labels).map(([k, label]) => (
        <label key={k}>
          {label}
          {questions ? (
            <select value={m[k] || ""} required={k === "id" || k === "name"} onChange={(e) => onChange(JSON.stringify({ ...m, [k]: e.target.value }))}>
              <option value="">{k === "name" ? "Tria la pregunta amb el nom" : "No importar aquesta dada"}</option>
              {k === "id" && <option value="_responseId">Identificador automàtic de Google Forms (recomanat)</option>}
              {k === "email" && <option value="_email">Correu recollit automàticament per Google Forms</option>}
              {questions.map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}
            </select>
          ) : <input
            required={k === "id" || k === "name"}
            value={m[k] || ""}
            placeholder={
              k === "id"
                ? "ID"
                : k === "name"
                  ? "Nom"
                  : "Capçalera de la columna o ID de la pregunta"
            }
            onChange={(e) =>
              onChange(JSON.stringify({ ...m, [k]: e.target.value }))
            }
          />}
        </label>
      ))}
    </div>
  ));
}
export function PricingEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (s: string) => void;
}) {
 useLanguage();

  let p: any = { mode: "fixed" };
  try {
    p = JSON.parse(value);
  } catch {}
  const set = (key: string, v: any) =>
    onChange(JSON.stringify({ ...p, [key]: v }));
  return localize((
    <div>
      <label>
        Tipus de tarifa
        <select value={p.mode} onChange={(e) => set("mode", e.target.value)}>
          <option value="fixed">Preu fix</option>
          <option value="session">Preu per sessió</option>
          <option value="day">Preu per dia</option>
          <option value="modality">Preu per modalitat</option>
        </select>
      </label>
      <div className="form-grid">
        {[
          ["siblingDiscount", "Descompte per germans (€)"],
          ["specialDiscount", "Descompte especial per a tothom (€)"],
          ["supplement", "Suplement (€)"],
        ].map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              type="number"
              min="0"
              step="0.01"
              value={(p[key] || 0) / 100}
              onChange={(e) =>
                set(key, Math.round(Number(e.target.value) * 100))
              }
            />
          </label>
        ))}
      </div>
      {[
        ["modalities", "Tarifes per modalitat"],
        ["clubDiscounts", "Descomptes per club"],
      ].map(([key, label]) => (
        <div key={key}>
          <h3>{label}</h3>
          {Object.entries(p[key] || {}).map(([name, amount], i) => (
            <div className="form-grid" key={i}>
              <label>
                Nom
                <input
                  value={name}
                  onChange={(e) => {
                    const entries = Object.entries(p[key]);
                    entries[i][0] = e.target.value;
                    set(key, Object.fromEntries(entries));
                  }}
                />
              </label>
              <label>
                Import (€)
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={Number(amount) / 100}
                  onChange={(e) =>
                    set(key, {
                      ...p[key],
                      [name]: Math.round(Number(e.target.value) * 100),
                    })
                  }
                />
              </label>
            </div>
          ))}
          <button
            type="button"
            className="secondary compact"
            onClick={() =>
              set(key, {
                ...p[key],
                ["Nou " + Object.keys(p[key] || {}).length]: 0,
              })
            }
          >
            Afegir {key === "modalities" ? "modalitat" : "club"}
          </button>
        </div>
      ))}
    </div>
  ));
}
