'use client';
import {localize,useLanguage,languageLocale,translate,LanguageSwitch} from '@/components/language';

import {useEffect,useRef,useState} from 'react';
import {appPath} from '@/lib/api-client';
export function PdfPreview({src}:{src:string}){
 useLanguage();

 const canvas=useRef<HTMLCanvasElement>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const file=src.split('?')[0];
 useEffect(()=>{
  let disposed=false,task:import('pdfjs-dist').PDFDocumentLoadingTask|undefined;
  setLoading(true);setError('');
  void (async()=>{
   const pdfjs=await import('pdfjs-dist');if(disposed)return;
   pdfjs.GlobalWorkerOptions.workerSrc=appPath('pdfjs/pdf.worker.min.mjs');
   task=pdfjs.getDocument({url:src,cMapUrl:appPath('pdfjs/cmaps/'),cMapPacked:true,standardFontDataUrl:appPath('pdfjs/standard_fonts/'),wasmUrl:appPath('pdfjs/wasm/'),enableXfa:false});
   const doc=await task.promise,page=await doc.getPage(1);if(disposed||!canvas.current)return;
   const node=canvas.current,base=page.getViewport({scale:1}),width=Math.min(2048,(node.parentElement?.clientWidth||800)*Math.min(devicePixelRatio||1,2)),viewport=page.getViewport({scale:width/base.width});
   node.width=Math.ceil(viewport.width);node.height=Math.ceil(viewport.height);
   await page.render({canvas:node,viewport}).promise;if(!disposed)setLoading(false);
  })().catch(()=>{if(!disposed){setError('No s’ha pogut carregar la vista prèvia. Pots obrir el PDF amb el botó de sota.');setLoading(false);}});
  return()=>{disposed=true;void task?.destroy();};
 },[file]);
 return localize(<div className="material-pdf-preview">{loading&&<p role="status">Carregant la primera pàgina…</p>}{error&&<p role="alert">{error}</p>}<canvas ref={canvas} hidden={loading||!!error} role="img" aria-label="Primera pàgina del PDF d’informació"/></div>);
}
