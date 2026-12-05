import {test} from 'node:test';
import assert from 'node:assert/strict';
import {materialLink,materialType} from '../lib/event-material';
test('enllaços d’informació: només HTTPS sense credencials ni esquemes executables',()=>{
 assert.equal(materialLink(' https://linktr.ee/tecnificat '),'https://linktr.ee/tecnificat');assert.equal(materialLink(''),'');
 for(const value of ['javascript:alert(1)','http://linktr.ee/test','https://user:pass@example.com','cap enllaç'])assert.throws(()=>materialLink(value));
});
test('horaris i informació: tipus real del fitxer, independent del nom i MIME declarat',()=>{
 const png=Buffer.from([137,80,78,71,13,10,26,10]);assert.equal(materialType(png,'schedule').mime,'image/png');
 assert.equal(materialType(Buffer.from('%PDF-1.7'),'info').mime,'application/pdf');
 assert.throws(()=>materialType(png,'info'));assert.throws(()=>materialType(Buffer.from('%PDF-1.7'),'schedule'));assert.throws(()=>materialType(Buffer.from('<svg onload="x"/>'),'schedule'));
});
