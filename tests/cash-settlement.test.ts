import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cashSettlement,changeContributions} from '../lib/cash-settlement';
test('el canvi es retorna al propietari i no augmenta el benefici',()=>{
 const b={collected:282000,actual:2500,cash:282000};
 const result=cashSettlement(b,[{id:'a',name:'Nom fictici',amount_cents:2600}],3);
 assert.equal(result.cashInBox,284600);assert.equal(result.initial,2600);assert.equal(result.expenseReserve,2500);assert.equal(result.profit,279500);assert.equal(result.toDistribute,279500);
 assert.deepEqual(result.shares,[93167,93167,93166]);
 assert.equal(result.initial+result.expenseReserve+result.shares.reduce((a,b)=>a+b,0),result.cashInBox);
 assert.equal(cashSettlement(b,[],3).profit,result.profit);
});
test('despeses pagades de caixa no es resten dues vegades; múltiples propietaris',()=>{
 const result=cashSettlement({collected:10000,actual:2000,cash:8000},[{id:'a',name:'A',amount_cents:3000},{id:'b',name:'B',amount_cents:2000}],3);
 assert.equal(result.cashInBox,13000);assert.equal(result.expenseReserve,0);assert.equal(result.toDistribute,8000);assert.deepEqual(result.shares,[2667,2667,2666]);
});
test('dèficit de caixa i cobraments fora d’efectiu no prometen un repartiment inexistent',()=>{
 const loss=cashSettlement({collected:0,actual:3000,cash:-3000},[{id:'a',name:'A',amount_cents:5000}],3);
 assert.equal(loss.missingChange,3000);assert.equal(loss.toDistribute,0);assert.deepEqual(loss.shares,[0,0,0]);
 const card=cashSettlement({collected:10000,actual:0,cash:0},[],3);assert.equal(card.toDistribute,0);assert.equal(card.nonCashProfit,10000);
 assert.deepEqual(cashSettlement({collected:100,actual:0,cash:100},[],null).shares,[]);
});
test('els imports anteriors es conserven sense inventar el propietari',()=>{
 assert.deepEqual(changeContributions({cash_initial_cents:2600}),[{id:'legacy',name:'',amount_cents:2600}]);
 assert.throws(()=>cashSettlement({collected:0,actual:0,cash:0},[{id:'a',name:'A',amount_cents:-1}],3));
});
