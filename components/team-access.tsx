'use client';
import {apiFetch as fetch,appPath,apiBase,connectGoogle,downloadExport} from '@/lib/api-client';
import {useEffect,useState} from 'react';
type Coach={user_id:string;username:string;display_name:string;event_ids:string[]};
type Invite={id:string;event_ids:string[];expires_at:string;accepted:boolean;revoked:boolean};
type Event={id:string;name:string};
export function TeamAccess({events,demo,onChanged}:{events:Event[];demo:boolean;onChanged:()=>Promise<void>}){
 const [selected,setSelected]=useState<string[]>([]),[editing,setEditing]=useState<Coach|null>(null),[coaches,setCoaches]=useState<Coach[]>([]),[invites,setInvites]=useState<Invite[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[link,setLink]=useState('');
 const names=(ids:string[])=>ids.map(id=>events.find(e=>e.id===id)?.name||'Tecnificació').join(' · ');
 async function load(){if(demo)return;const res=await fetch('/api/team',{cache:'no-store'});const data=await res.json();if(!res.ok)throw Error(data.error);setCoaches(data.coaches||[]);setInvites(data.invitations||[]);}
 useEffect(()=>{load().catch(e=>setError(e.message));},[demo]);
 async function save(body:unknown){
  setBusy(true);setError('');setMessage('');setLink('');
  try{const res=await fetch('/api/team',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await res.json();if(!res.ok)throw Error(data.error);setLink(data.invitationUrl||'');setMessage(data.invitationUrl?'Enllaç creat. Comparteix-lo només amb l’entrenador que vols convidar.':(body as {remove?:string}).remove?'Entrenador eliminat.':'Accés actualitzat.');if((body as {remove?:string}).remove===editing?.user_id){setEditing(null);setSelected([]);}await load();await onChanged();}catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <div className="team-access"><h2>Convidar entrenadors</h2><p>Tria quines tecnificacions podran consultar i comparteix una invitació. Només lectura: no podran modificar dades.</p>
 {demo?<p>Inicia sessió com a administrador per gestionar l’equip.</p>:<>
 <form onSubmit={e=>{e.preventDefault();save(editing?{user:editing.user_id,events:selected}:{events:selected});}}>
 {editing&&<h3>Accés de {editing.display_name}</h3>}
 <fieldset className="team-events"><legend>Quines tecnificacions podrà consultar?</legend>{events.map(event=><label className="check" key={event.id}><input type="checkbox" disabled={busy} checked={selected.includes(event.id)} onChange={e=>setSelected(old=>e.target.checked?[...old,event.id]:old.filter(id=>id!==event.id))}/>{event.name}</label>)}</fieldset>
 <div className="actions"><button disabled={busy||(!editing&&!selected.length)}>{editing?'Desar accés':'Generar enllaç d’invitació'}</button>{editing&&<button type="button" className="secondary" disabled={busy} onClick={()=>{setEditing(null);setSelected([]);setLink('');}}>Cancel·lar edició</button>}</div>
 </form>
 {error&&<p className="error" role="alert">{error}</p>}{message&&<p className="success" role="status">{message}</p>}
 {link&&<div className="team-invitation"><label>Enllaç privat d’invitació<input readOnly value={link} aria-label="Enllaç privat d’invitació"/></label><button className="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(link);setMessage('Enllaç copiat. Ja el pots compartir amb l’entrenador.');}catch{setError('Selecciona l’enllaç i copia’l manualment.');}}}>Copiar invitació</button><p>L’entrenador només haurà de posar el nom i cognoms, sense contrasenya. Comparteix un enllaç privat per persona: el podrà tornar a utilitzar durant 7 dies.</p></div>}
 {!!invites.filter(i=>!i.accepted&&!i.revoked&&Date.parse(i.expires_at)>Date.now()).length&&<><h3>Invitacions pendents</h3><div className="team-members">{invites.filter(i=>!i.accepted&&!i.revoked&&Date.parse(i.expires_at)>Date.now()).map(i=><article key={i.id}><div><strong>{names(i.event_ids)}</strong><p>Vàlida fins al {new Date(i.expires_at).toLocaleDateString('ca')}</p></div><button className="secondary" disabled={busy} onClick={()=>save({revoke:i.id})}>Anul·lar invitació</button></article>)}</div></>}
 <h3>Entrenadors amb accés</h3>{!coaches.length?<p>Encara no s’ha incorporat cap entrenador.</p>:<div className="team-members">{coaches.map(c=><article key={c.user_id}><div><strong>{c.display_name}</strong><p>Usuari: {c.username}</p><p>{c.event_ids.length?names(c.event_ids):'Sense tecnificacions assignades'}</p><small>Només lectura</small></div><div className="actions"><button className="secondary" disabled={busy} onClick={()=>{setEditing(c);setSelected(c.event_ids);setLink('');setMessage('');}}>Canviar tecnificacions</button><button className="secondary" disabled={busy||!c.event_ids.length} onClick={()=>{if(window.confirm(`Retirar l’accés de ${c.display_name}?`))save({user:c.user_id,events:[]});}}>Retirar accés</button>{!c.event_ids.length&&<button className="danger" disabled={busy} onClick={()=>{if(window.confirm(`Eliminar ${c.display_name} de TECNICAT? S’eliminarà de l’equip i no tindrà accés a cap tecnificació.`))save({remove:c.user_id});}}>Eliminar</button>}</div></article>)}</div>}
 </>}
 </div>;
}
