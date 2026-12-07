'use client';
import {localize,useLanguage,languageLocale,translate,LanguageSwitch} from '@/components/language';

import {useEffect,useRef,useState} from 'react';
import {browserDB} from '@/lib/supabase';
import type {CashContribution} from '@/lib/cash-settlement';
type CashEvent={id:string;cash_change_note?:string;cash_initial_cents?:number;cash_contributions?:CashContribution[];cash_change_revision?:number};
export function CashChange({event,readOnly=false,onSaved}:{event:CashEvent;balance:{collected:number;actual:number;cash:number};count:number|null;readOnly?:boolean;onSaved:()=>Promise<void>}){
 useLanguage();

 const [note,setNote]=useState(event.cash_change_note||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const original=useRef(note);
 useEffect(()=>{setNote(event.cash_change_note||'');original.current=event.cash_change_note||'';setError('');},[event.id,event.cash_change_revision,event.cash_change_note]);
 async function save(){if(note===original.current||busy)return;setBusy(true);setError('');try{
  const {error}=await browserDB().rpc('save_cash_change_note',{p_event:event.id,p_note:note,p_revision:event.cash_change_revision||0});if(error)throw error;
  original.current=note;await onSaved();
 }catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return localize(<section className="panel cash-change"><h2>Canvi aportat</h2>
 {readOnly?<p className="change-note">{note||'No hi ha cap aportació anotada.'}</p>:<label>Qui aporta canvi i quina quantitat?<textarea maxLength={4000} rows={3} disabled={busy} value={note} onChange={e=>setNote(e.target.value)} onBlur={()=>void save()}/></label>}
 {busy&&<small role="status">Desant…</small>}{error&&<p role="alert" className="error">{error} <button className="secondary" onClick={()=>void save()}>Torna-ho a provar</button></p>}
 </section>);
}
