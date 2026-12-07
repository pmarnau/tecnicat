import {env} from './runtime.ts';
import {context,serviceDB,failure} from './server.ts';
import {connect,callback} from './google-oauth.ts';
let configPromise:Promise<void>|undefined;
async function initialize(){
 const runtime=await serviceDB().rpc('tecnicat_runtime_config');if(runtime.error)throw Error('Server configuration: '+runtime.error.message);
 for(const [key,value] of Object.entries(runtime.data||{}))env[key]=String(value);
 env.NEXT_PUBLIC_SUPABASE_URL=env.SUPABASE_URL;
 env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=env.SUPABASE_ANON_KEY;
 env.API_BASE_URL=env.SUPABASE_URL+'/functions/v1/tecnicat-api';
}
Deno.serve(async req=>{
 try{await (configPromise??=initialize());}catch(e){configPromise=undefined;return failure(e);}
 const origin=new URL(env.APP_URL!).origin;
 const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Cache-Control':'private, no-store','Vary':'Origin'};
 if(req.method==='OPTIONS')return new Response(null,{status:req.headers.get('origin')===origin?204:403,headers});
 const path=new URL(req.url).pathname.replace(/^.*\/tecnicat-api/,'');
 return context.run({req},async()=>{try{
  let res:Response;
  if(path==='/api/google/connect'&&req.method==='GET')res=await connect();
  else if(path==='/api/google/callback'&&req.method==='GET')res=await callback(req);
  else {const {routes}=await import('./routes.ts');const loader=routes[path as keyof typeof routes];const module=loader?await loader():undefined,handler=module?.[req.method];if(typeof handler!=='function')return new Response('Not found',{status:404,headers});res=await handler(req);}
  const session=context.getStore()?.issuedSession;
  if(session&&res.ok&&res.headers.get('content-type')?.includes('application/json'))res=Response.json({...await res.json(),_session:session},{status:res.status});
  const resultHeaders=new Headers(res.headers);for(const [k,v] of Object.entries(headers))resultHeaders.set(k,v);
  return new Response(res.body,{status:res.status,headers:resultHeaders});
 }catch(e){const res=failure(e);return new Response(res.body,{status:400,headers:{...headers,'Content-Type':'application/json'}});}});
});
