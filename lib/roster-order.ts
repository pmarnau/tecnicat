import type { Reg } from './money';
const levelNames = new Intl.Collator('ca', { numeric: true, sensitivity: 'base' });
function submitted(data: any) {
 const value=String(data?.submitted_at || '');
 const match=value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
 if(match) return Date.UTC(+match[3],+match[2]-1,+match[1],+(match[4]||0),+(match[5]||0),+(match[6]||0));
 const date=Date.parse(value);return Number.isFinite(date)?date:Infinity;
}
export function orderRoster(rows: Reg[], sort: string, privateRows: Record<string,any>) {
 return [...rows].sort((a,b)=>{
  if(sort==='level') {
   if(!a.modality.trim()||!b.modality.trim()) return a.modality.trim()?-1:b.modality.trim()?1:0;
   const level=levelNames.compare(a.modality,b.modality); if(level)return level;
  } else if(sort!=='arrival') return 0;
  const left=privateRows[a.id],right=privateRows[b.id];
  if(Number.isInteger(left?.source_position)&&Number.isInteger(right?.source_position)) return left.source_position-right.source_position;
  const l=submitted(left),r=submitted(right);return l===r?0:l-r;
 });
}
