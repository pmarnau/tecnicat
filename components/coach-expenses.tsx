'use client';
import type {Expense} from '@/lib/money';
import {euro} from '@/lib/money';
import {localize,useLanguage} from './language';
export function CoachExpenses({expenses}:{expenses:Pick<Expense,'id'|'concept'|'category'|'actual_cents'>[]}){
 useLanguage();
 return localize(<section className="panel coach-expenses"><h2>Despeses</h2>{expenses.length?<div className="table-scroll expense-table"><table><thead><tr><th>Concepte</th><th>Categoria</th><th>Quantitat</th></tr></thead><tbody>{expenses.map(e=><tr key={e.id}><td data-label="Concepte"><span translate="no">{e.concept}</span></td><td data-label="Categoria"><span translate="no">{e.category}</span></td><td data-label="Quantitat">{euro(e.actual_cents)}</td></tr>)}</tbody></table></div>:<p className="muted">Encara no hi ha despeses registrades.</p>}</section>);
}
