import test from 'node:test';
import assert from 'node:assert/strict';
import {groupParticipants,participantLevel} from '../lib/participant-groups';
import {fitTimetableRows} from '../lib/timetable';
const row=(id:string,modality:string,name=id)=>({id,modality,name,cancelled:false,app_deleted:false,source_removed:false});
test('groups all supported levels and excludes removed registrations',()=>{
 const rows=Array.from({length:9},(_,i)=>row(String(i),String(i+2)));
 const result=groupParticipants([...rows,rows[0],{...row('deleted','2'),app_deleted:true},{...row('removed','4'),source_removed:true},{...row('cancelled','6'),cancelled:true},row('unknown','')]);
 assert.deepEqual(result.groups.map(g=>g.map(p=>p.level)),[[2,3,4],[5,6,7],[8,9,10]]);
 assert.equal(result.unassigned.length,1);
 assert.deepEqual(Object.keys(result.groups[0][0]).sort(),['id','level','levelText','name']);
});
test('recognizes explicit level labels without guessing ambiguous levels',()=>{
 assert.equal(participantLevel('Nivell 5'),5);assert.equal(participantLevel('Nivel 10'),10);assert.equal(participantLevel('Level: 8'),8);assert.equal(participantLevel('2-3'),null);
 const result=groupParticipants([row('a','1'),row('b',''),row('c','3','Zoe'),row('d','2','Anna'),row('e','3','Alba')]);
 assert.equal(result.unassigned.length,2);assert.deepEqual(result.groups[0].map(p=>p.name),['Anna','Alba','Zoe']);
});
test('fits an entire day while retaining readable short slots and duration proportions',()=>{
 const lengths=[30,15,60,60,30,60,60,120,60,60,60];let minute=0;
 const clock=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 const slots=lengths.map((length,i)=>{const start=clock(minute);minute+=length;return {id:String(i),start,end:clock(minute)};});
 const fit=fitTimetableRows(slots,350);
 assert.ok(fit.heights.reduce((a,b)=>a+b,0)<=350.0001);assert.ok(fit.heights.every(h=>h>=22));assert.ok(fit.heights[7]>fit.heights[2]);assert.ok(fit.scale<=.9);
 assert.deepEqual(fitTimetableRows([],350).heights,[]);
});

test('manual assignment overrides level and preserves people when a group is removed',async()=>{
 const {assignedParticipants,materializeAssignments}=await import('../lib/participant-groups');const {createTimetable,removeTimetableAxis}=await import('../lib/timetable');
 const id='12345678-1234-1234-1234-123456789012',rows=[row(id,'2','Anna')],d=createTimetable(3,'09:00','12:00',60);
 assert.equal(assignedParticipants(rows,d).groups[0].participants.length,1);
 const moved={...d,assignments:{[id]:'g3'}};assert.equal(assignedParticipants(rows,moved).groups[2].participants.length,1);
 const stable={...moved,assignments:materializeAssignments(rows,moved)};assert.equal(assignedParticipants(rows,removeTimetableAxis(stable,'groups','g3')).unassigned.length,1);
 const five={...d,groups:[...d.groups,{id:'g4',name:'Grup 4'},{id:'g5',name:'Grup 5'}]};assert.equal(assignedParticipants(rows,five).groups.length,5);
});
