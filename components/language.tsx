'use client';
import {cloneElement,isValidElement,useEffect,useSyncExternalStore,type ReactNode,type ReactElement} from 'react';
import {translateText,type Language} from '@/lib/translations';
let language:Language='ca',initialized=false;
const listeners=new Set<()=>void>();
const notify=()=>listeners.forEach(fn=>fn());
export const translate=(text:string)=>translateText(text,language);
export const languageLocale=()=>language==='es'?'es-ES':'ca-ES';
function apply(next:Language){language=next;document.documentElement.lang=next;document.title=next==='es'?'TECNICAT · Gestión de tecnificaciones':'TECNICAT · Gestió de tecnificacions';notify();}
export function setLanguage(next:Language){try{localStorage.setItem('tecnicat-language',next);}catch{}apply(next);}
export function useLanguage(){
 const value=useSyncExternalStore(fn=>{listeners.add(fn);return()=>{listeners.delete(fn);};},()=>language,()=> 'ca' as Language);
 useEffect(()=>{if(initialized)return;initialized=true;let next:Language='ca';try{if(localStorage.getItem('tecnicat-language')==='es')next='es';}catch{}apply(next);window.addEventListener('storage',e=>{if(e.key==='tecnicat-language')apply(e.newValue==='es'?'es':'ca');});},[]);
 return value;
}
/** Localize presentation only: form values, identifiers, handlers and stored records stay unchanged. */
export function localize(node:ReactNode):ReactNode{
 if(typeof node==='string')return translate(node);
 if(Array.isArray(node))return node.map(localize);
 if(!isValidElement(node))return node;
 const element=node as ReactElement<Record<string,unknown>>,props=element.props;
 if(props.translate==='no')return node;
 const next:Record<string,unknown>={};
 if(typeof element.type==='string'){
  for(const key of ['aria-label','title','placeholder','alt','label','data-label'])if(typeof props[key]==='string')next[key]=translate(props[key] as string);
  if(typeof props['data-label']==='string')next['data-field']=props['data-field']||props['data-label'];
  if(element.type==='option'&&props.value===undefined&&typeof props.children==='string')next.value=props.children;
 }
 if(props.children!==undefined)next.children=localize(props.children as ReactNode);
 return cloneElement(element,next);
}
export function LanguageSwitch(){const selected=useLanguage();return <div className="language-switch" aria-label="Idioma"><span>Idioma</span><div role="group" aria-label="Idioma"><button type="button" lang="ca" aria-pressed={selected==='ca'} onClick={()=>setLanguage('ca')}>Català</button><button type="button" lang="es" aria-pressed={selected==='es'} onClick={()=>setLanguage('es')}>Castellano</button></div></div>;}
