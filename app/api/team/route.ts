import {randomBytes,createHash} from 'node:crypto';
import {failure,requireUser,sameOrigin} from '@/lib/server';
const headers={'Cache-Control':'no-store'};
export async function GET(){try{
 const {db}=await requireUser(true);
 const [coaches,invitations]=await Promise.all([db.rpc('list_coach_accounts'),db.rpc('list_coach_invitation_links')]);
 if(coaches.error||invitations.error) throw coaches.error||invitations.error;
 return Response.json({coaches:coaches.data,invitations:invitations.data},{headers});
}catch(e){return failure(e);}}
export async function POST(req:Request){try{
 await sameOrigin();const {db}=await requireUser(true);const body=await req.json();
 if(body.remove){const {error}=await db.rpc('remove_unassigned_coach',{p_user:body.remove});if(error)throw error;return Response.json({ok:true},{headers});}
 if(body.revoke){const {error}=await db.rpc('revoke_coach_invitation',{p_id:body.revoke});if(error)throw error;return Response.json({ok:true},{headers});}
 const events=[...new Set<string>(Array.isArray(body.events)?body.events:[])];
 if(events.length>100||events.some(id=>typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id)))throw Error('Tria tecnificacions vàlides');
 if(body.user){const {error}=await db.rpc('save_coach_events',{p_user:body.user,p_events:events});if(error)throw error;return Response.json({ok:true},{headers});}
 if(!events.length)throw Error('Selecciona almenys una tecnificació');
 const token=randomBytes(32).toString('base64url'),hash=createHash('sha256').update(token).digest('hex');
 const {error}=await db.rpc('create_coach_invitation',{p_hash:hash,p_events:events});if(error)throw error;
 const url=new URL('auth/confirm/',process.env.APP_URL!.replace(/\/?$/,'/'));url.hash=new URLSearchParams({invite:token}).toString();
 return Response.json({invitationUrl:url.toString()},{headers});
}catch(e){return failure(e);}}
