export function materialLink(value:string){
 const text=value.trim();if(!text)return '';
 let url:URL;try{url=new URL(text);}catch{throw Error('Introdueix un enllaç vàlid, començant per https://');}
 if(url.protocol!=='https:'||url.username||url.password||url.href.length>2000)throw Error('Introdueix un enllaç HTTPS vàlid');
 return url.href;
}
export function materialType(bytes:Uint8Array,kind:string){
 const b=Buffer.from(bytes);
 if(kind==='info'&&b.subarray(0,5).toString()==='%PDF-')return {mime:'application/pdf',extension:'pdf'};
 if(kind==='schedule'){
  if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return {mime:'image/png',extension:'png'};
  if(b[0]===255&&b[1]===216&&b[2]===255)return {mime:'image/jpeg',extension:'jpg'};
  if(b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP')return {mime:'image/webp',extension:'webp'};
 }
 throw Error(kind==='info'?'Selecciona un PDF vàlid':'Selecciona una imatge JPG, PNG o WebP vàlida');
}
