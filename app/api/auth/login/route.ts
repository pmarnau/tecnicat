import {failure,sameOrigin,serverDB,serviceDB} from '@/lib/server';
import {usernameFromName} from '@/lib/username';
import {authLimit} from '@/lib/auth-limits';
export async function POST(req:Request){try{
 await sameOrigin();const body=await req.json();const login=String(body.login||'').trim().toLowerCase(),password=body.password;
 if(!login||login.length>254||typeof password!=='string'||password.length>256)throw Error('Usuari o contrasenya incorrectes');
 await authLimit('login:'+login);let email=login;
 if(!login.includes('@')){const {data,error}=await serviceDB().rpc('resolve_coach_username',{p_username:usernameFromName(login)});if(error||!data)throw Error('Usuari o contrasenya incorrectes');email=data;}
 const db=await serverDB();const {error}=await db.auth.signInWithPassword({email,password});if(error)throw Error('Usuari o contrasenya incorrectes');
 return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});
}catch(e){return failure(e);}}
