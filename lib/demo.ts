export const demoEvents = [
  {
    id: "00000000-0000-4000-8000-000000000101",
    org_id: "00000000-0000-4000-8000-000000000001",
    name: "Tecnificació Nadal 2026",
    date: "2026-12-19",
    time: "09:00 — 14:00",
    season: "2026/27",
    location: "Pavelló Municipal · Barcelona",
    description: "Tècnica, expressió i preparació.",
    coaches: "Equip tècnic",
    capacity: 80,
    price_cents: 3500,
    status: "abiertas",
    archived: false,
    pricing: { mode: "fixed" },
  },
];
demoEvents.push(
  ...[
    {
      id: "00000000-0000-4000-8000-000000000102",
      name: "Tecnificació estiu 2026",
      date: "2026-07-18",
      season: "2025/26",
    },
    {
      id: "00000000-0000-4000-8000-000000000103",
      name: "Tecnificació estiu 2025",
      date: "2025-07-19",
      season: "2024/25",
    },
  ].map((event) => ({
    ...demoEvents[0],
    ...event,
    status: "finalizada",
    archived: true,
  })),
);
export const demoRegs = [
  "Alba Exemple",
  "Marina Ficticia",
  "Júlia Prova",
  "Clara Demostració",
  "Laia Mostra",
  "Nora Exemple",
].map((name, i) => ({
  id: `demo-${i}`,
  event_id: demoEvents[0].id,
  name,
  club: ["CP Aurora", "CP Estel", "CP Marina"][i % 3],
  modality: "Individual",
  source_key: `sample-${i}`,
  original_cents: 3500,
  discount_cents: 0,
  due_cents: i === 5 ? 0 : 3500,
  cancelled: false,
}));
export const demoPayments = [
  {
    id: "demo-pay-1",
    event_id: demoEvents[0].id,
    registration_id: "demo-0",
    amount_cents: 3500,
    method: "cash",
    created_at: "2026-12-04T10:00:00Z",
    reason: "Exemple",
  },
  {
    id: "demo-pay-2",
    event_id: demoEvents[0].id,
    registration_id: "demo-1",
    amount_cents: 1500,
    method: "cash",
    created_at: "2026-12-04T10:00:00Z",
    reason: "Exemple",
  },
];
export const demoExpenses = [
  {
    id: "demo-exp",
    event_id: demoEvents[0].id,
    concept: "Equip tècnic",
    category: "Entrenadors",
    planned_cents: 15000,
    actual_cents: 12000,
    paid_cents: 5000,
    method: "transfer",
    date: "2026-12-19",
    vendor: "Proveïdor fictici",
  },
];
