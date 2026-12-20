import test from 'node:test';
import assert from 'node:assert/strict';
import {TimetableSaveQueue} from '../lib/timetable-save';
import {createTimetable} from '../lib/timetable';
test('autosave serializes revisions and includes edits made during an in-flight save',async()=>{
 const writes:{revision:number;resolve:(n:number)=>void}[]=[];
 const q=new TimetableSaveQueue((_d,revision)=>new Promise(resolve=>writes.push({revision,resolve})),()=>{}),first=createTimetable(3,'09:00','12:00',60),second={...first,groups:first.groups.map(g=>({...g,name:g.name+' edited'}))};q.reset(first,7);
 const saved=q.update(second);await Promise.resolve();assert.equal(writes[0].revision,7);
 const third={...second,assignments:{}};q.update(third);writes[0].resolve(8);await Promise.resolve();await Promise.resolve();assert.equal(q.dirty,true);assert.equal(writes[1].revision,8);writes[1].resolve(9);await saved;assert.equal(q.dirty,false);assert.equal(q.saved,third);assert.equal(q.revision,9);
});
test('failed autosave retains the latest draft for an explicit retry',async()=>{
 let fail=true;const q=new TimetableSaveQueue(async()=>{if(fail)throw Error('offline');return 2;},()=>{}),initial=createTimetable(3,'09:00','12:00',60);q.reset(initial,1);const draft={...initial,assignments:{}};await q.update(draft);assert.equal(q.dirty,true);assert.equal(q.current,draft);assert.equal(q.error,'offline');fail=false;await q.flush();assert.equal(q.dirty,false);assert.equal(q.error,'');
});
