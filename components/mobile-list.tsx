'use client';
import {localize,useLanguage,languageLocale,translate,LanguageSwitch} from '@/components/language';

import {useEffect,useState} from 'react';
export function useMobileList<T>(items:T[],resetKey:string,size=8){
 const [mobile,setMobile]=useState(false),[page,setPage]=useState(0);
 useEffect(()=>{const media=window.matchMedia('(max-width: 760px)');const update=()=>setMobile(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
 useEffect(()=>setPage(0),[resetKey]);
 const pages=Math.max(1,Math.ceil(items.length/size)),current=Math.min(page,pages-1);
 return {items:mobile?items.slice(current*size,(current+1)*size):items,page:current,pages,total:items.length,setPage};
}
export function MobilePager({page,pages,total,setPage}:{page:number;pages:number;total:number;setPage:(page:number)=>void}){
 useLanguage();

 if(pages<2)return null;
 return localize(<nav className="mobile-pager" aria-label="Pàgines del llistat"><button className="secondary" disabled={page===0} onClick={e=>{setPage(page-1);e.currentTarget.closest('.payment-list,.mobile-roster')?.scrollIntoView({block:'start',behavior:'smooth'});}}>Anterior</button><span aria-live="polite">{page+1} de {pages}<small>{total} registres</small></span><button className="secondary" disabled={page===pages-1} onClick={e=>{setPage(page+1);e.currentTarget.closest('.payment-list,.mobile-roster')?.scrollIntoView({block:'start',behavior:'smooth'});}}>Següent</button></nav>);
}
