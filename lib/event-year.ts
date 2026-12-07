/** Explicit edition year takes priority over a copied event date. */
export function eventYear(event:{name:string;date:string}):string {
 return event.name.match(/\b(?:19|20)\d{2}\b/)?.[0] || event.date.match(/^\d{4}/)?.[0] || '';
}
export function eventYears(events:{name:string;date:string}[]):string[] {
 return [...new Set(events.map(eventYear).filter(Boolean))].sort((a,b)=>Number(b)-Number(a));
}
