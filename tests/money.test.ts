import { test } from "node:test";
import assert from "node:assert/strict";
import { cents, price, balance, state } from "../lib/money";
import { mapRows, safeCell } from "../lib/import";
import { demoRegs, demoPayments, demoExpenses } from "../lib/demo";
test("euros exactos, coma y rechazo de números ambiguos", () => {
  assert.equal(cents("35,05"), 3505);
  assert.equal(cents("0.01"), 1);
  for (const s of ["1.001", "-1", "NaN", "1e4", "1,000.50", "Infinity"])
    assert.throws(() => cents(s));
});
test("precios por sesión/día/modalidad y descuentos", () => {
  assert.equal(
    price({
      mode: "session",
      base: 1200,
      units: 3,
      discounts: [{ label: "Hermanas", cents: 200 }],
      supplement: 100,
    }).final,
    3500,
  );
  assert.equal(price({ mode: "day", base: 1000, units: 2 }).final, 2000);
  assert.equal(
    price({
      mode: "modality",
      base: 0,
      modality: "doble",
      modalities: { doble: 4500 },
    }).final,
    4500,
  );
  assert.throws(() => price({ mode: "modality", base: 0 }));
  assert.throws(() => price({ mode: "fixed", base: 3500, override: 100 }));
  assert.equal(price({ mode: "fixed", base: 3500, free: true }).final, 0);
  assert.equal(
    price({ mode: "fixed", base: 3500, override: 500, reason: "Beca" }).final,
    500,
  );
});
test("estados de pagos", () => {
  assert.equal(state(0, 0), "gratuita");
  assert.equal(state(3500, 3500), "pagado");
  assert.equal(state(3500, 1000), "parcial");
  assert.equal(state(3500, 0), "pendiente");
  assert.equal(state(3500, 0, true), "cancelada");
});
test("caja, devengo, gasto previsto y real no se confunden", () => {
  const b = balance(demoRegs, demoPayments, demoExpenses);
  assert.equal(b.expected, 17500);
  assert.equal(b.collected, 5000);
  assert.equal(b.outstanding, 12500);
  assert.equal(b.forecast, 2500);
  assert.equal(b.cashResult, 0);
  assert.equal(b.economic, -7000);
  assert.equal(b.cash, 5000);
  assert.equal(b.expensePending, 7000);
});
test("sin ingresos no hay margen ni equilibrio calculable", () => {
  const b = balance([], [], []);
  assert.equal(b.margin, null);
  assert.equal(b.breakEven, null);
  assert.equal(b.average, 0);
});
test("devoluciones, canceladas y saldos por participante", () => {
  const r = demoRegs.slice(0, 2).map((r, i) => ({ ...r, cancelled: i === 0 }));
  const p = [
    ...demoPayments,
    { ...demoPayments[0], id: "refund", amount_cents: -500 },
  ];
  const b = balance(r, p, []);
  assert.equal(b.expected, 3500);
  assert.equal(b.collected, 4500);
  assert.equal(b.outstanding, 2000);
});
test("ID de importación estable al reordenar y editar, origen separado", () => {
  const m = { id: "ID", name: "Nombre" };
  const a = mapRows(
    [
      { ID: "a", Nombre: "Alba" },
      { ID: "b", Nombre: "Marina" },
    ],
    m,
    "sheet",
  );
  const b = mapRows(
    [
      { ID: "b", Nombre: "Cambio" },
      { ID: "a", Nombre: "Alba" },
    ],
    m,
    "sheet",
  );
  assert.equal(a[1].source_key, b[0].source_key);
  assert.notEqual(
    a[0].source_key,
    mapRows([{ ID: "a", Nombre: "Alba" }], m, "otra")[0].source_key,
  );
  assert.throws(() =>
    mapRows(
      [
        { ID: "a", Nombre: "A" },
        { ID: "a", Nombre: "B" },
      ],
      m,
      "sheet",
    ),
  );
  assert.throws(() => mapRows([{ Nombre: "A" }], m, "sheet"));
});
test("exportaciones neutralizan fórmulas", () => {
  assert.equal(safeCell('=HYPERLINK("x")'), '\'=HYPERLINK("x")');
  assert.equal(safeCell("Alba"), "Alba");
});

test("validación de unidades de importación", () => {
  assert.throws(
    () =>
      mapRows(
        [{ ID: "a", Nombre: "Alba", Sesiones: "abc" }],
        { id: "ID", name: "Nombre", units: "Sesiones" },
        "a",
      ),
    /unitats/,
  );
});


test('una baixa conserva els ingressos ja cobrats i elimina el pendent de la previsió', () => {
 const r={id:'gone',event_id:'event',name:'Fictícia',club:'',modality:'',original_cents:7000,discount_cents:0,due_cents:7000,cancelled:true,source_key:'gone',source_removed:true};
 const p={id:'pay',registration_id:'gone',event_id:'event',amount_cents:2500,method:'cash',created_at:'2026-12-05',reason:'Prova'};
 const result=balance([r],[p],[]);
 assert.equal(result.expected,2500);assert.equal(result.collected,2500);assert.equal(result.outstanding,0);assert.equal(result.cash,2500);
});
