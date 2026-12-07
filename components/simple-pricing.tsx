"use client";
import {localize,useLanguage,languageLocale,translate,LanguageSwitch} from '@/components/language';

import { useState } from 'react';
type Option={id:string;category:string;name:string;amount:number};
export function pricingOptions(p:any):Option[] {
 if(Array.isArray(p.discountOptions))return p.discountOptions;
 return [...(p.siblingDiscount?[{id:'siblings',category:'Germans',name:'',amount:p.siblingDiscount}]:[]),...Object.entries(p.clubDiscounts||{}).map(([name,amount],i)=>({id:'club-'+i,category:'Club',name,amount:Number(amount)}))];
}
export function SimplePricing({price,onPrice,value,onChange}:{price:string;onPrice:(s:string)=>void;value:string;onChange:(s:string)=>void}) {
 useLanguage();

 const p=JSON.parse(value),options=pricingOptions(p),categories=Array.from(new Set(['Germans','Club','Altres',...(p.discountCategories||[]),...options.map(o=>o.category)]));
 const [showPrice,setShowPrice]=useState(true),[newCategory,setNewCategory]=useState(''),[addingCategory,setAddingCategory]=useState(false);
 function save(next:Option[],extra:any={}) {
  const clubs:Record<string,number>={};for(const o of next.filter(o=>o.category==='Club'&&o.name.trim()))clubs[o.name.trim()]=(clubs[o.name.trim()]||0)+o.amount;
  onChange(JSON.stringify({...p,...extra,mode:'fixed',discountOptions:next,siblingDiscount:next.filter(o=>o.category==='Germans').reduce((n,o)=>n+o.amount,0),clubDiscounts:clubs}));
 }
 return localize(<div className="simple-pricing">
 <div className="actions"><button type="button" className="secondary" onClick={()=>setShowPrice(!showPrice)}>Preu fix</button><button type="button" className="secondary" onClick={()=>save([...options,{id:crypto.randomUUID(),category:'Altres',name:'',amount:0}])}>Afegir descompte</button><button type="button" className="secondary" onClick={()=>setAddingCategory(!addingCategory)}>Categories de descompte</button></div>
 {showPrice&&<label className="fixed-price-field">Preu de la tecnificació (€)<input inputMode="decimal" required value={price} onChange={e=>onPrice(e.target.value)}/></label>}
 {addingCategory&&<div className="category-entry"><label>Nova categoria<input value={newCategory} onChange={e=>setNewCategory(e.target.value)} placeholder="Per exemple: Col·laboradors"/></label><button type="button" className="secondary" disabled={!newCategory.trim()||categories.includes(newCategory.trim())} onClick={()=>{save(options,{discountCategories:[...categories,newCategory.trim()]});setNewCategory('');}}>Afegir categoria</button></div>}
 {options.map((o,i)=><div className="discount-option" key={o.id}><label>Categoria<select value={o.category} onChange={e=>save(options.map((n,j)=>j===i?{...n,category:e.target.value}:n))}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>{o.category==='Club'?'Nom del club':'Nom del descompte'}<input value={o.name} onChange={e=>save(options.map((n,j)=>j===i?{...n,name:e.target.value}:n))}/></label><label>Import (€)<input type="number" min="0" step="0.01" value={o.amount/100} onChange={e=>save(options.map((n,j)=>j===i?{...n,amount:Math.round(Number(e.target.value)*100)}:n))}/></label><button type="button" className="text-button" onClick={()=>save(options.filter((_,j)=>j!==i))}>Treure</button></div>)}
 </div>);
}
