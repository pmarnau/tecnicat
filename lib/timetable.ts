export type TimetableGroup={id:string;name:string};
export type TimetableSlot={id:string;start:string;end:string};
export type TimetableLesson={id:string;slotIds:string[];groupIds:string[];title:string;trainer:string;room:string;notes:string;color:string};
export type Timetable={version:1;groups:TimetableGroup[];slots:TimetableSlot[];lessons:TimetableLesson[]};
export const timetableColors=[{value:'blue',label:'Blau',bg:'#dbeafe',ink:'#173c75'},{value:'violet',label:'Lila',bg:'#ede4ff',ink:'#563082'},{value:'green',label:'Verd',bg:'#dcf1e4',ink:'#215639'},{value:'orange',label:'Taronja',bg:'#ffead2',ink:'#824412'},{value:'pink',label:'Rosa',bg:'#fce0ee',ink:'#842d58'},{value:'yellow',label:'Groc',bg:'#fff3bb',ink:'#695313'},{value:'teal',label:'Turquesa',bg:'#d8f3f0',ink:'#16594f'},{value:'gray',label:'Gris',bg:'#edf0f5',ink:'#42516a'}];
export function minutes(time:string){if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Introdueix una hora vàlida.');return Number(time.slice(0,2))*60+Number(time.slice(3));}
const text=(v:unknown,max:number,required=false)=>{if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error('Revisa els camps de l’horari.');return v.trim();};
const ids=(v:unknown)=>text(v,80,true);
function contiguous(values:string[],ordered:string[]){const indices=values.map(id=>ordered.indexOf(id));return indices.every((n,i)=>n>=0&&(i===0||n===indices[i-1]+1));}
export function validateTimetable(value:unknown):Timetable{
 if(!value||typeof value!=='object')throw Error('Horari no vàlid.');
 const d=value as Timetable;if(d.version!==1||!Array.isArray(d.groups)||!Array.isArray(d.slots)||!Array.isArray(d.lessons)||d.groups.length<1||d.groups.length>12||d.slots.length<1||d.slots.length>64||d.lessons.length>768)throw Error('L’horari ha de tenir entre 1 i 12 grups i entre 1 i 64 franges.');
 const groups=d.groups.map(g=>({id:ids(g?.id),name:text(g?.name,80,true)}));
 const slots=d.slots.map(s=>({id:ids(s?.id),start:text(s?.start,5,true),end:text(s?.end,5,true)}));
 for(let i=0;i<slots.length;i++){if(minutes(slots[i].start)>=minutes(slots[i].end)||(i>0&&minutes(slots[i].start)<minutes(slots[i-1].end)))throw Error('Les franges han d’estar ordenades i no es poden solapar.');}
 if(new Set(groups.map(g=>g.id)).size!==groups.length||new Set(slots.map(s=>s.id)).size!==slots.length)throw Error('Hi ha grups o franges duplicats.');
 const occupied=new Set<string>(),lessonIds=new Set<string>();
 const lessons=d.lessons.map(l=>{
  const id=ids(l?.id);if(lessonIds.has(id))throw Error('Hi ha classes duplicades.');lessonIds.add(id);
  if(!Array.isArray(l.slotIds)||!Array.isArray(l.groupIds)||!l.slotIds.length||!l.groupIds.length||!contiguous(l.slotIds,slots.map(s=>s.id))||!contiguous(l.groupIds,groups.map(g=>g.id)))throw Error('Selecciona franges i grups consecutius.');
  for(const s of l.slotIds)for(const g of l.groupIds){const k=s+'|'+g;if(occupied.has(k))throw Error('Ja hi ha una classe en una de les caselles seleccionades.');occupied.add(k);}
  if(!timetableColors.some(c=>c.value===l.color))throw Error('Color no vàlid.');
  return {id,slotIds:[...l.slotIds],groupIds:[...l.groupIds],title:text(l.title,160,true),trainer:text(l.trainer,160),room:text(l.room,160),notes:text(l.notes,2000),color:l.color};
 });
 return {version:1,groups,slots,lessons};
}
export function createTimetable(groupCount:number,start:string,end:string,duration:number):Timetable{
 const first=minutes(start),last=minutes(end);if(!Number.isInteger(groupCount)||groupCount<1||groupCount>12||last<=first||!Number.isInteger(duration)||duration<5)throw Error('Revisa els grups, les hores i la durada.');
 const clock=(n:number)=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
 const slots:TimetableSlot[]=[];for(let n=first;n<last;n+=duration){if(slots.length===64)throw Error('L’horari no pot superar les 64 franges.');slots.push({id:`s${slots.length+1}`,start:clock(n),end:clock(Math.min(last,n+duration))});}
 return {version:1,groups:Array.from({length:groupCount},(_,i)=>({id:`g${i+1}`,name:`Grup ${i+1}`})),slots,lessons:[]};
}
export function putLesson(data:Timetable,lesson:TimetableLesson){return validateTimetable({...data,lessons:[...data.lessons.filter(l=>l.id!==lesson.id),lesson]});}
export function removeTimetableAxis(data:Timetable,axis:'groups'|'slots',id:string):Timetable{
 const field=axis==='groups'?'groupIds':'slotIds';return validateTimetable({...data,[axis]:data[axis].filter(a=>a.id!==id),lessons:data.lessons.map(l=>({...l,[field]:l[field].filter(v=>v!==id)})).filter(l=>l.slotIds.length&&l.groupIds.length)});
}
