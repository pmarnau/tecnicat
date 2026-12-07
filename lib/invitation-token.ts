/** Keep existing invitation links working while new links use only #token. */
export function invitationToken(hash:string){
 const value=hash.replace(/^#/,'');
 const token=/^[a-zA-Z0-9_-]{43}$/.test(value)?value:new URLSearchParams(value).get('invite')||'';
 return /^[a-zA-Z0-9_-]{43}$/.test(token)?token:'';
}
