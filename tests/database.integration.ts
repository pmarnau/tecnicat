// Prueba concurrente contra Supabase REAL/local. Requiere credenciales de un admin y fixture desechable.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
const enabled = Boolean(
  process.env.TEST_SUPABASE_URL &&
  process.env.TEST_ADMIN_EMAIL &&
  process.env.TEST_ADMIN_PASSWORD,
);
test(
  "cobros simultáneos desde clientes independientes",
  { skip: !enabled },
  async () => {
    const client = () =>
      createClient(
        process.env.TEST_SUPABASE_URL!,
        process.env.TEST_SUPABASE_KEY!,
        { auth: { persistSession: false } },
      );
    const a = client(),
      b = client();
    for (const c of [a, b]) {
      const { error } = await c.auth.signInWithPassword({
        email: process.env.TEST_ADMIN_EMAIL!,
        password: process.env.TEST_ADMIN_PASSWORD!,
      });
      assert.ifError(error);
    }
    const {
      data: { user },
    } = await a.auth.getUser();
    const { data: m } = await a
      .from("memberships")
      .select("*")
      .eq("user_id", user!.id)
      .single();
    const event = randomUUID();
    let rid = "";
    try {
      const { error } = await a.from("events").insert({
        id: event,
        org_id: m.org_id,
        name: "TEST CONCURRENCIA DESECHABLE",
        date: "2026-12-19",
        price_cents: 3500,
      });
      assert.ifError(error);
      const { error: ie } = await a.rpc("import_registrations", {
        p_event: event,
        p_rows: [{ source_key: "test", name: "Persona ficticia" }],
      });
      assert.ifError(ie);
      const { data: r } = await a
        .from("registrations")
        .select("id")
        .eq("event_id", event)
        .single();
      rid = r!.id;
      const key = randomUUID();
      const payload = {
        p_registration: rid,
        p_request: key,
        p_amount: 3500,
        p_method: "cash",
        p_reason: "Test",
        p_attend: true,
      };
      const same = await Promise.all([
        a.rpc("record_payment", payload),
        b.rpc("record_payment", payload),
      ]);
      for (const p of same) assert.ifError(p.error);
      assert.equal(same[0].data, same[1].data);
      const { data: p } = await a
        .from("payments")
        .select("*")
        .eq("registration_id", rid);
      assert.equal(p!.length, 1);
      const conflict = await b.rpc("record_payment", {
        ...payload,
        p_request: randomUUID(),
      });
      assert.ok(conflict.error);
      const { data: paid } = await a
        .from("payments")
        .select("*")
        .eq("registration_id", rid);
      assert.equal(
        paid!.reduce((s, x) => s + x.amount_cents, 0),
        3500,
      );
    } finally {
      console.log(
        "Fixture retenido para auditoría. Event ID:",
        event,
        "Registration ID:",
        rid,
      );
      await a.auth.signOut();
      await b.auth.signOut();
    }
  },
);
