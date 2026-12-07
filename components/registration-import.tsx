"use client";
import {localize,useLanguage,languageLocale,translate,LanguageSwitch} from '@/components/language';

import {apiFetch as fetch,appPath,apiBase,connectGoogle,downloadExport} from '@/lib/api-client';
import { useState } from 'react';
import { Cloud, Upload, FileSpreadsheet, Check, ArrowLeft, RefreshCw, Search, ArrowRight } from 'lucide-react';
import { browserDB } from '@/lib/supabase';
import { AUTO_MAPPING } from '@/lib/registration-template';

type Resource = { id: string; name: string; mimeType: string };
export function RegistrationImport({ eventId, eventName, savedLink, demo, autoSync, onAutoSync, onDone, onView }: {
  eventId: string; eventName: string; savedLink: any; demo: boolean; autoSync: boolean;
  onAutoSync: (value: boolean) => void; onDone: () => Promise<void>; onView: () => void;
}) {
 useLanguage();

  const [step, setStep] = useState(1), [mode, setMode] = useState<'google'|'local'>('google');
  const [files, setFiles] = useState<Resource[]>([]), [search, setSearch] = useState(''), [folder, setFolder] = useState(''), [nextPage, setNextPage] = useState('');
  const [selected, setSelected] = useState<Resource|null>(null), [upload, setUpload] = useState<File|null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [count, setCount] = useState(0), [imported, setImported] = useState(0);
  const source = savedLink?.source_namespace || `tecnificacio-${eventId}`;
  const title = mode === 'local' ? upload?.name : selected?.name;
  async function json(url: string, init?: RequestInit) {
    const response = await fetch(url, init); const data = await response.json();
    if (!response.ok) throw Error(data.error || 'No s’ha pogut completar l’operació. Torna-ho a provar.');
    return data;
  }
  async function work(action: () => Promise<void>) {
    setBusy(true); setError(''); try { await action(); } catch (e) { setError(e instanceof Error ? e.message : 'Error inesperat'); setStep(1); } finally { setBusy(false); }
  }
  async function browse(parent = folder, append = false) {
    await work(async () => {
      const p = new URLSearchParams({folder: parent, ...(append ? {pageToken:nextPage} : {})});
      const result = await json('/api/google/resources?' + p);
      setFiles(old => append ? [...old, ...result.files] : result.files || []); setNextPage(result.nextPageToken || ''); setFolder(parent);
    });
  }
  function linkData(resource = selected) {
    const form = resource?.mimeType.endsWith('form');
    return { sheet_id: form ? '' : resource?.id || '', form_id: form ? resource?.id : '', range: 'A1:AZ5001', mapping: AUTO_MAPPING, source_namespace: source };
  }
  function fileData(preview: boolean) {
    const data = new FormData(); data.set('file', upload!); data.set('event', eventId); data.set('source', source); data.set('mapping', JSON.stringify(AUTO_MAPPING)); if (preview) data.set('preview', '1'); return data;
  }
  async function importSelected(resource?: Resource, localFile?: File) {
    if (busy) return;
    if (resource) setSelected(resource);
    if (localFile) setUpload(localFile);
    await work(async () => {
      if (demo) throw Error('Cal configurar la connexió abans d’importar dades.');
      setStep(2);
      let result;
      if (localFile) {
        const body = new FormData(); body.set('file', localFile); body.set('event', eventId); body.set('source', source); body.set('mapping', JSON.stringify(AUTO_MAPPING));
        result = await json('/api/import', {method:'POST',body});
      } else {
        const configuration = linkData(resource);
        await json('/api/google/preview', {method:'POST', headers:{'Content-Type':'application/json'},body:JSON.stringify({...configuration,event:eventId})});
        const {error} = await browserDB().from('google_links').upsert({event_id:eventId,...configuration,folder_id:folder});
        if(error) throw error;
        result = await json('/api/google/sync', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:eventId})});
        onAutoSync(true);
      }
      setImported(result.imported); setStep(3); await onDone(); onView();
    });
  }
  return localize(<section className="panel import-wizard" aria-label="Importar inscripcions">
    <header className="import-heading"><div className="import-symbol"><FileSpreadsheet size={28}/></div><div><h2>Importar inscripcions</h2><p>{eventName}</p></div></header>
    {error && <div role="alert" className="error import-error">{error}</div>}
    {step===1 && <>
      <h3>Selecciona l’origen de l’arxiu:</h3>
      <div className="import-source-tabs"><button disabled={busy} className={mode==='google'?'selected':'secondary'} aria-pressed={mode==='google'} onClick={()=>{setMode('google');setError('');browse();}}><Cloud size={21}/>Google Drive<small>Full de respostes o formulari</small></button><button disabled={busy} className={mode==='local'?'selected':'secondary'} aria-pressed={mode==='local'} onClick={()=>{setMode('local');setError('');}}><Upload size={21}/>Des del meu ordinador<small>Fitxer Excel o CSV</small></button></div>
      {mode==='google' ? <>
        {folder && <div className="actions"><button className="text-button" disabled={busy} onClick={()=>browse('')}>Tots els fitxers</button></div>}
        {files.length>0 && <><label className="import-search">Cerca el nom de la tecnificació<input placeholder="Per exemple: Nadal 2026" value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="import-file-list">{files.filter(f=>f.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())).map(f=><button key={f.id} disabled={busy} className={'import-file '+(selected?.id===f.id?'chosen':'')} aria-pressed={selected?.id===f.id} onClick={()=>f.mimeType.endsWith('folder')?browse(f.id):importSelected(f)}><FileSpreadsheet size={22}/><span><strong>{f.name}</strong><small>{f.mimeType.endsWith('folder')?'Carpeta · obrir':f.mimeType.endsWith('form')?'Google Forms':'Full de càlcul'}</small></span>{selected?.id===f.id && <Check size={20}/>}</button>)}</div>{!files.some(f=>f.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()))&&<p>No hi ha coincidències entre els fitxers carregats.</p>}{nextPage&&<button className="text-button" disabled={busy} onClick={()=>browse(folder,true)}>Carregar més fitxers</button>}</>}
        {!selected && savedLink && <button className="import-existing secondary" disabled={busy} onClick={()=>importSelected({id:savedLink.form_id||savedLink.sheet_id,name:'Fitxer ja vinculat a aquesta tecnificació',mimeType:savedLink.form_id?'application/vnd.google-apps.form':'application/vnd.google-apps.spreadsheet'})}><RefreshCw size={18}/>Fer servir el fitxer ja vinculat</button>}
      </> : <label className="import-upload"><Upload size={30}/><strong>{upload?.name || 'Tria el fitxer de respostes'}</strong><span>Excel (.xlsx) o CSV · màxim 5 MB</span><input aria-label="Fitxer d’inscripcions" type="file" accept=".xlsx,.csv" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file) importSelected(undefined,file);}}/></label>}
      {title && <div className="import-selection"><Check size={19}/><span><small>Fitxer seleccionat</small><strong>{title}</strong></span></div>}
      {error && mode==='google' && <button className="secondary" onClick={()=>connectGoogle().catch(e=>setError(e.message))}>Connectar el compte de Google</button>}
    </>}
    {step===2 && <div className="import-success" role="status" aria-live="polite"><div className="import-review-icon"><RefreshCw size={28} className="import-spinning"/></div><h3>Important les inscripcions…</h3><p>{title}</p><p>Comprovant les dades i actualitzant {eventName}. En acabar, s’obrirà el llistat.</p></div>}
    {step===3 && <div className="import-success"><div className="import-review-icon"><Check size={30}/></div><h3>Inscripcions importades</h3><p>{imported} inscripcions processades a <strong>{eventName}</strong>.</p>{mode==='google'&&<label className="check"><input type="checkbox" checked={autoSync} onChange={e=>onAutoSync(e.target.checked)}/>Actualitzar cada minut mentre aquesta tecnificació estigui oberta</label>}<div className="actions"><button onClick={onView}>Veure les inscripcions<ArrowRight size={17}/></button><button className="secondary" onClick={()=>{setStep(1);setError('');}}>Importar un altre fitxer</button></div></div>}

  </section>);
}
