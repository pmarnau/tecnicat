"use client";
import {localize,useLanguage,languageLocale,translate,LanguageSwitch} from '@/components/language';

import { useState } from 'react';
import { pricingOptions } from './simple-pricing';
import { browserDB } from '@/lib/supabase';
import { cents, euro, type Reg } from '@/lib/money';
export function ParticipantDiscount({registration,eventPricing,onClose,onSaved}:{registration:Reg;eventPricing:any;onClose:()=>void;onSaved:()=>Promise<void>}) {
 useLanguage();

 const previous=registration.discount_breakdown;
 const [sibling,setSibling]=useState(String((previous?.sibling||0)/100)),[club,setClub]=useState(String((previous?.club||0)/100)),[other,setOther]=useState(String((previous?.other??(previous?0:registration.discount_cents))/100));
 const clubRule=Object.entries(eventPricing?.clubDiscounts||{}).find(([name])=>name.toLowerCase().includes('sant juli'));
 const [clubName,setClubName]=useState(previous?.club_name||clubRule?.[0]||'CPA Sant Julia de Vilatorta');
 const configuredDiscounts=pricingOptions(eventPricing||{});
 const siblingPreset=Number(eventPricing?.siblingDiscount||0);
 const [reason,setReason]=useState('Descompte de la inscripció'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const base=registration.original_cents+Number(registration.price_snapshot?.rules?.supplement||0);
 let total=0,valid=true;try{total=cents(sibling)+cents(club)+cents(other);if(total>base)valid=false;}catch{valid=false;}
 return localize(<div className="modal-backdrop"><section className="modal discount-modal" role="dialog" aria-modal="true" aria-label="Descompte de la participant"><div className="section-title"><div><h2>Aplicar descompte</h2><p>{registration.name}</p></div><button className="icon" aria-label="Tancar" disabled={busy} onClick={onClose}>×</button></div>
 <p>Preu abans de descomptes: <strong>{euro(base)}</strong></p>
 {error&&<p role="alert" className="error">{error}</p>}
 <form onSubmit={async e=>{e.preventDefault();if(!valid)return;setBusy(true);setError('');try{
 const {error}=await browserDB().rpc('set_registration_discount',{p_id:registration.id,p_sibling:cents(sibling),p_club:cents(club),p_other:cents(other),p_club_name:clubName,p_reason:reason});if(error)throw error;await onSaved();onClose();
 }catch(e){setError(e instanceof Error?e.message:String((e as any)?.message||'No s’ha pogut desar el descompte'));}finally{setBusy(false);}}}>
 {configuredDiscounts.length>0&&<label>Descomptes configurats<select defaultValue="" onChange={e=>{const option=configuredDiscounts.find(o=>o.id===e.target.value);if(!option)return;if(option.category==='Germans')setSibling(String(option.amount/100));else if(option.category==='Club'){setClub(String(option.amount/100));setClubName(option.name);}else setOther(String(option.amount/100));setReason(`${option.category}${option.name?': '+option.name:''}`);e.target.value='';}}><option value="">Tria un descompte</option>{configuredDiscounts.map(option=><option key={option.id} value={option.id}>{option.category}{option.name?' · '+option.name:''} · {euro(option.amount)}</option>)}</select></label>}
 <div className="discount-row"><label>Germans (€)<input inputMode="decimal" value={sibling} onChange={e=>setSibling(e.target.value)} required/></label><button type="button" className="secondary" disabled={!siblingPreset||busy} onClick={()=>setSibling(String(siblingPreset/100))}>{siblingPreset?`Aplicar ${euro(siblingPreset)}`:'Configura l’import a la tecnificació'}</button></div>
 <div className="discount-row"><label>Club (€)<input inputMode="decimal" value={club} onChange={e=>setClub(e.target.value)} required/></label></div>
 <p className="muted">Només per a participants del {clubName}. No s’aplica a totes les inscrites.</p>
 <label>Altres descomptes (€)<input inputMode="decimal" value={other} onChange={e=>setOther(e.target.value)} required/></label>
 <label>Motiu<input required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>
 <div className="discount-summary"><span>Descompte total<strong>{valid?euro(total):'Import no vàlid'}</strong></span><span>Total a pagar<strong>{valid?euro(base-total):'—'}</strong></span></div>
 <div className="actions"><button disabled={busy||!valid}>{busy?'Desant…':'Desar el descompte'}</button><button type="button" className="secondary" disabled={busy} onClick={()=>{setSibling('0');setClub('0');setOther('0');setReason('Retirada del descompte');}}>Treure els descomptes</button></div>
 <p className="muted">Els imports es poden combinar. Es conserven quan s’actualitzen les inscripcions des de Google.</p>
 </form></section></div>);
}
