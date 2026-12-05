import { createClient } from "@supabase/supabase-js";
import { demoRegs, demoExpenses } from "../lib/demo";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!,
  secret = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!url || !secret) throw Error("Configura URL y service role");
if (
  !new URL(url).hostname.match(/^(localhost|127\.0\.0\.1)$/) &&
  !process.argv.includes("--allow-remote-demo")
)
  throw Error(
    "Solo local; para una base remota vacía añade --allow-remote-demo",
  );
const db = createClient(url, secret, { auth: { persistSession: false } });
const must = (r: { error: any }) => {
  if (r.error) throw r.error;
};
const org = "00000000-0000-4000-8000-000000000001",
  event = "00000000-0000-4000-8000-000000000101";
must(
  await db
    .from("organizations")
    .upsert({ id: org, name: "Club de demostración" }),
);
must(
  await db
    .from("events")
    .upsert({
      id: event,
      org_id: org,
      name: "Tecnificación de invierno",
      date: "2026-12-19",
      time: "09:00 — 14:00",
      season: "2026/27",
      location: "Pabellón ficticio",
      price_cents: 3500,
      capacity: 80,
      status: "abiertas",
    }),
);
for (const role of ["admin", "cashier", "coach"]) {
  const email = `${role}@pista.example`;
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: "SoloDemo-Pista-2026!",
    email_confirm: true,
  });
  let id = data.user?.id;
  if (error) {
    const { data: users } = await db.auth.admin.listUsers();
    id = users.users.find((u) => u.email === email)?.id;
    if (!id) throw error;
  }
  must(await db.from("memberships").upsert({ user_id: id, org_id: org, role }));
  if (role !== "admin")
    must(await db.from("event_staff").upsert({ event_id: event, user_id: id }));
}
console.log("Usuarios ficticios listos. Consulta README.");

for (const reg of demoRegs) {
  const { id, ...rest } = reg;
  must(
    await db
      .from("registrations")
      .upsert(
        {
          ...rest,
          id:
            "00000000-0000-4000-8000-" +
            String(200 + Number(id.split("-")[1])).padStart(12, "0"),
        },
        { onConflict: "event_id,source_key" },
      ),
  );
}
for (const e of demoExpenses) {
  const { id, ...rest } = e;
  must(
    await db
      .from("expenses")
      .upsert({ ...rest, id: "00000000-0000-4000-8000-000000000301" }),
  );
}
