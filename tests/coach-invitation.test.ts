import {test} from 'node:test';
import assert from 'node:assert/strict';
import {invitationName,invitationNameKey,invitationUsername} from '../lib/coach-invitation';
test('invitació sense contrasenya: noms reals, espais i identitat interna sense col·lisions',()=>{
 assert.equal(invitationName('  Núria   Pérez '),'Núria Pérez');
 assert.equal(invitationName("Maria d’Àvila"),"Maria d’Àvila");
 assert.equal(invitationNameKey('  NÚRIA Pérez '),invitationNameKey('Nuria Perez'));
 assert.equal(invitationUsername('Núria Pérez','abcdef123456'),'nuria.perez.abcdef123456');
 assert.notEqual(invitationUsername('Anna Puig','123456abcdef'),invitationUsername('Anna Puig','abcdef123456'));
 for(const name of ['',null,'<script>','x'.repeat(101),'Nom123'])assert.throws(()=>invitationName(name));
});
