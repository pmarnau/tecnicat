"use client";
import {localize,useLanguage,languageLocale,translate,LanguageSwitch} from '@/components/language';

import { useEffect, useRef, useState } from 'react';
import { FileCheck2, ExternalLink, Check } from 'lucide-react';
import { browserDB } from '@/lib/supabase';
import { allRows } from '@/lib/paginate';
import { orderRoster } from '@/lib/roster-order';
import type { Reg } from '@/lib/money';

type SourceColumn = { title: string; value: string };
const fallback = [
 ['submitted_at','Marca temporal'], ['name','Nom complet del patinador/a'],
 ['participant_document','DNI del patinador/a'], ['birth','Data de naixement del patinador/a'],
 ['federation_file','Fotocòpia de la fitxa federativa'], ['modality','Nivell del patinador/a'],
 ['guardian','Nom complet del pare/mare/tutor'], ['guardian_document','DNI del pare/mare/tutor'],
 ['phone','Telèfon de contacte'], ['email','Correu electrònic de contacte'],
 ['medication','Pren habitualment algun tipus de medicació?'], ['medical_notes','Informació a tenir en compte'],
 ['observations','Altres observacions'], ['data_declaration','Declaració de dades'],
 ['image_consent','Autorització d’imatge'], ['consent','Autorització de participació'],
];
export function RegistrationRoster({eventId, rows, sort, isAbsent, onAbsent, onDetail, onContextMenu, readOnly=false, busy}: {
 readOnly?:boolean; onContextMenu?:(e:React.MouseEvent,r:Reg)=>void; eventId:string; rows:Reg[]; sort:string; isAbsent:(id:string)=>boolean; onAbsent:(r:Reg)=>void; onDetail:(r:Reg)=>void; busy:boolean;
}) {
 useLanguage();

 const [headerText,setHeaderText]=useState('');
 const headerDialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  if(headerText && !headerDialog.current?.open) headerDialog.current?.showModal();
  else if(!headerText && headerDialog.current?.open) headerDialog.current.close();
 },[headerText]);
 const [privateRows,setPrivateRows]=useState<Record<string,any>>({}), [loading,setLoading]=useState(true), [error,setError]=useState('');
 useEffect(()=>{
  let active=true; setPrivateRows({});setLoading(true);setError('');
  allRows((a,b)=>readOnly ? browserDB().rpc('coach_registration_data',{p_event:eventId}).range(a,b) : browserDB().from('sensitive').select('registration_id,data,registrations!inner(event_id)').eq('registrations.event_id',eventId).order('registration_id').range(a,b))
   .then(data=>{if(active)setPrivateRows(Object.fromEntries(data.map((r:any)=>[r.registration_id,r.data])));})
   .catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});
  return ()=>{active=false;};
 },[eventId,rows,readOnly]);
 const orderedRows = orderRoster(rows,sort,privateRows);
 const titles = Array.from(new Set(rows.flatMap(r=>(privateRows[r.id]?.source_columns || []).map((c:SourceColumn)=>c.title)))) as string[];
 const columns = titles.length ? titles : fallback.map(([,title])=>title);
 function value(r:Reg,title:string) {
   const data=privateRows[r.id]||{};
   const original=(data.source_columns as SourceColumn[]|undefined)?.find(c=>c.title===title);
   if(original) return original.value;
   const key=fallback.find(([,label])=>label===title)?.[0];
   return key==='name'?r.name:key==='modality'?r.modality:String(data[key||'']||'');
 }
 function cell(v:string,title:string,r:Reg) {
  if(/nom complet del patinador|nombre completo del patinador|full name/i.test(title)) return localize(readOnly ? <strong>{v||r.name}</strong> : <button className="roster-name" onClick={()=>{if(!readOnly)onDetail(r);}}><strong>{v||r.name}</strong></button>);
  if(/fitxa federativa|ficha federativa/i.test(title)) {
   const urls=v.split('; ').filter(s=>/^https:\/\/(drive\.google\.com|docs\.google\.com)\//.test(s));
   return localize(urls.length ? <div className="roster-documents">{urls.map(url=><a href={url} key={url} target="_blank" rel="noopener noreferrer"><FileCheck2 size={15}/>Veure fitxa<ExternalLink size={12}/></a>)}</div> : <span className="roster-muted">{v||'Pendent de lliurar'}</span>);
  }
  if(/^(sí|si|sí autoritzo|si autorizo|no)$/i.test(v.trim())) return localize(<span className={'roster-answer '+(/^no$/i.test(v.trim())?'negative':'positive')}>{!/^no$/i.test(v.trim())&&<Check size={12}/>} {v}</span>);
  if(/nivell|nivel|level/i.test(title)&&v) return localize(<span className="roster-level">{v}</span>);
  return localize(<span className={/observacion|medicaci|declaro|autoritzo/i.test(title)?'roster-long':''}>{v||<span className="roster-muted">—</span>}</span>);
 }
 return localize(<>
   <dialog ref={headerDialog} className="roster-header-dialog" aria-labelledby="roster-header-title" onCancel={()=>setHeaderText('')} onClose={()=>setHeaderText('')} onClick={e=>{if(e.target===e.currentTarget)setHeaderText('');}}>
    <h3 id="roster-header-title">Títol de la columna</h3>
    <p>{headerText}</p>
    <button autoFocus onClick={()=>setHeaderText('')}>Tancar</button>
   </dialog>
   <div className="roster-caption"><div><h3>Inscripcions del formulari</h3></div></div>
   {loading&&<p role="status">Actualitzant les dades de les inscripcions…</p>}
   {error&&<p role="alert" className="error">No s’han pogut carregar les dades privades: {error}</p>}
   <div className="desktop-roster table-scroll full-roster" tabIndex={0} role="region" aria-label="Totes les columnes de les inscripcions">
    <table><thead><tr>{columns.map(title=><th key={title} scope="col"><button className="roster-column-title" title={title} aria-label={`Veure el títol complet: ${title}`} onClick={()=>setHeaderText(title)}>{title}</button></th>)}<th>Absència</th></tr></thead><tbody>{orderedRows.map(r=><tr key={r.id} onContextMenu={e=>onContextMenu?.(e,r)}>{columns.map(title=><td key={title}>{cell(value(r,title),title,r)}</td>)}<td>{readOnly ? <span>{isAbsent(r.id)?'Absent':'—'}</span> : <button className={isAbsent(r.id)?'absence-button marked':'secondary compact'} disabled={readOnly||busy||r.cancelled} onClick={()=>onAbsent(r)}>{isAbsent(r.id)?'Absent · desfer':'Marcar absent'}</button>}</td></tr>)}</tbody></table>
   </div>
   <div className="mobile-roster">
    {orderedRows.map((r,index)=><details name="mobile-registration" className="registration-card" key={`${eventId}:${r.id}`}>
      <summary><span className="registration-number">{index+1}</span><span><strong>{r.name}</strong><small>{r.modality||'Nivell no indicat'}{isAbsent(r.id)?' · Absent':''}</small></span><span className="card-chevron" aria-hidden="true">⌄</span></summary>
      <div className="registration-card-body"><dl>{columns.map(title=><div key={title}><dt><button className="mobile-field-title" onClick={()=>setHeaderText(title)} aria-label={`Veure el títol complet: ${title}`}>{title.length>85?title.slice(0,82)+'…':title}</button></dt><dd>{cell(value(r,title),title,r)}</dd></div>)}</dl>
      {!readOnly&&<div className="actions"><button className="secondary" disabled={busy} onClick={()=>onDetail(r)}>Obrir fitxa</button><button className="secondary" disabled={busy||r.cancelled} onClick={()=>onAbsent(r)}>{isAbsent(r.id)?'Desfer absència':'Marcar absent'}</button>{onContextMenu&&<button className="secondary" onClick={e=>onContextMenu(e,r)}>Més opcions</button>}</div>}</div>
    </details>)}
   </div>
   {!rows.length&&!loading&&<p className="empty">Encara no hi ha inscripcions. Importa el full per veure-les aquí.</p>}
 </>);
}
