export const euro = (n: number) =>
  new Intl.NumberFormat("ca-ES", { style: "currency", currency: "EUR" }).format(
    n / 100,
  );
export function cents(v: string) {
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(v.trim())) throw Error("Import no vàlid");
  const [a, b = ""] = v.trim().replace(",", ".").split(".");
  const n = Number(a) * 100 + Number(b.padEnd(2, "0"));
  if (!Number.isSafeInteger(n) || n > 100000000)
    throw Error("Import fora de rang");
  return n;
}
export type Pricing = {
  mode: "fixed" | "session" | "day" | "modality";
  base: number;
  units?: number;
  modalities?: Record<string, number>;
  modality?: string;
  discounts?: { label: string; cents: number }[];
  supplement?: number;
  override?: number;
  reason?: string;
  free?: boolean;
};
export function price(p: Pricing) {
  const unit =
    p.mode === "modality" ? p.modalities?.[p.modality || ""] : p.base;
  if (unit === undefined) throw Error("Modalitat sense preu");
  const original =
    unit * (p.mode === "session" || p.mode === "day" ? (p.units ?? 1) : 1);
  const discount = (p.discounts || []).reduce((a, d) => a + d.cents, 0);
  const final = p.free
    ? 0
    : (p.override ?? Math.max(0, original - discount + (p.supplement || 0)));
  if (p.override !== undefined && !p.reason?.trim())
    throw Error("Indica el motiu");
  for (const n of [unit, original, discount, p.supplement || 0, final])
    if (!Number.isSafeInteger(n) || n < 0) throw Error("Preu no vàlid");
  return { original, discount, final };
}
export function state(due: number, paid: number, cancelled = false) {
  return cancelled
    ? "cancelada"
    : due === 0
      ? "gratuita"
      : paid >= due
        ? "pagado"
        : paid > 0
          ? "parcial"
          : "pendiente";
}
export type Reg = {
  app_deleted?: boolean;
  source_removed?: boolean;
  id: string;
  event_id: string;
  name: string;
  club: string;
  modality: string;
  original_cents: number;
  discount_cents: number;
  discount_breakdown?: {sibling:number;club:number;other:number;club_name:string};
  price_snapshot?: {rules?: {supplement?:number}};
  due_cents: number;
  cancelled: boolean;
  source_key: string;
  internal_note?: string;
};
export type Pay = {
  id: string;
  registration_id: string;
  event_id: string;
  amount_cents: number;
  method: string;
  created_at: string;
  reason: string;
};
export type Expense = {
  id: string;
  event_id: string;
  concept: string;
  category: string;
  planned_cents: number;
  actual_cents: number;
  paid_cents: number;
  method: string;
  date: string;
  vendor: string;
};
export function balance(regs: Reg[], payments: Pay[], expenses: Expense[]) {
  const active = regs.filter((r) => !r.cancelled),
    expected = active.reduce((a, r) => a + r.due_cents, 0) + regs
      .filter(r => r.app_deleted || r.source_removed)
      .reduce((sum,r) => sum + payments.filter(p=>p.registration_id===r.id).reduce((total,p)=>total+p.amount_cents,0),0),
    collected = payments.reduce((a, p) => a + p.amount_cents, 0),
    planned = expenses.reduce((a, e) => a + e.planned_cents, 0),
    actual = expenses.reduce((a, e) => a + e.actual_cents, 0),
    spent = expenses.reduce((a, e) => a + e.paid_cents, 0);
  const outstanding = active.reduce(
    (a, r) =>
      a +
      Math.max(
        0,
        r.due_cents -
          payments
            .filter((p) => p.registration_id === r.id)
            .reduce((s, p) => s + p.amount_cents, 0),
      ),
    0,
  );
  return {
    expected,
    collected,
    outstanding,
    planned,
    actual,
    spent,
    expensePending: actual - spent,
    forecast: expected - planned,
    cashResult: collected - spent,
    economic: collected - actual,
    margin: collected ? ((collected - actual) / collected) * 100 : null,
    average: active.length ? collected / active.length : 0,
    cost: active.length ? actual / active.length : 0,
    breakEven:
      active.length && expected
        ? Math.ceil(actual / (expected / active.length))
        : null,
    cash:
      payments
        .filter((p) => p.method === "cash")
        .reduce((a, p) => a + p.amount_cents, 0) -
      expenses
        .filter((e) => e.method === "cash")
        .reduce((a, e) => a + e.paid_cents, 0),
  };
}
