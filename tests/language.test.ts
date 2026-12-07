import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {translateText} from '../lib/translations';
import {localize,setLanguage} from '../components/language';
test('català predeterminat i traduccions dels apartats, formularis i missatges',()=>{
 assert.equal(translateText('Inscripcions','ca'),'Inscripcions');assert.equal(translateText('Inscripcions','es'),'Inscripciones');assert.equal(translateText('Repartiment entre 3 tècnics','es'),'Reparto entre 3 técnicos');assert.equal(translateText('Nom i cognoms','es'),'Nombre y apellidos');assert.equal(translateText('Zoe Fictícia','es'),'Zoe Fictícia');
});
test('canviar idioma conserva els valors de formulari, les accions i les dades personals',()=>{
 Object.assign(globalThis,{document:{documentElement:{lang:'ca'},title:''},localStorage:{setItem(){}}});
 setLanguage('es');
 const action=()=>{},option=localize(createElement('option',null,'Horaris')) as any;
 assert.equal(option.props.children,'Horarios');assert.equal(option.props.value,'Horaris');
 const input=localize(createElement('input',{value:'Horaris',placeholder:'Nom',onChange:action})) as any;assert.equal(input.props.value,'Horaris');assert.equal(input.props.placeholder,'Nombre');assert.equal(input.props.onChange,action);
 const personal=localize(createElement('span',{translate:'no'},'Nom')) as any;assert.equal(personal.props.children,'Nom');
 const cell=localize(createElement('td',{'data-label':'Descompte'},'Descompte')) as any;assert.equal(cell.props['data-label'],'Descuento');assert.equal(cell.props['data-field'],'Descompte');
 setLanguage('ca');assert.equal((localize(createElement('button',null,'Pagaments')) as any).props.children,'Pagaments');
});
