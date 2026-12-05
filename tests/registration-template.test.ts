import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectRegistrationMapping, spreadsheetColumns } from '../lib/registration-template';
import { mapRows } from '../lib/import';
const headers = ['Marca temporal', 'Nom complet del patinador/a', 'DNI del patinador/a', 'Data de naixement del patinador/a', 'Nivell del patinador/a', 'Nom complet del pare/mare/tutor', 'DNI del pare/mare/tutor', 'Telèfon de contacte', 'Correu electrònic de contacte', 'Pren habitualment algun tipus de medicació?', 'Altres observacions a tenir en compte.'];
const cols = headers.map(title => ({title, key:title}));
test('model habitual: columnes reordenades i accents, sense correspondència manual', () => {
 const m = detectRegistrationMapping([...cols].reverse().map(c => ({...c,title: '  '+c.title.normalize('NFD')+'  '})));
 assert.equal(m.name,headers[1]); assert.equal(m.id,headers[0]); assert.equal(m.modality,headers[4]);
 const row = Object.fromEntries(headers.map(h => [h,'']));
 Object.assign(row, {[headers[0]]:'2026-12-01 10:01:00',[headers[1]]:'Participant fictícia',[headers[2]]:'DOCUMENT-FICTICI',[headers[4]]:'Nivell 4',[headers[9]]:'No'});
 const first=mapRows([row],m,'tecni-1')[0];
 const edited=mapRows([{...row,[headers[1]]:'Nom corregit'}],m,'tecni-1')[0];
 assert.equal(first.source_key, edited.source_key);
 assert.equal(first.sensitive.participant_document,'DOCUMENT-FICTICI');
 assert.equal(first.sensitive.medication,'No');
 assert.equal('participant_document' in first,false);
 assert.notEqual(first.source_key,mapRows([row],m,'tecni-2')[0].source_key);
});
test('còpies de Forms: els títols es reconeixen encara que canviïn els codis de pregunta', () => {
 const m=detectRegistrationMapping(cols.map((c,i)=>({...c,key:'nova-pregunta-'+i})),true);
 assert.equal(m.id,'_responseId'); assert.equal(m.name,'nova-pregunta-1');
});
test('models diferents: camps opcionals, altres idiomes i identitat alternativa', () => {
 const m=detectRegistrationMapping([{title:'Marca temporal',key:'t'},{title:'Nombre completo del patinador/a',key:'n'},{title:'Nivel',key:'l'},{title:'Pregunta diferente',key:'x'}]);
 const result=mapRows([{t:'2025-01-01',n:'Nom fictici',l:'3',x:'Resposta'}],m,'tecni')[0];
 assert.equal(result.name,'Nom fictici'); assert.equal(result.modality,'3');
 assert.equal((result.sensitive.source_columns as any[]).at(-1).value,'Resposta');
 const generic=detectRegistrationMapping([{title:'Pregunta',key:'x'}]);
 const rows=[{x:'A'},{x:'B'},{x:'A'}];
 const first=mapRows(rows,generic,'tecni');
 assert.equal(new Set(first.map(r=>r.source_key)).size,3);
 assert.deepEqual(first.map(r=>r.source_key),mapRows(rows,generic,'tecni').map(r=>r.source_key));
 assert.equal(first[0].source_key,mapRows([rows[1],rows[0]],generic,'tecni')[1].source_key);
 const explicit=detectRegistrationMapping(cols);
 const row={[headers[0]]:'mateixa-marca',[headers[1]]:'Nom fictici'};
 assert.throws(()=>mapRows([row,row],explicit,'tecni'),/duplicat/);
});

test('la importació conserva totes les columnes originals i l’ordre només al registre privat', () => {
 const columns=[...cols,{title:'Pregunta nova copiada',key:'nova'}];
 const m=detectRegistrationMapping(columns);
 const row={[headers[0]]:'2026-12-05 10:00:00',[headers[1]]:'Nom fictici',nova:'Resposta fictícia'};
 const result=mapRows([row],m,'tecni')[0];
 const original=result.sensitive.source_columns as {title:string;value:string}[];
 assert.deepEqual(original.map(c=>c.title),columns.map(c=>c.title));
 assert.equal(original.at(-1)?.value,'Resposta fictícia');
 assert.equal(result.sensitive.submitted_at,'2026-12-05 10:00:00');
 assert.equal('source_columns' in result,false);
});

test('columnes repetides o buides es conserven sense sobreescriure dades', () => {
 const columns=spreadsheetColumns(['Nom','Nom','', 'Nom (2)']);
 assert.equal(new Set(columns.map(c=>c.key)).size,4);
 const m=detectRegistrationMapping(columns);
 const r=mapRows([Object.fromEntries(columns.map((c,i)=>[c.key,String(i)]))],m,'tecni')[0];
 assert.deepEqual((r.sensitive.source_columns as any[]).map(c=>c.value),['0','1','2','3']);
});

test('les files completament buides no generen inscripcions fictícies', () => {
 const m=detectRegistrationMapping([{title:'Nom',key:'nom'}]);
 assert.equal(mapRows([{nom:''},{nom:'   '},{nom:'Fictícia'}],m,'tecni').length,1);
});
