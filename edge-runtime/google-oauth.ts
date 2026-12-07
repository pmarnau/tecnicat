import {randomBytes,createHash} from 'node:crypto';
import {requireUser,serviceDB,sameOrigin,failure} from './server.ts';
import {exchange,encrypt,redirectURI} from './lib/google.ts';
export async function connect(){try{
 await sameOrigin();const {user,member}=await requireUser(true),state=randomBytes(32).toString('hex'),verifier=randomBytes(48).toString('base64url');
 const {error}=await serviceDB().rpc('tecnicat_oauth_start',{p_hash:createHash('sha256').update(state).digest('hex'),p_user:user.id,p_org:member.org_id,p_verifier:verifier});if(error)throw error;
 const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');url.search=new URLSearchParams({client_id:process.env.GOOGLE_CLIENT_ID!,redirect_uri:redirectURI(),response_type:'code',scope:'https://www.googleapis.com/auth/drive.metadata.readonly https://www.googleapis.com/auth/spreadsheets.readonly https://www.googleapis.com/auth/forms.body.readonly https://www.googleapis.com/auth/forms.responses.readonly',access_type:'offline',prompt:'consent',state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'}).toString();return Response.json({url:url.toString()});
}catch(e){return failure(e);}}
export async function callback(req:Request){try{
 const u=new URL(req.url),state=u.searchParams.get('state'),code=u.searchParams.get('code');if(!state||!/^[a-f0-9]{64}$/.test(state)||!code)throw Error('Autorització no vàlida');
 const {data:s,error}=await serviceDB().rpc('tecnicat_oauth_finish',{p_hash:createHash('sha256').update(state).digest('hex')});if(error||!s)throw Error('Autorització caducada');
 const token=await exchange({code,grant_type:'authorization_code',redirect_uri:redirectURI(),code_verifier:s.verifier});if(!token.refresh_token)throw Error('Google no ha retornat accés offline. Torna a connectar el compte.');
 const saved=await serviceDB().rpc('save_google_token',{p_org:s.org,p_owner:s.uid,p_encrypted:encrypt(token.refresh_token)});if(saved.error)throw saved.error;
 return Response.redirect(process.env.APP_URL!+'?google=connected');
}catch(e){return failure(e);}}
