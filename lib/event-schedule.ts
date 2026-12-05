export function parseSchedule(value: string) {
 const matches=value.includes('—') ? value.split('—').map(s=>s.trim()) : value.match(/\d{1,2}(?::\d{2})?/g)||[];
 const clock=(s:string)=>{const [h,m='00']=s.split(':');return `${h.padStart(2,'0')}:${m}`;};
 return {start:matches[0]?clock(matches[0]):'',end:matches[1]?clock(matches[1]):''};
}
export function scheduleHours(start:string,end:string) {
 if(!/^\d{2}:\d{2}$/.test(start)||!/^\d{2}:\d{2}$/.test(end))return null;
 const minutes=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3));
 const difference=minutes(end)-minutes(start);return difference>0?difference/60:null;
}
export const timeOptions=Array.from({length:96},(_,i)=>`${String(Math.floor(i/4)).padStart(2,'0')}:${String((i%4)*15).padStart(2,'0')}`);
