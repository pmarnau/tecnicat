import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coachCount, benefitPerCoach } from '../lib/team';
test('benefici repartit segons el nombre dentrenadors configurat',()=>{
 assert.equal(benefitPerCoach(156900,coachCount('3')),52300);
 assert.equal(benefitPerCoach(156900,coachCount('2')),78450);
 assert.equal(benefitPerCoach(-1500,coachCount('3')),-500);
 for(const value of ['', '0','-1','1.5','Equip tècnic']) assert.equal(coachCount(value),null);
 assert.equal(benefitPerCoach(1000,null),null);
});
test('compatibilitat amb la llista anterior de noms dentrenadors',()=>{
 assert.equal(coachCount('Elna Francès, Arnau Pérez i Lucas Yañez'),3);
 assert.equal(coachCount('Arnau Pérez'),1);
});
