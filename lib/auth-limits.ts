import 'server-only';
import {createHmac} from 'node:crypto';
import {serviceDB} from './server';
export async function authLimit(identifier:string,limit=10){
 const key=createHmac('sha256',process.env.SUPABASE_SERVICE_ROLE_KEY!).update(identifier).digest('hex');
 const {data,error}=await serviceDB().rpc('check_auth_attempt',{p_key:key,p_limit:limit});
 if(error||data!==true) throw Error('Massa intents. Torna-ho a provar d’aquí a 15 minuts.');
}
