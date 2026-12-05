import {test} from 'node:test';
import assert from 'node:assert/strict';
import {usernameFromName} from '../lib/username';
test('nom i cognoms es converteixen en un usuari estable, sense necessitat de correu',()=>{
 assert.equal(usernameFromName('  Núria Pérez  '),'nuria.perez');
 assert.equal(usernameFromName('nuria.perez'),'nuria.perez');
 assert.throws(()=>usernameFromName('ab'));
 assert.throws(()=>usernameFromName('user@example.com'));
 assert.throws(()=>usernameFromName('../user'));
 assert.throws(()=>usernameFromName('x'.repeat(65)));
});
