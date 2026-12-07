import {browserDB} from './supabase';
export const basePath=process.env.NEXT_PUBLIC_BASE_PATH||'';
export const apiBase=process.env.NEXT_PUBLIC_API_BASE||'';
export const appPath=(path:string)=>basePath+'/'+path.replace(/^\//,'');
export async function apiFetch(input:string,init:RequestInit={}){
 if(!apiBase)return globalThis.fetch(input,init);
 const headers=new Headers(init.headers),{data}=await browserDB().auth.getSession();
 if(data.session)headers.set('Authorization','Bearer '+data.session.access_token);
 const response=await globalThis.fetch(apiBase+input,{...init,headers,cache:'no-store'});
 if(response.ok&&response.headers.get('content-type')?.includes('application/json')){
  const body=await response.clone().json();if(body._session){const {error}=await browserDB().auth.setSession(body._session);if(error)throw error;delete body._session;return Response.json(body,{status:response.status});}
 }
 return response;
}
export async function connectGoogle(){
 if(!apiBase){window.location.assign('/api/google/connect');return;}
 const r=await apiFetch('/api/google/connect'),body=await r.json();if(!r.ok)throw Error(body.error);window.location.assign(body.url);
}
export async function downloadExport(event:string){
 const r=await apiFetch('/api/export?event='+encodeURIComponent(event));if(!r.ok){const body=await r.json();throw Error(body.error);}
 const url=URL.createObjectURL(await r.blob()),a=document.createElement('a');a.href=url;a.download='inscripcions.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
