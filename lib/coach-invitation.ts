export function invitationName(value:unknown){
 if(typeof value!=='string')throw Error('Escriu el teu nom i cognoms');
 const name=value.trim().replace(/\s+/g,' ');
 if(name.length<3||name.length>100||!/^\p{L}[\p{L}\p{M} .’'·-]*\p{L}$/u.test(name))throw Error('Escriu el teu nom i cognoms');
 return name;
}
export function invitationNameKey(value:string){return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ca');}
export function invitationUsername(name:string,suffix:string){
 const prefix=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'.').replace(/^\.+|\.+$/g,'').slice(0,40)||'entrenador';
 return `${prefix}.${suffix}`;
}
