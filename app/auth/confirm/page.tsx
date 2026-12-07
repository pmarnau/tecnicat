'use client';
import {localize,useLanguage,languageLocale,translate,LanguageSwitch} from '@/components/language';

import {apiFetch as fetch,appPath,apiBase,connectGoogle,downloadExport} from '@/lib/api-client';
import {invitationToken} from '@/lib/invitation-token';
import {useEffect,useState,useRef} from 'react';
export default function AcceptInvitation(){
 useLanguage();

 const [token,setToken]=useState(''),[name,setName]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const initialized=useRef(false);
 useEffect(()=>{if(initialized.current)return;initialized.current=true;const u=new URL(window.location.href);setToken(invitationToken(u.hash));window.history.replaceState(null,'',window.location.pathname);},[]);
 return localize(<main className="login"><section className="login-card"><LanguageSwitch/><h1>Benvingut a TECNICAT</h1><p>Escriu el teu nom i cognoms per consultar les tecnificacions que t’han compartit.</p>
 {error&&<p role="alert" className="error">{error}</p>}
 <form onSubmit={async e=>{e.preventDefault();setError('');setBusy(true);try{const res=await fetch('/api/team/accept',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,name})});const data=await res.json();if(!res.ok)throw Error(data.error);window.location.assign(appPath(''));}catch(e){setError((e as Error).message);setBusy(false);}}}>
 <label>Nom i cognoms<input autoComplete="name" required minLength={3} maxLength={100} disabled={busy} value={name} onChange={e=>setName(e.target.value)}/></label>
 <button disabled={busy||!token}>{busy?'Entrant…':'Entrar'}</button></form>
 {!token&&<p>Obre l’enllaç complet que t’ha passat l’administrador.</p>}</section></main>);
}
