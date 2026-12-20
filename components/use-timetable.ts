'use client';
import {useEffect,useRef,useState} from 'react';
import {apiFetch} from '@/lib/api-client';
import {browserDB} from '@/lib/supabase';
import {validateTimetable,type Timetable} from '@/lib/timetable';
import {TimetableSaveQueue} from '@/lib/timetable-save';
const pending=new Map<string,Promise<void>>();
export function useTimetable(eventId:string,admin:boolean,demo:boolean){
 const [,redraw]=useState(0),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(''),[history,setHistory]=useState<(Timetable|null)[]>([]);
 const live=useRef(true),queueRef=useRef<TimetableSaveQueue|null>(null);
 if(!queueRef.current)queueRef.current=new TimetableSaveQueue(async(timetable,revision)=>{
  if(!admin||demo)throw Error('Inicia sessió com a administrador per desar els horaris.');
  const res=await apiFetch('/api/timetable',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event:eventId,revision,timetable})}),body=await res.json();if(!res.ok)throw Error(body.error);return body.revision;
 },()=>{if(live.current)redraw(n=>n+1);});
 const q=queueRef.current;
 async function load(force=false){await pending.get(eventId);if(q.running||(!force&&q.dirty))return;if(demo){setLoading(false);return;}const before=q.revision;const res=await apiFetch('/api/timetable?event='+encodeURIComponent(eventId)),body=await res.json();if(!res.ok)throw Error(body.error);if(!live.current||q.running||q.revision!==before||(!force&&q.dirty))return;q.reset(body.timetable?validateTimetable(body.timetable):null,body.revision);setLoadError('');setLoading(false);if(force)setHistory([]);}
 function track(p:Promise<void>){pending.set(eventId,p);void p.finally(()=>{if(pending.get(eventId)===p)pending.delete(eventId);});}
 function update(next:Timetable){if(!admin)return;const value=validateTimetable(next);setHistory(h=>[...h.slice(-19),q.current]);track(q.update(value));}
 function undo(){const previous=history.at(-1);if(!previous)return;setHistory(h=>h.slice(0,-1));track(q.update(previous));}
 useEffect(()=>{live.current=true;void load().catch(e=>{if(live.current){setLoadError(e.message);setLoading(false);}});const timer=setInterval(()=>{if(document.visibilityState==='visible')void load().catch(e=>live.current&&setLoadError(e.message));},60000);const unload=(e:BeforeUnloadEvent)=>{if(q.dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',unload);const db=demo?null:browserDB(),channel=db?.channel('timetable-'+eventId).on('postgres_changes',{event:'*',schema:'public',table:'event_timetables',filter:`event_id=eq.${eventId}`},()=>{void load().catch(e=>live.current&&setLoadError(e.message));}).subscribe();return()=>{live.current=false;clearInterval(timer);window.removeEventListener('beforeunload',unload);if(channel)void db?.removeChannel(channel);};},[eventId]);
 return {data:q.current,loading,saving:!!q.running,dirty:q.dirty,error:q.error||loadError,update,undo,canUndo:!!history.at(-1),retry:()=>track(q.flush()),reload:()=>void load(true).catch(e=>setLoadError(e.message))};
}
