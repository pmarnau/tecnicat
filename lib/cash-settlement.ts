export type CashContribution={id:string;name:string;amount_cents:number};
export function changeContributions(event:{cash_contributions?:CashContribution[];cash_initial_cents?:number}):CashContribution[]{
 return event.cash_contributions?.length?event.cash_contributions:(event.cash_initial_cents?[{id:'legacy',name:'',amount_cents:event.cash_initial_cents}]:[]);
}
export function cashSettlement(b:{collected:number;actual:number;cash:number},contributions:CashContribution[],count:number|null){
 const initial=contributions.reduce((sum,c)=>sum+c.amount_cents,0);
 if(contributions.some(c=>!Number.isSafeInteger(c.amount_cents)||c.amount_cents<0)||!Number.isSafeInteger(initial))throw Error('Canvi inicial no vàlid');
 const profit=b.collected-b.actual,cashInBox=initial+b.cash;
 const toDistribute=Math.max(0,Math.min(profit,b.cash));
 const expenseReserve=Math.max(0,b.cash-toDistribute);
 const missingChange=Math.max(0,initial-Math.max(0,cashInBox));
 const n=count&&Number.isInteger(count)&&count>0&&count<=100?count:0;
 const base=n?Math.floor(toDistribute/n):0,remainder=n?toDistribute%n:0;
 return {initial,profit,cashInBox,expenseReserve,missingChange,toDistribute,nonCashProfit:Math.max(0,profit-b.cash),shares:Array.from({length:n},(_,i)=>base+(i<remainder?1:0))};
}
