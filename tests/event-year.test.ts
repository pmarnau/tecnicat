import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eventYear,eventYears} from '../lib/event-year';
test('el filtre reconeix l’any de l’edició encara que la data s’hagi copiat',()=>{
 assert.equal(eventYear({name:'Tecnificació estiu 2025',date:'2026-08-03'}),'2025');
 assert.equal(eventYear({name:'Tecnificació de Nadal',date:'2026-12-22'}),'2026');
 assert.deepEqual(eventYears([{name:'Edició 2024',date:'2026-01-01'},{name:'Estiu 2025',date:'2026-08-03'},{name:'Nadal 2026',date:'2026-12-22'},{name:'Hivern',date:'2026-02-01'}]),['2026','2025','2024']);
});
