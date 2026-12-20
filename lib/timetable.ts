export type TimetableGroup={id:string;name:string};
export type TimetableSlot={id:string;start:string;end:string};
export type TimetableLesson={id:string;slotIds:string[];groupIds:string[];title:string;trainer:string;room:string;notes:string;color:string};
export type Timetable={version:1;groups:TimetableGroup[];slots:TimetableSlot[];lessons:TimetableLesson[];assignments?:Record<string,string>};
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
  if(!Array.isArray(l.slotIds)||!Array.isArray(l.groupIds)||!l.slotIds.length||!l.groupIds.length||!contiguous(l.slotIds,slots.map(s=>s.id))||!l.groupIds.every((id,i)=>groups.some(g=>g.id===id)&&(i===0||groups.findIndex(g=>g.id===id)>groups.findIndex(g=>g.id===l.groupIds[i-1]))))throw Error('Selecciona franges i grups consecutius.');
  for(const s of l.slotIds)for(const g of l.groupIds){const k=s+'|'+g;if(occupied.has(k))throw Error('Ja hi ha una classe en una de les caselles seleccionades.');occupied.add(k);}
  if(!timetableColors.some(c=>c.value===l.color))throw Error('Color no vàlid.');
  return {id,slotIds:[...l.slotIds],groupIds:[...l.groupIds],title:text(l.title,160,true),trainer:text(l.trainer,160),room:text(l.room,160),notes:text(l.notes,2000),color:l.color};
 });
 const assignments:Record<string,string>={};
 if(d.assignments!==undefined){if(!d.assignments||typeof d.assignments!=='object'||Array.isArray(d.assignments)||Object.keys(d.assignments).length>10000)throw Error('Assignacions de grup no vàlides.');for(const [id,group] of Object.entries(d.assignments)){if(!/^[0-9a-f-]{36}$/i.test(id)||typeof group!=='string'||(group!==''&&!groups.some(g=>g.id===group)))throw Error('Assignació de grup no vàlida.');assignments[id]=group;}}
 return {version:1,groups,slots,lessons,...(d.assignments!==undefined?{assignments}: {})};
}
export function createTimetable(groupCount:number,start:string,end:string,duration:number):Timetable{
 const first=minutes(start),last=minutes(end);if(!Number.isInteger(groupCount)||groupCount<1||groupCount>12||last<=first||!Number.isInteger(duration)||duration<5)throw Error('Revisa els grups, les hores i la durada.');
 const clock=(n:number)=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
 const slots:TimetableSlot[]=[];for(let n=first;n<last;n+=duration){if(slots.length===64)throw Error('L’horari no pot superar les 64 franges.');slots.push({id:`s${slots.length+1}`,start:clock(n),end:clock(Math.min(last,n+duration))});}
 return {version:1,groups:Array.from({length:groupCount},(_,i)=>({id:`g${i+1}`,name:`Grup ${i+1}`})),slots,lessons:[]};
}
export function putLesson(data:Timetable,lesson:TimetableLesson){return validateTimetable({...data,lessons:[...data.lessons.filter(l=>l.id!==lesson.id),lesson]});}
export function removeTimetableAxis(data:Timetable,axis:'groups'|'slots',id:string):Timetable{
 const field=axis==='groups'?'groupIds':'slotIds';return validateTimetable({...data,...(axis==='groups'&&data.assignments?{assignments:Object.fromEntries(Object.entries(data.assignments).map(([p,g])=>[p,g===id?'':g]))}:{}),[axis]:data[axis].filter(a=>a.id!==id),lessons:data.lessons.map(l=>({...l,[field]:l[field].filter(v=>v!==id)})).filter(l=>l.slotIds.length&&l.groupIds.length)});
}

