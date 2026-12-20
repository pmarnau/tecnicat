import type {Reg} from './money';
export const participantGroupLevels=[[2,3,4],[5,6,7],[8,9,10]] as const;
export type GroupParticipant={id:string;name:string;level:number|null;levelText:string};
export function participantLevel(value:string){const match=String(value||'').trim().match(/^(?:(?:nivell|nivel|level)\s*[:\-]?\s*)?(10|[0-9])$/i);return match?Number(match[1]):null;}
export function groupParticipants(rows:Pick<Reg,'id'|'name'|'modality'|'cancelled'|'app_deleted'|'source_removed'>[]){
 const result:{groups:GroupParticipant[][];unassigned:GroupParticipant[]}={groups:[[],[],[]],unassigned:[]};
 const unique=new Set<string>();
 for(const row of rows){if(row.cancelled||row.app_deleted||row.source_removed||unique.has(row.id))continue;unique.add(row.id);const level=participantLevel(row.modality),participant={id:row.id,name:row.name,level,levelText:row.modality||''};const group=participantGroupLevels.findIndex(levels=>level!==null&&(levels as readonly number[]).includes(level));if(group<0)result.unassigned.push(participant);else result.groups[group].push(participant);}
 const names=new Intl.Collator('ca',{sensitivity:'base',numeric:true});
 for(const group of [...result.groups,result.unassigned])group.sort((a,b)=>(a.level??Infinity)-(b.level??Infinity)||names.compare(a.name,b.name));
 return result;
}
