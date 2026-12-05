export function usernameFromName(value:string){
 const result=value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,'.');
 if(!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(result)) throw Error('Escriu un nom d’usuari de 3 a 64 caràcters, amb lletres, números, punts o guions.');
 return result;
}
