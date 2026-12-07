import {createHash,randomUUID,randomBytes} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {failure,sameOrigin,serverDB,serviceDB} from '@/lib/server';
import {invitationName,invitationNameKey,invitationUsername} from '@/lib/coach-invitation';
import {authLimit} from '@/lib/auth-limits';
export async function POST(req:Request){
 let created:string|undefined,redeemed=false;
 const service=serviceDB();
 try{
  await sameOrigin();const body=await req.json();const token=body.token,name=invitationName(body.name);
  if(typeof token!=='string'||!/^[a-zA-Z0-9_-]{43}$/.test(token))throw Error('La invitació no és vàlida');
  await authLimit('invite:'+token,20);
  const hash=createHash('sha256').update(token).digest('hex');
  const entry=await service.rpc('coach_link_entry',{p_hash:hash});if(entry.error)throw entry.error;
  let email:string,username:string,userId:string;
  if(entry.data.accepted){
   if(invitationNameKey(name)!==invitationNameKey(entry.data.name))throw Error('Aquest enllaç ja està vinculat a un altre nom. Escriu el nom i cognoms amb què vas entrar el primer cop.');
   email=entry.data.email;username=entry.data.username;userId=entry.data.user_id;
  }else{
   email=`${randomUUID()}@users.tecnicat.invalid`;username=invitationUsername(name,randomBytes(6).toString('hex'));
   const {data,error}=await service.auth.admin.createUser({email,email_confirm:true});
   if(error||!data.user)throw Error('No s’ha pogut preparar l’accés. Torna-ho a intentar.');created=data.user.id;userId=created;
  }
  // The bearer invitation, never a name lookup, authorizes this passwordless session.
  // generateLink does not send an email; its one-time hash stays on the server.
  const generated=await service.auth.admin.generateLink({type:'magiclink',email});
  if(generated.error||generated.data.user.id!==userId)throw Error('No s’ha pogut iniciar la sessió. Torna-ho a intentar.');
  const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
  const signed=await client.auth.verifyOtp({token_hash:generated.data.properties.hashed_token,type:'email'});
  if(signed.error||!signed.data.session||signed.data.user?.id!==userId)throw Error('No s’ha pogut iniciar la sessió. Torna-ho a intentar.');
  if(!entry.data.accepted){const {error}=await service.rpc('claim_passwordless_coach_link',{p_hash:hash,p_user:userId,p_username:username,p_name:name});if(error)throw error;redeemed=true;}
  // Recheck revocation and live membership before issuing any browser session.
  const current=await service.rpc('coach_link_entry',{p_hash:hash});if(current.error||current.data?.user_id!==userId)throw current.error||Error('L’enllaç ja no és vàlid');
  const profile=await service.auth.admin.updateUserById(userId,{user_metadata:{full_name:current.data.name||name}});if(profile.error)throw Error('No s’ha pogut preparar el perfil. Torna-ho a intentar.');
  const db=await serverDB();const session=await db.auth.setSession({access_token:signed.data.session.access_token,refresh_token:signed.data.session.refresh_token});if(session.error)throw Error('Torna a obrir l’enllaç d’invitació per entrar.');
  return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});
 }catch(e){if(created&&!redeemed)await service.auth.admin.deleteUser(created);return failure(e);}
}
