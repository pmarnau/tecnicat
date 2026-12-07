import {createClient} from '@supabase/supabase-js';
import {AsyncLocalStorage} from 'node:async_hooks';
export const context=new AsyncLocalStorage<{req:Request;db?:ReturnType<typeof createClient>;issuedSession?:unknown}>();
export function serviceDB(){return createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});}
export async function serverDB(){
 const c=context.getStore();if(!c)throw Error('Request context missing');
 if(!c.db){const token=c.req.headers.get('authorization')?.replace(/^Bearer /i,'');c.db=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_ANON_KEY!,{global:{headers:token?{Authorization:`Bearer ${token}`}:{ }},auth:{persistSession:false,autoRefreshToken:false}});
 const signIn=c.db.auth.signInWithPassword.bind(c.db.auth);c.db.auth.signInWithPassword=async value=>{const result=await signIn(value);if(!result.error)c.issuedSession=result.data.session;return result;};
 const set=c.db.auth.setSession.bind(c.db.auth);c.db.auth.setSession=async value=>{const result=await set(value);if(!result.error)c.issuedSession=result.data.session;return result;};}
 return c.db;
}
export async function requireUser(admin=false){const db=await serverDB(),token=context.getStore()!.req.headers.get('authorization')?.replace(/^Bearer /i,'');if(!token)throw Error('No autoritzat');const {data:{user},error}=await db.auth.getUser(token);if(error||!user)throw Error('No autoritzat');const {data:member}=await db.from('memberships').select('*').eq('user_id',user.id).single();if(!member||(admin&&member.role!=='admin'))throw Error('Accés denegat');return {db,user,member};}
export async function sameOrigin(){const origin=context.getStore()!.req.headers.get('origin');if(origin!==new URL(process.env.APP_URL!).origin)throw Error('Origen no autoritzat');}
export function failure(e:unknown){return Response.json({error:e instanceof Error?e.message:String((e as {message?:string})?.message||'Error inesperat')},{status:400});}
export async function assertImportableEvent(db:Awaited<ReturnType<typeof serverDB>>,id:string){const {data:event,error}=await db.from('events').select('archived,privacy_locked,status').eq('id',id).single();if(error||!event)throw Error('No tens accés a aquesta tecnificació');if(event.archived||event.privacy_locked||['finalizada','cancelada'].includes(event.status))throw Error('Revisa l’estat de la tecnificació abans d’importar.');}
