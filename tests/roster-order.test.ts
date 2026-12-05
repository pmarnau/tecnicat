import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderRoster } from '../lib/roster-order';
import type { Reg } from '../lib/money';
const rows=[{id:'a',name:'A',modality:'Nivell 10'},{id:'b',name:'Z',modality:'Nivell 2'},{id:'c',name:'B',modality:'Nivell 2'}] as Reg[];
test('ordre del full independent del nom i dels UUID',()=>{
 const result=orderRoster(rows,'arrival',{a:{source_position:2},b:{source_position:0},c:{source_position:1}});
 assert.deepEqual(result.map(r=>r.id),['b','c','a']);
 assert.deepEqual(rows.map(r=>r.id),['a','b','c']);
});
test('nivells numerics i empat per arribada',()=>{
 assert.deepEqual(orderRoster(rows,'level',{b:{source_position:1},c:{source_position:0},a:{source_position:2}}).map(r=>r.id),['c','b','a']);
});
test('respostes anteriors: marca temporal catalana, no alfabetica',()=>{
 assert.deepEqual(orderRoster(rows,'arrival',{a:{submitted_at:'3/12/2026 10:00:00'},b:{submitted_at:'25/11/2026 14:01:00'},c:{submitted_at:'25/11/2026 14:02:00'}}).map(r=>r.id),['b','c','a']);
});
