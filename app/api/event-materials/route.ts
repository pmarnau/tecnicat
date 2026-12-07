import {randomUUID} from 'node:crypto';
import {failure,requireUser,sameOrigin} from '@/lib/server';
import {materialLink,materialType} from '@/lib/event-material';
const headers={'Cache-Control':'private, no-store'};
function eventId(value:unknown){if(typeof value!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))throw Error('Tecnificació no vàlida');return value;}
export async function GET(req:Request){try{
 const {db,member}=await requireUser();if(!['admin','coach'].includes(member.role))throw Error('Accés denegat');
 const params=new URL(req.url).searchParams,id=eventId(params.get('event'));
 const event=await db.from('events').select('id').eq('id',id).single();if(event.error||!event.data)throw Error('No tens accés a aquesta tecnificació');
 const {data,error}=await db.from('event_materials').select('*').eq('event_id',id).maybeSingle();if(error)throw error;
 const kind=params.get('file');
 if(kind){
  if(kind!=='schedule'&&kind!=='info')throw Error('Fitxer no vàlid');
  const path=kind==='schedule'?data?.schedule_path:data?.info_path;if(!path)throw Error('Encara no s’ha pujat aquest fitxer');
  const download=await db.storage.from('event-materials').download(path);if(download.error||!download.data)throw Error('No s’ha pogut obrir el fitxer');
  const bytes=new Uint8Array(await download.data.arrayBuffer()),type=materialType(bytes,kind);
  return new Response(bytes,{headers:{...headers,'Content-Type':type.mime,'X-Content-Type-Options':'nosniff','Content-Disposition':`inline; filename="${kind==='info'?'informacio':'horaris'}.${type.extension}"`}});
 }
 const signed=async(path:string|null|undefined)=>{if(!path)return '';const {data,error}=await db.storage.from('event-materials').createSignedUrl(path,120);if(error)throw error;return data.signedUrl;};
 const [scheduleUrl,infoUrl]=await Promise.all([signed(data?.schedule_path),signed(data?.info_path)]);
 return Response.json({scheduleUrl,infoUrl,link:data?.link_url||'',scheduleName:data?.schedule_name||'',infoName:data?.info_name||'',hasSchedule:!!data?.schedule_path,hasInfo:!!data?.info_path,updatedAt:data?.updated_at||''},{headers});
}catch(e){return failure(e);}}
export async function POST(req:Request){try{
 await sameOrigin();const {db,member}=await requireUser(true),form=await req.formData(),id=eventId(form.get('event')),kind=String(form.get('kind'));
 const event=await db.from('events').select('id').eq('id',id).single();if(event.error||!event.data)throw Error('No tens accés a aquesta tecnificació');
 if(kind==='link'){
  const {error}=await db.rpc('save_event_material',{p_event:id,p_kind:kind,p_value:materialLink(String(form.get('link')||'')),p_name:''});if(error)throw error;
 }else{
  if(kind!=='schedule'&&kind!=='info')throw Error('Material no vàlid');
  const file=form.get('file');if(!(file instanceof File)||!file.size||file.size>10000000)throw Error('Selecciona un fitxer de fins a 10 MB');
  const bytes=new Uint8Array(await file.arrayBuffer()),type=materialType(bytes,kind),path=`${member.org_id}/${id}/${kind}/${randomUUID()}.${type.extension}`;
  const upload=await db.storage.from('event-materials').upload(path,bytes,{contentType:type.mime,upsert:false});if(upload.error)throw upload.error;
  const saved=await db.rpc('save_event_material',{p_event:id,p_kind:kind,p_value:path,p_name:file.name.slice(0,200)});
  if(saved.error){await db.storage.from('event-materials').remove([path]);throw saved.error;}
 }
 return Response.json({ok:true},{headers});
}catch(e){return failure(e);}}
