import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSchedule, scheduleHours } from '../lib/event-schedule';
test('horari desplegable i durada automatica',()=>{
 assert.deepEqual(parseSchedule('9 a 19h'),{start:'09:00',end:'19:00'});
 assert.equal(scheduleHours('09:00','19:00'),10);
 assert.equal(scheduleHours('09:15','14:45'),5.5);
 assert.equal(scheduleHours('19:00','09:00'),null);
 assert.deepEqual(parseSchedule(' — 19:00'),{start:'',end:'19:00'});
 assert.deepEqual(parseSchedule('09:00 — '),{start:'09:00',end:''});
});
