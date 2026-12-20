'use client';
import {localize,useLanguage,languageLocale,translate,LanguageSwitch} from '@/components/language';

import {apiFetch as fetch,appPath,apiBase,connectGoogle,downloadExport} from '@/lib/api-client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {ImagePlus,FileText,ExternalLink,Upload,Link as LinkIcon} from 'lucide-react';
import {PdfPreview} from './pdf-preview';
import {TimetableEditor} from './timetable-editor';
import {browserDB} from '@/lib/supabase';
type Material={scheduleUrl?:string;infoUrl?:string;link:string;scheduleName:string;infoName:string;hasSchedule:boolean;hasInfo:boolean;updatedAt:string};
const empty:Material={link:'',scheduleName:'',infoName:'',hasSchedule:false,hasInfo:false,updatedAt:''};
export function EventMaterials({eventId,section,admin,demo}:{eventId:string;section:'Horaris'|'Info';admin:boolean;demo:boolean}){
 useLanguage();

 const [data,setData]=useState<Material>(empty),[link,setLink]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const dirty=useRef(false),active=useRef(true);
 const load=useCallback(async()=>{if(demo){setLoading(false);return;}const res=await fetch(`/api/event-materials?event=${eventId}`,{cache:'no-store'});const body=await res.json();if(!res.ok)throw Error(body.error);if(active.current){setData(body);if(!dirty.current)setLink(body.link);setLoading(false);}},[eventId,demo]);
 useEffect(()=>{active.current=true;void load().catch(e=>{if(active.current){setError(e.message);setLoading(false);}});if(demo)return()=>{active.current=false;};const timer=setInterval(()=>{if(document.visibilityState==='visible')void load().catch(e=>setError(e.message));},60000);const db=browserDB(),channel=db.channel('materials-'+eventId).on('postgres_changes',{event:'*',schema:'public',table:'event_materials',filter:`event_id=eq.${eventId}`},()=>{void load().catch(e=>setError(e.message));}).subscribe();return()=>{active.current=false;clearInterval(timer);void db.removeChannel(channel);};},[load,eventId,demo]);
 async function save(kind:'link'|'schedule'|'info',file?:File){setBusy(true);setError('');setMessage('');try{
  if(demo)throw Error('Inicia sessió com a administrador per desar els materials.');
  const form=new FormData();form.set('event',eventId);form.set('kind',kind);if(file)form.set('file',file);else form.set('link',link);
  const res=await fetch('/api/event-materials',{method:'POST',body:form}),body=await res.json();if(!res.ok)throw Error(body.error);
  if(kind==='link')dirty.current=false;await load();setMessage(kind==='link'?'Enllaç desat.':'Fitxer pujat. Els entrenadors assignats ja el poden consultar.');
 }catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const fileUrl=(kind:string)=>apiBase?(kind==='schedule'?data.scheduleUrl||'':data.infoUrl||''):`/api/event-materials?event=${eventId}&file=${kind}&v=${encodeURIComponent(data.updatedAt)}`;
 const uploader=(kind:'schedule'|'info')=><label className="material-upload"><Upload size={20}/><span>{busy?'Pujant…':kind==='schedule'?(data.hasSchedule?'Canviar la imatge':'Pujar la imatge dels horaris'):(data.hasInfo?'Canviar el PDF':'Pujar el PDF d’informació')}<small>{kind==='schedule'?'JPG, PNG o WebP':'PDF'}</small></span><input aria-label={kind==='schedule'?'Imatge dels horaris':'PDF d’informació'} type="file" accept={kind==='schedule'?'image/jpeg,image/png,image/webp':'application/pdf'} disabled={busy||loading} onChange={e=>{const file=e.target.files?.[0];if(file)void save(kind,file);e.target.value='';}}/></label>;
 return localize(<div className="event-materials">
 {error&&<p role="alert" className="error">{error}</p>}{message&&<p role="status" className="success">{message}</p>}
 {section==='Horaris'?<><TimetableEditor eventId={eventId} admin={admin} demo={demo}/>{(admin||data.hasSchedule)&&<details className="panel material-panel tt-image-alternative" open={data.hasSchedule||undefined}><summary><ImagePlus size={21}/>{data.hasSchedule?'Imatge dels horaris':'Imatge alternativa (opcional)'}</summary>
 {loading?<p role="status">Carregant els horaris…</p>:data.hasSchedule?<><a className="schedule-image" href={fileUrl('schedule')} target="_blank" rel="noopener noreferrer"><img src={fileUrl('schedule')} alt="Horaris de la tecnificació"/></a><a className="button secondary" href={fileUrl('schedule')} target="_blank" rel="noopener noreferrer">Obrir la imatge<ExternalLink size={16}/></a></>:null}
 {admin&&uploader('schedule')}
 </details>}</>:<>
 <section className="panel material-panel"><h2><LinkIcon size={21}/>Linktree</h2>
 {admin?<form onSubmit={e=>{e.preventDefault();void save('link');}}><label>Enllaç d’informació<input type="url" maxLength={2000} placeholder="https://linktr.ee/…" value={link} disabled={busy||loading} onChange={e=>{dirty.current=true;setLink(e.target.value);}}/></label><div className="actions"><button disabled={busy||loading}>{busy?'Desant…':'Desa l’enllaç'}</button>{data.link&&<a className="button secondary" href={data.link} target="_blank" rel="noopener noreferrer">Obrir Linktree<ExternalLink size={16}/></a>}</div></form>:loading?<p role="status">Carregant la informació…</p>:data.link?<a className="button secondary material-link" href={data.link} target="_blank" rel="noopener noreferrer">Obrir Linktree<ExternalLink size={16}/></a>:<p>Encara no hi ha cap enllaç publicat.</p>}
 </section>
 <section className="panel material-panel"><h2><FileText size={21}/>PDF d’informació</h2>
 {loading?<p role="status">Carregant el document…</p>:data.hasInfo?<><PdfPreview src={fileUrl('info')}/><div className="material-document"><FileText size={32}/><strong>{data.infoName}</strong><a className="button secondary" href={fileUrl('info')} target="_blank" rel="noopener noreferrer">Obrir el PDF<ExternalLink size={16}/></a></div></>:<div className="material-empty"><FileText size={32}/><p>Encara no s’ha publicat el PDF d’informació.</p></div>}
 {admin&&uploader('info')}
 </section></>}
 </div>);
}
