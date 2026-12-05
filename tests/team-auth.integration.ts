import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
// Opt-in integration test. Generates no email and grants no event or membership.
// Only the disposable account created here is removed in finally.
test('usuari sense contrasenya: sessió Auth real per token intern i cap assignació implícita',async()=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,secret=process.env.SUPABASE_SERVICE_ROLE_KEY!;
 const options={auth:{persistSession:false,autoRefreshToken:false}};
 const admin=createClient(url,secret,options),client=createClient(url,key,options);
 let id:string|undefined;
 try{
  const email=`${randomUUID()}@users.tecnicat.invalid`;
  const created=await admin.auth.admin.createUser({email,email_confirm:true});
  assert.ifError(created.error);id=created.data.user?.id;assert.ok(id);
  const magic=await admin.auth.admin.generateLink({type:'magiclink',email});assert.ifError(magic.error);
  const signed=await client.auth.verifyOtp({token_hash:magic.data.properties.hashed_token,type:'email'});
  assert.ifError(signed.error);assert.equal(signed.data.user?.id,id);
  assert.equal((await client.from('events').select('id')).data?.length,0);
  assert.ok((await client.rpc('coach_event_balance',{p_event:randomUUID()})).error);
  assert.ok((await client.rpc('redeem_coach_invitation',{p_hash:'0'.repeat(64),p_user:id,p_username:'fictici.test',p_name:'Fictici Test'})).error);
 }finally{await client.auth.signOut();if(id)assert.ifError((await admin.auth.admin.deleteUser(id)).error);}
});
