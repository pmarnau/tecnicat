import {test} from 'node:test';import assert from 'node:assert/strict';
import {participantFields} from '../lib/participant-fields';
import {invitationToken} from '../lib/invitation-token';
test('fitxa en ordre del full, etiquetes catalanes i sense metadades internes',()=>{
 const rows=participantFields({name:'Prova',modality:'Nivell 5',club:''},{source_columns:[{title:'Teléfono de contacto',value:'600000000'},{title:'Nombre completo del patinador',value:'Prova'},{title:'DNI del patinador',value:'FICTICI'}],phone:'600000000',source_position:0});
 assert.deepEqual(rows.slice(0,3),[{label:'Telèfon de contacte',value:'600000000'},{label:'Nom complet del patinador/a',value:'Prova'},{label:'DNI del patinador/a',value:'FICTICI'}]);assert(!JSON.stringify(rows).includes('source_'));assert.equal(rows.filter(r=>r.label==='Telèfon de contacte').length,1);
});
test('enllaç curt i enllaços antics conserven el mateix token segur',()=>{
 const token='a'.repeat(43);assert.equal(invitationToken('#'+token),token);assert.equal(invitationToken('#invite='+token),token);assert.equal(invitationToken('#curt'),'');assert.equal(invitationToken('#invite='+token+'x'),'');
});