export const timetablePixelsPerMinute=2;
export const timetableRowHeight=(slot:TimetableSlot)=>Math.max(30,(minutes(slot.end)-minutes(slot.start))*timetablePixelsPerMinute);
const clockTime=(n:number)=>{if(!Number.isInteger(n)||n<0||n>1439)throw Error('L’horari ha de quedar dins del mateix dia.');return `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;};
/** Change one duration, shifting later rows without changing their durations or gaps. */
export function resizeTimetableSlot(data:Timetable,id:string,duration:number):Timetable{
 const index=data.slots.findIndex(s=>s.id===id);if(index<0||!Number.isInteger(duration)||duration<5)throw Error('La durada mínima és de 5 minuts.');
 const old=data.slots[index],delta=duration-(minutes(old.end)-minutes(old.start));
 return validateTimetable({...data,slots:data.slots.map((s,i)=>i<index?s:i===index?{...s,end:clockTime(minutes(s.end)+delta)}:{...s,start:clockTime(minutes(s.start)+delta),end:clockTime(minutes(s.end)+delta)})});
}
function fragments(lesson:TimetableLesson,rows:TimetableSlot[],groups:TimetableGroup[],keep:(s:string,g:string)=>boolean,used:Set<string>):TimetableLesson[]{
 const pieces:TimetableLesson[]=[];
 for(const row of rows){
  if(!lesson.slotIds.includes(row.id))continue;
  const runs:string[][]=[];let run:string[]=[];
  for(const g of groups){if(lesson.groupIds.includes(g.id)&&keep(row.id,g.id)){run.push(g.id);}else if(run.length){runs.push(run);run=[];}}if(run.length)runs.push(run);
  for(const ids of runs){const previous=pieces.find(p=>p.groupIds.join('|')===ids.join('|')&&rows.findIndex(s=>s.id===p.slotIds.at(-1))===rows.indexOf(row)-1);if(previous)previous.slotIds.push(row.id);else pieces.push({...lesson,slotIds:[row.id],groupIds:ids});}
 }
 pieces.forEach((p,i)=>{let id=i===0?lesson.id:`${lesson.id.slice(0,50)}-part-${i}`;while(used.has(id))id=id.slice(0,70)+'x';p.id=id;used.add(id);});return pieces;
}
/** Move row identities and their classes, then rebuild the chronological clock. */
export function moveTimetableSlot(data:Timetable,id:string,to:number):Timetable{
 const from=data.slots.findIndex(s=>s.id===id);if(from<0||!Number.isInteger(to)||to<0||to>=data.slots.length)throw Error('Posició de la franja no vàlida.');if(from===to)return data;
 const gaps=data.slots.map((s,i)=>i===0?0:minutes(s.start)-minutes(data.slots[i-1].end));
 const ordered=[...data.slots],moving=ordered.splice(from,1)[0];ordered.splice(to,0,moving);
 let cursor=minutes(data.slots[0].start);const slots=ordered.map((s,i)=>{cursor+=gaps[i];const duration=minutes(s.end)-minutes(s.start),next={...s,start:clockTime(cursor),end:clockTime(cursor+duration)};cursor+=duration;return next;});
 const used=new Set<string>(),lessons=data.lessons.flatMap(l=>fragments(l,slots,data.groups,()=>true,used));
 return validateTimetable({...data,slots,lessons});
}
/** Apply a shared activity, retaining all parts of other classes outside its rectangle. */
export function replaceTimetableLesson(data:Timetable,lesson:TimetableLesson):Timetable{
 validateTimetable({...data,lessons:[lesson]});const used=new Set<string>([lesson.id]);
 const lessons=data.lessons.filter(l=>l.id!==lesson.id).flatMap(l=>fragments(l,data.slots,data.groups,(s,g)=>!(lesson.slotIds.includes(s)&&lesson.groupIds.includes(g)),used));
 return validateTimetable({...data,lessons:[...lessons,lesson]});
}

/** Fit a whole day into the available desktop space, keeping short slots readable. */
export function fitTimetableRows(slots:TimetableSlot[],availableHeight:number){
 const minimum=22,limit=0.9;
 if(!slots.length)return {scale:limit,minimum,heights:[] as number[]};
 const budget=Number.isFinite(availableHeight)?Math.max(0,availableHeight):400;
 const total=(scale:number)=>slots.reduce((sum,s)=>sum+Math.max(minimum,(minutes(s.end)-minutes(s.start))*scale),0);
 let low=0,high=limit;for(let i=0;i<32;i++){const middle=(low+high)/2;if(total(middle)<=budget)low=middle;else high=middle;}
 return {scale:Math.max(low,0.01),minimum,heights:slots.map(s=>Math.max(minimum,(minutes(s.end)-minutes(s.start))*Math.max(low,0.01)))};
}

/** Number of adjacent selected columns beginning here; zero means this is inside a span. */
export function lessonGroupSpan(data:Timetable,lesson:TimetableLesson,groupId:string){const i=data.groups.findIndex(g=>g.id===groupId);if(i<0||!lesson.groupIds.includes(groupId)||(i>0&&lesson.groupIds.includes(data.groups[i-1].id)))return 0;let count=0;for(let j=i;j<data.groups.length&&lesson.groupIds.includes(data.groups[j].id);j++)count++;return count;}
/** Translate the whole shape; reject occupied destinations rather than silently deleting classes. */
export function relocateLesson(data:Timetable,id:string,slotId:string,groupId:string,copyId?:string){
 const lesson=data.lessons.find(l=>l.id===id);if(!lesson)throw Error('Classe no trobada.');
 const row=data.slots.findIndex(s=>s.id===slotId),column=data.groups.findIndex(g=>g.id===groupId),origin=data.groups.findIndex(g=>g.id===lesson.groupIds[0]);
 if(row<0||column<0||row+lesson.slotIds.length>data.slots.length)throw Error('La classe no cap en aquesta posició.');
 const groupIds=lesson.groupIds.map(id=>data.groups[column+data.groups.findIndex(g=>g.id===id)-origin]?.id);if(groupIds.some(id=>!id))throw Error('La classe no cap en aquesta posició.');
 return putLesson(data,{...lesson,id:copyId||id,slotIds:data.slots.slice(row,row+lesson.slotIds.length).map(s=>s.id),groupIds});
}
