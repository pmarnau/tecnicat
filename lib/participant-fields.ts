import {detectRegistrationMapping} from './registration-template';
const fields=[['submitted_at','Marca temporal'],['name','Nom complet del patinador/a'],['participant_document','DNI del patinador/a'],['birth','Data de naixement'],['federation_file','Fotocòpia de la fitxa federativa'],['modality','Nivell'],['guardian','Nom complet del pare/mare/tutor'],['guardian_document','DNI del pare/mare/tutor'],['phone','Telèfon de contacte'],['email','Correu electrònic de contacte'],['medication','Medicació habitual'],['medical_notes','Informació a tenir en compte'],['observations','Altres observacions'],['data_declaration','Declaració de dades'],['image_consent','Autorització d’imatge'],['consent','Autorització de participació'],['club','Club']] as const;
const norm=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function extraField(title:string){const s=norm(title);return /fotocopia.*(fitxa|ficha)|federation/.test(s)?'federation_file':/^(pren habitualment|toma habitualmente|medicacion|medication)/.test(s)?'medication':/^(si es que si|si es asi|medical notes)/.test(s)?'medical_notes':/observaci/.test(s)?'observations':/^(declaro|declaracion)/.test(s)?'data_declaration':/(imagen|imatge|image consent)/.test(s)?'image_consent':/^(autorizo|autoritzo|participation consent)/.test(s)?'consent':'';}
export function participantFields(reg:{name:string;modality:string;club:string},data:Record<string,unknown>){
 const source=Array.isArray(data.source_columns)?data.source_columns.filter((c):c is {title:string;value:unknown}=>!!c&&typeof c.title==='string'):[];
 const used=new Set<string>();
 const mapping=detectRegistrationMapping(source.map((c,i)=>({title:c.title,key:String(i)}))) as Record<string,unknown>;
 const text=(value:unknown)=>typeof value==='string'||typeof value==='number'||typeof value==='boolean'?String(value):'';
 const rows=source.map((c,i)=>{let key=fields.find(([k])=>mapping[k==='submitted_at'?'submitted':k]===String(i))?.[0]||extraField(c.title);if(key)used.add(key);return {label:fields.find(([k])=>k===key)?.[1]||c.title,value:text(c.value)};});
 for(const [key,label] of fields){if(used.has(key))continue;const value=key==='name'?reg.name:key==='modality'?reg.modality:key==='club'?reg.club:text(data[key]);if(!source.length||value)rows.push({label,value});}
 return rows;
}
