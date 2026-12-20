import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createTimetable,validateTimetable,putLesson,removeTimetableAxis,type TimetableLesson} from '../lib/timetable';
const lesson=(id:string,slots:string[],groups:string[]):TimetableLesson=>({id,slotIds:slots,groupIds:groups,title:'Pista',trainer:'Núria',room:'Gimnàs',notes:'Tècnica',color:'blue'});
test('graella: intervals parcials, franges vàlides i identitats úniques',()=>{
 const d=createTimetable(4,'08:45','11:00',60);assert.equal(d.slots.length,3);assert.equal(d.slots[2].end,'11:00');assert.deepEqual(validateTimetable(d),d);
 for(const a of ['24:00','12:60','1:00'])assert.throws(()=>createTimetable(4,a,'18:00',60));
 assert.throws(()=>createTimetable(0,'09:00','18:00',60));assert.throws(()=>createTimetable(4,'09:00','08:00',60));
 assert.throws(()=>validateTimetable({...d,slots:[d.slots[0],{...d.slots[1],start:'09:00'}]}),/solapar/);
});
test('classes conjuntes, fusió vertical, conflictes i substitució',()=>{
 const d=createTimetable(4,'09:00','13:00',60),joint=lesson('a',['s1','s2'],['g1','g2','g3','g4']);
 const full=putLesson(d,joint);assert.equal(full.lessons.length,1);
 assert.throws(()=>putLesson(full,lesson('b',['s2'],['g3'])),/Ja hi ha/);
 assert.throws(()=>putLesson(d,lesson('c',['s1','s3'],['g1'])),/consecutius/);
 assert.throws(()=>putLesson(d,lesson('c',['s1'],['g1','g3'])),/consecutius/);
 assert.throws(()=>putLesson(d,lesson('c',['s1'],['unknown'])),/consecutius/);
 assert.equal(putLesson(full,{...joint,title:'Esmorzar'}).lessons.length,1);
});
test('treure un grup o franja conserva les classes compartides i elimina les buides',()=>{
 let d=createTimetable(2,'09:00','12:00',60);d=putLesson(d,lesson('a',['s1','s2'],['g1','g2']));d=putLesson(d,lesson('b',['s3'],['g1']));
 const without=removeTimetableAxis(d,'groups','g1');assert.equal(without.lessons.length,1);assert.deepEqual(without.lessons[0].groupIds,['g2']);
 const short=removeTimetableAxis(without,'slots','s1');assert.deepEqual(short.lessons[0].slotIds,['s2']);
 assert.throws(()=>removeTimetableAxis(without,'groups','g2'));
});

test('alçades proporcionals i arrossegament: durada, pauses i límit del dia',async()=>{
 const {timetableRowHeight,resizeTimetableSlot}=await import('../lib/timetable');
 const d=createTimetable(2,'08:00','10:00',30);assert.equal(timetableRowHeight(d.slots[0])*2,timetableRowHeight({...d.slots[0],end:'09:00'}));
 const next=resizeTimetableSlot(d,'s1',45);assert.equal(next.slots[0].end,'08:45');assert.equal(next.slots[1].start,'08:45');assert.equal(next.slots.at(-1)!.end,'10:15');
 assert.equal(d.slots[0].end,'08:30');assert.throws(()=>resizeTimetableSlot(d,'s1',0));assert.throws(()=>resizeTimetableSlot(d,'s1',1000));
});
test('moure franges conserva durades, pauses i classes, dividint només les fusions separades',async()=>{
 const {moveTimetableSlot}=await import('../lib/timetable');
 let d=createTimetable(2,'08:00','10:00',30);d=putLesson(d,lesson('a',['s1','s2'],['g1']));d=putLesson(d,lesson('b',['s4'],['g2']));
 const moved=moveTimetableSlot(d,'s4',0);assert.equal(moved.slots[0].id,'s4');assert.equal(moved.slots[0].start,'08:00');assert.equal(moved.lessons.find(l=>l.id==='b')!.slotIds[0],'s4');
 const split=moveTimetableSlot(d,'s2',3);assert.equal(split.lessons.filter(l=>l.title==='Pista'&&l.groupIds.includes('g1')).length,2);validateTimetable(split);
 const occupied=(x:typeof d)=>x.lessons.flatMap(l=>l.slotIds.flatMap(s=>l.groupIds.map(g=>s+'|'+g))).sort();assert.deepEqual(occupied(split),occupied(d));
 assert.deepEqual(moveTimetableSlot(moved,'s4',3),d);
});
test('activitat de fila sencera conserva les parts de classes fora de la selecció',async()=>{
 const {replaceTimetableLesson}=await import('../lib/timetable');let d=createTimetable(4,'09:00','13:00',60);
 d=putLesson(d,lesson('long',['s1','s2','s3'],['g1','g2','g3','g4']));
 const shared={...lesson('shared',['s2'],['g1','g2','g3','g4']),title:'Esmorzar'};
 const result=replaceTimetableLesson(d,shared);validateTimetable(result);
 assert.equal(result.lessons.find(l=>l.id==='shared')!.groupIds.length,4);
 const remaining=result.lessons.filter(l=>l.id!=='shared');assert.deepEqual(remaining.flatMap(l=>l.slotIds).sort(),['s1','s3']);
 const partial=replaceTimetableLesson(d,lesson('middle',['s2'],['g2','g3']));assert.equal(partial.lessons.flatMap(l=>l.slotIds.flatMap(s=>l.groupIds.map(g=>s+'|'+g))).length,12);
});
