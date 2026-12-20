import {failure,requireUser,sameOrigin} from '@/lib/server';
import {validateTimetable} from '@/lib/timetable';
const headers={'Cache-Control':'private, no-store'};
function eventId(v:unknown){if(typeof v!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v))throw Error('Tecnificació no vàlida');return v;}
export async function GET(req:Request){try{
 const {db,member}=await requireUser();if(!['admin','coach'].includes(member.role))throw Error('Accés denegat');
 const id=eventId(new URL(req.url).searchParams.get('event'));
 const ev=await db.from('events').select('id').eq('id',id).single();if(ev.error||!ev.data)throw Error('No tens accés a aquesta tecnificació');
 const {data,error}=await db.from('event_timetables').select('content,revision,updated_at').eq('event_id',id).maybeSingle();if(error)throw error;
 return Response.json({timetable:data?.content||null,revision:data?.revision||0,updatedAt:data?.updated_at||''},{headers});
}catch(e){return failure(e);}}
export async function POST(req:Request){try{
 await sameOrigin();const {db}=await requireUser(true),body=await req.json(),id=eventId(body.event);
 if(!Number.isInteger(body.revision)||body.revision<0)throw Error('Versió de l’horari no vàlida.');
 const content=validateTimetable(body.timetable);
 const {data,error}=await db.rpc('save_event_timetable',{p_event:id,p_content:content,p_revision:body.revision});if(error)throw error;
 return Response.json({revision:data},{headers});
}catch(e){return failure(e);}}
