import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
const uid = "10000000-0000-4000-8000-000000000001",
  cashier = "10000000-0000-4000-8000-000000000002",
  coach = "10000000-0000-4000-8000-000000000003",
  outsider = "10000000-0000-4000-8000-000000000004",
  org = "20000000-0000-4000-8000-000000000001",
  other = "20000000-0000-4000-8000-000000000002",
  ev = "30000000-0000-4000-8000-000000000001";
test("migración PostgreSQL, RLS, importación, ledger, cierre y anonimización", async (t) => {
  const db = new PGlite();
  await db.exec(
    `create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,deleted_at timestamptz);create function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;grant usage on schema auth to authenticated,service_role;grant execute on function auth.uid() to authenticated,service_role;create publication supabase_realtime;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;grant usage on schema storage to authenticated;grant select,insert,delete on storage.objects to authenticated;`,
  );
  const files = await readdir("supabase/migrations");
  for (const file of files.sort())
    await db.exec(await readFile("supabase/migrations/" + file, "utf8"));
  await db.exec(
    `insert into auth.users values('${uid}'),('${cashier}'),('${coach}'),('${outsider}');insert into organizations(id,name) values('${org}','Prueba'),('${other}','Otra');insert into memberships values('${uid}','${org}','admin'),('${cashier}','${org}','cashier'),('${coach}','${org}','coach'),('${outsider}','${other}','admin');insert into events(id,org_id,name,date,price_cents,capacity) values('${ev}','${org}','Invierno','2026-12-19',3500,3);insert into event_staff values('${ev}','${cashier}'),('${ev}','${coach}');`,
  );
  async function as(user: string) {
    await db.exec(
      `reset role;select set_config('request.jwt.claim.sub','${user}',false);set role authenticated;`,
    );
  }
  await as(uid);
  await t.test("anotacions de canvi independents dels diners i protegides",async()=>{
    const before=(await db.query<any>("select cash_initial_cents,cash_change_revision from events where id=$1",[ev])).rows[0];
    await db.query("select save_cash_change_note($1,'Anna: 45 €',$2)",[ev,before.cash_change_revision]);
    const after=(await db.query<any>("select cash_initial_cents,cash_change_note from events where id=$1",[ev])).rows[0];
    assert.equal(after.cash_initial_cents,before.cash_initial_cents);assert.equal(after.cash_change_note,'Anna: 45 €');
    await assert.rejects(db.query("select save_cash_change_note($1,'Conflicte',$2)",[ev,before.cash_change_revision]),/altre dispositiu/);
    await as(coach);await assert.rejects(db.query("select save_cash_change_note($1,'No autoritzat',1)",[ev]),/Accés denegat/);await as(uid);
  });
  await t.test("historial de permisos i visites identificades, deduplicades i privades",async()=>{
    const visit='40000000-0000-4000-8000-000000000099';
    await as(coach);await db.query("select record_coach_visit($1)",[visit]);await db.query("select record_coach_visit($1)",[visit]);
    await assert.rejects(db.query("select * from team_access_history()"),/Accés denegat/);
    await as(uid);let history=(await db.query<any>("select * from team_access_history()")).rows;
    assert.equal(history.filter(r=>r.description.includes('Ha entrat')).length,1);
    assert(history.every(r=>!r.description.includes('google')));
    await db.query("select save_coach_events($1,'{}'::uuid[])",[coach]);
    await db.query("select save_coach_events($1,array[$2::uuid])",[coach,ev]);
    history=(await db.query<any>("select * from team_access_history()")).rows;
    assert(history.some(r=>r.description.includes('Accés retirat')));
    assert(history.some(r=>r.description.includes('Accés concedit · Només lectura · Invierno')));
    await as(outsider);assert.equal((await db.query("select * from team_access_history()")).rows.length,0);await as(uid);
  });
  await t.test("enllaç sense contrasenya: reutilització limitada a la identitat i permisos vius",async()=>{
    const user='10000000-0000-4000-8000-000000000088',hash='7f'.repeat(32);
    await db.exec('begin');
    const rejects=async(query:string,args:any[],pattern:RegExp)=>{await db.exec('savepoint expected_error');try{await assert.rejects(db.query(query,args),pattern);}finally{await db.exec('rollback to savepoint expected_error;release savepoint expected_error');}};
    try{
      await db.exec(`reset role;insert into auth.users(id,email) values('${user}','passwordless@example.invalid');`);
      await as(uid);
      const invite=(await db.query<any>("select create_coach_invitation($1,array[$2::uuid]) as id",[hash,ev])).rows[0].id;
      await rejects("select coach_link_entry($1)",[hash],/permission denied/);
      await db.exec('reset role;set role service_role');
      assert.equal((await db.query<any>("select coach_link_entry($1) as data",[hash])).rows[0].data.accepted,false);
      await db.query("select claim_passwordless_coach_link($1,$2,'nuria.perez.abcdef','Núria Pérez')",[hash,user]);
      let entry=(await db.query<any>("select coach_link_entry($1) as data",[hash])).rows[0].data;
      assert.equal(entry.user_id,user);assert.equal(entry.name,'Núria Pérez');assert.equal(entry.accepted,true);
      await rejects("select claim_passwordless_coach_link($1,$2,'altre.usuari','Altre Usuari')",[hash,coach],/ja s’ha utilitzat/);
      await as(uid);await db.query("select save_coach_events($1,'{}'::uuid[])",[user]);
      await db.exec('reset role;set role service_role');
      await rejects("select coach_link_entry($1)",[hash],/ja no té accés/);
      await as(uid);await db.query("select save_coach_events($1,array[$2::uuid])",[user,ev]);await db.query("select revoke_coach_invitation($1)",[invite]);
      await db.exec('reset role;set role service_role');await rejects("select coach_link_entry($1)",[hash],/anul·lat/);
    }finally{await db.exec('rollback;reset role');await as(uid);}
  });
  await t.test("horari editable: permisos, conflictes de versió i revocació",async()=>{
    const content=JSON.stringify({version:1,groups:[{id:'g1',name:'Grup 1'}],slots:[{id:'s1',start:'09:00',end:'10:00'}],lessons:[]});
    assert.equal((await db.query<any>("select save_event_timetable($1,$2::jsonb,0) as version",[ev,content])).rows[0].version,1);
    await assert.rejects(db.query("select save_event_timetable($1,$2::jsonb,0)",[ev,content]),/altre dispositiu/);
    assert.equal((await db.query<any>("select save_event_timetable($1,$2::jsonb,1) as version",[ev,content])).rows[0].version,2);
    await as(coach);assert.equal((await db.query("select * from event_timetables")).rows.length,1);
    await assert.rejects(db.query("select save_event_timetable($1,$2::jsonb,2)",[ev,content]),/Accés denegat/);
    assert.equal((await db.query("update event_timetables set revision=999 returning *")).rows.length,0);
    await as(outsider);assert.equal((await db.query("select * from event_timetables")).rows.length,0);
    await assert.rejects(db.query("insert into event_timetables(event_id,content) values($1,$2::jsonb)",[ev,content]),/row-level security/);
    await as(uid);await db.query("select save_coach_events($1,'{}'::uuid[])",[coach]);
    await as(coach);assert.equal((await db.query("select * from event_timetables")).rows.length,0);
    await as(uid);await db.query("select save_coach_events($1,array[$2::uuid])",[coach,ev]);
  });
  await t.test("horaris i informació: administrador edita, només entrenador assignat consulta",async()=>{
    const path=org+'/'+ev+'/schedule/prova.png';
    await db.query("select save_event_material($1,'link','https://linktr.ee/prova','')",[ev]);
    await db.query("select save_event_material($1,'schedule',$2,'horaris.png')",[ev,path]);
    await db.query("insert into storage.objects(bucket_id,name) values('event-materials',$1)",[path]);
    await as(coach);
    assert.equal((await db.query<any>("select * from event_materials where event_id=$1",[ev])).rows[0].link_url,'https://linktr.ee/prova');
    assert.equal((await db.query("select * from storage.objects where bucket_id='event-materials'")).rows.length,1);
    await assert.rejects(db.query("select save_event_material($1,'link','https://example.com','')",[ev]),/Accés denegat/);
    await assert.rejects(db.query("insert into storage.objects(bucket_id,name) values('event-materials',$1)",[path+'2']),/row-level security/);
    await as(outsider);assert.equal((await db.query("select * from event_materials")).rows.length,0);assert.equal((await db.query("select * from storage.objects where bucket_id='event-materials'")).rows.length,0);
    await as(uid);await assert.rejects(db.query("select save_event_material($1,'link','javascript:alert(1)','')",[ev]),/HTTPS/);
    await db.query("select save_coach_events($1,'{}'::uuid[])",[coach]);
    await as(coach);assert.equal((await db.query("select * from event_materials")).rows.length,0);assert.equal((await db.query("select * from storage.objects where bucket_id='event-materials'")).rows.length,0);
    await as(uid);await db.query("select save_coach_events($1,array[$2::uuid])",[coach,ev]);
    await db.query("delete from storage.objects where bucket_id='event-materials' and name=$1",[path]);
  });
  const row = [
    {
      source_key: "stable",
      name: "Alba Ficticia",
      club: "Club",
      sensitive: { email: "ficticia@example.invalid" },
    },
  ];
  const imp = () =>
    db.query("select import_registrations($1,$2::jsonb)", [
      ev,
      JSON.stringify(row),
    ]);
  await imp();
  const rs = await db.query<{ id: string }>("select id from registrations");
  const rid = rs.rows[0].id;
  const key = "40000000-0000-4000-8000-000000000001";
  const pay = (userKey = key, amount = 1000) =>
    db.query("select record_payment($1,$2,$3,'cash','Cobro',true)", [
      rid,
      userKey,
      amount,
    ]);
  await t.test(
    "reimportar conserva identidad, saldo y asistencia",
    async () => {
      await pay();
      row[0].name = "Nombre actualizado";
      await imp();
      assert.equal(
        (await db.query("select * from registrations")).rows.length,
        1,
      );
      assert.equal(
        (
          await db.query<{ amount_cents: number }>(
            "select amount_cents from payments",
          )
        ).rows[0].amount_cents,
        1000,
      );
      assert.equal((await db.query("select * from attendance")).rows.length, 1);
    },
  );
  await t.test(
    "sincronització repetida sense canvis no genera auditoria redundant",
    async () => {
      const before = (await db.query("select * from audit")).rows.length;
      await imp();
      assert.equal((await db.query("select * from audit")).rows.length, before);
    },
  );
  await t.test("descomptes combinats, reintents i reimportacio sense perdre preus", async () => {
    const apply = () => db.query("select set_registration_discount($1,500,1500,0,'CPA Sant Julia','Germans i club')",[rid]);
    await apply();
    const first = (await db.query<{due_cents:number;discount_cents:number;discount_breakdown:any}>("select * from registrations where id=$1",[rid])).rows[0];
    assert.equal(first.discount_cents,2000); assert.equal(first.due_cents,1500);
    assert.equal(first.discount_breakdown.sibling,500); assert.equal(first.discount_breakdown.club,1500);
    const audit=(await db.query("select * from audit")).rows.length;
    await apply(); assert.equal((await db.query("select * from audit")).rows.length,audit);
    await imp(); assert.equal((await db.query<{due_cents:number}>("select due_cents from registrations where id=$1",[rid])).rows[0].due_cents,1500);
    await assert.rejects(db.query("select set_registration_discount($1,0,0,3000,'','Prova')",[rid]),/Retorna primer/);
    await assert.rejects(db.query("select set_registration_discount($1,-1,0,0,'','Prova')",[rid]),/no valid/);
    await assert.rejects(db.query("select set_registration_discount($1,0,0,3600,'','Prova')",[rid]),/superar/);
    await db.query("select set_registration_discount($1,0,0,0,'','Retirar descomptes de prova')",[rid]);
  });
  await t.test("recepcio no pot modificar descomptes", async () => {
    await as(cashier);
    await assert.rejects(db.query("select set_registration_discount($1,0,1500,0,'CPA Sant Julia','Prova')",[rid]),/Acces denegat/);
    await as(uid);
  });
  await t.test("ordre darribada compartit sense dades privades i aillat per organitzacio", async () => {
    await as(cashier);
    const result=await db.query<Record<string,unknown>>("select * from registration_arrival_order($1)",[ev]);
    assert.equal(result.rows.length,1);
    assert.deepEqual(Object.keys(result.rows[0]).sort(),["id","source_position","submitted_at"]);
    await as(outsider);
    assert.equal((await db.query("select * from registration_arrival_order($1)",[ev])).rows.length,0);
    await as(uid);
  });
  await t.test(
    "idempotencia real en función SQL y conflicto de payload",
    async () => {
      await pay();
      assert.equal((await db.query("select * from payments where event_id=$1",[ev])).rows.length, 1);
      await assert.rejects(pay(key, 2000), /idempotencia/);
      await db.exec('begin');
      await pay("40000000-0000-4000-8000-000000000002", 7000);
      await pay("40000000-0000-4000-8000-000000000002", 7000);
      assert.equal((await db.query<{total:number}>("select sum(amount_cents)::integer as total from payments where registration_id=$1",[rid])).rows[0].total,8000);
      await db.exec('rollback');
      await assert.rejects(pay("40000000-0000-4000-8000-000000000088",-9000),/Import no vàlid/);
      await assert.rejects(pay("40000000-0000-4000-8000-000000000089",0),/Import no vàlid/);
    },
  );
  await t.test(
    "no se puede escribir directamente el ledger ni elevar roles",
    async () => {
      await assert.rejects(
        db.exec("delete from payments"),
        /permission denied/,
      );
      await assert.rejects(
        db.exec(
          `update memberships set role='admin' where user_id='${cashier}'`,
        ),
        /permission denied/,
      );
    },
  );
  await t.test("otro tenant no ve datos ni cobra", async () => {
    await as(outsider);
    assert.equal(
      (await db.query("select * from registrations")).rows.length,
      0,
    );
    await assert.rejects(pay(), /Acceso denegado/);
  });
  await t.test(
    "entrenador assignat consulta totes les dades i el balanç sense poder escriure",
    async () => {
      await db.exec("reset role");
      await db.query("insert into expenses(event_id,concept,category,planned_cents,actual_cents,paid_cents,method,date,vendor) values($1,'Despesa de prova','Altres',0,0,0,'cash','2026-12-19','Privat')",[ev]);
      await as(coach);
      const expenseRows=await db.query<Record<string,unknown>>("select * from coach_event_expenses($1)",[ev]);
      assert.equal(expenseRows.rows.length,1);
      assert.deepEqual(Object.keys(expenseRows.rows[0]).sort(),['id','event_id','concept','category','actual_cents'].sort());
      assert.equal((await db.query('select * from expenses where event_id=$1',[ev])).rows.length,0);
      assert.equal((await db.query("update expenses set concept='No' where event_id=$1 returning id",[ev])).rows.length,0);
      await assert.rejects(db.query("insert into expenses(event_id,concept,category,planned_cents,actual_cents,paid_cents,method,date) values($1,'No','Altres',0,0,0,'cash','2026-12-19')",[ev]),/policy|permission/);
      await db.exec('reset role');await db.query("delete from expenses where event_id=$1 and concept='Despesa de prova'",[ev]);
      await as(coach);
      assert.equal(
        (await db.query("select * from registrations")).rows.length,
        0,
      );
      const roster = await db.query("select * from participant_roster($1)", [
        ev,
      ]);
      assert.equal(roster.rows.length, 1);
      assert.ok(!("due_cents" in (roster.rows[0] as Record<string, unknown>)));
      assert.equal((await db.query("select s.* from sensitive s join registrations r on r.id=s.registration_id where r.event_id=$1",[ev])).rows.length, 0);
      assert.equal((await db.query("select * from payments where event_id=$1",[ev])).rows.length, 0);
      await assert.rejects(pay(), /Acceso denegado/);
      const data=await db.query<{data:Record<string,unknown>}>("select * from coach_registration_data($1)",[ev]);
      assert.equal(data.rows[0].data.email,'ficticia@example.invalid');
      const financial=await db.query<{balance:Record<string,number>}>("select coach_event_balance($1) as balance",[ev]);
      assert.equal(financial.rows[0].balance.collected,1000);
      assert.equal(financial.rows[0].balance.economic,1000);
      assert.equal(financial.rows[0].balance.expected,3500);
      await assert.rejects(db.query("select set_attendance($1,'tarde','presente')",[rid]),/denegado/);
      await assert.rejects(db.query("select save_cash_initial($1,0)",[ev]),/denegat/);
      await assert.rejects(db.query("select delete_registration($1)",[rid]),/denegat/);
      await assert.rejects(db.query("select manage_member($1,'coach')",[uid]),/denegado/);
      await assert.rejects(db.query("select import_registrations($1,$2::jsonb)",[ev,JSON.stringify(row)]),/denegat/);
      await assert.rejects(db.query("update registrations set name='No canviar' where id=$1",[rid]),/permission/);
      await as(uid);
      await db.query('delete from event_staff where event_id=$1 and user_id=$2',[ev,coach]);
      await as(coach);
      assert.equal((await db.query('select * from coach_registration_data($1)',[ev])).rows.length,0);
      assert.equal((await db.query('select * from participant_roster($1)',[ev])).rows.length,0);
      await assert.rejects(db.query('select coach_event_balance($1)',[ev]),/denegat/);
      await assert.rejects(db.query('select * from coach_event_expenses($1)',[ev]),/denegat/);
      await as(outsider);
      assert.equal((await db.query('select * from coach_registration_data($1)',[ev])).rows.length,0);
      await assert.rejects(db.query('select coach_event_balance($1)',[ev]),/denegat/);
      await assert.rejects(db.query('select * from coach_event_expenses($1)',[ev]),/denegat/);
      await as(uid);
      await db.query('insert into event_staff values($1,$2)',[ev,coach]);
    },
  );
  await t.test(
    "recepción cobra pero no devuelve ni consulta contactos",
    async () => {
      await as(cashier);
      assert.equal((await db.query("select s.* from sensitive s join registrations r on r.id=s.registration_id where r.event_id=$1",[ev])).rows.length, 0);
      assert.equal((await db.query("select * from expenses")).rows.length, 0);
      await assert.rejects(
        pay("40000000-0000-4000-8000-000000000003", -500),
        /administrador/,
      );
      await pay("40000000-0000-4000-8000-000000000004", 2500);
    },
  );
  await t.test('gestió per correu: assignació atòmica, revocació i aïllament',async()=>{
    await db.exec('reset role');
    await db.query("update auth.users set email=case id when $1 then 'coach@example.invalid' when $2 then 'admin@example.invalid' when $3 then 'other@example.invalid' else email end",[coach,uid,outsider]);
    await as(uid);
    assert.equal((await db.query<{id:string}>("select lookup_coach_email('COACH@example.invalid') as id")).rows[0].id,coach);
    await assert.rejects(db.query("select lookup_coach_email('Prova')"),/vàlid/);
    await assert.rejects(db.query("select lookup_coach_email('admin@example.invalid')"),/gestionar/);
    await assert.rejects(db.query("select lookup_coach_email('other@example.invalid')"),/gestionar/);
    const save=(ids:string[])=>db.query("select save_coach_access('coach@example.invalid',$1::uuid[])",[ids]);
    await save([ev,ev]);await save([ev]);
    assert.equal((await db.query('select * from event_staff where user_id=$1',[coach])).rows.length,1);
    await assert.rejects(save(['30000000-0000-4000-8000-000000000088']),/autoritzada/);
    assert.equal((await db.query('select * from event_staff where user_id=$1',[coach])).rows.length,1);
    const list=await db.query<{email:string}>('select * from list_coach_access()');assert.equal(list.rows[0].email,'coach@example.invalid');
    await save([]);await as(coach);
    assert.equal((await db.query('select * from coach_registration_data($1)',[ev])).rows.length,0);
    assert.equal((await db.query('select * from list_coach_access()')).rows.length,0);
    await assert.rejects(save([ev]),/denegat/);
    await as(uid);await save([ev]);
  });
  await t.test('invitació sense correu: ús únic, revocació, permisos i assignacions exactes',async()=>{
    const hash='a'.repeat(64),second='b'.repeat(64),expired='c'.repeat(64),newUser='10000000-0000-4000-8000-000000000010';
    await db.exec('reset role');await db.query("insert into auth.users(id,email) values($1,'z-test@users.tecnicat.invalid')",[newUser]);await as(uid);
    const create=(h:string,ids=[ev])=>db.query<{id:string}>('select create_coach_invitation($1,$2::uuid[]) as id',[h,ids]);
    await assert.rejects(create('d'.repeat(64),['30000000-0000-4000-8000-000000000088']),/vàlides/);
    await create(hash);
    const id=(await create(second)).rows[0].id;await create(expired);
    await db.query('select revoke_coach_invitation($1)',[id]);
    await as(coach);await assert.rejects(create('e'.repeat(64)),/denegat/);
    await assert.rejects(db.query('select * from private.coach_invitations'),/permission/);
    await assert.rejects(db.query("select redeem_coach_invitation($1,$2,'test.coach','Test Coach')",[hash,newUser]),/permission/);
    await db.exec('reset role');await db.query("update private.coach_invitations set expires_at=now()-interval '1 second' where token_hash=$1",[expired]);await db.exec('set role service_role');
    for(const bad of [second,expired,'f'.repeat(64)])await assert.rejects(db.query("select redeem_coach_invitation($1,$2,'test.coach','Test Coach')",[bad,newUser]),/invitació/);
    await assert.rejects(db.query("select redeem_coach_invitation($1,$2,'test.coach','Test Coach')",[hash,outsider]),/compte/);
    await db.query("select redeem_coach_invitation($1,$2,'test.coach','Test Coach')",[hash,newUser]);
    await assert.rejects(db.query("select redeem_coach_invitation($1,$2,'other.coach','Other Coach')",[hash,coach]),/invitació/);
    assert.equal((await db.query<{email:string}>("select resolve_coach_username('test.coach') as email")).rows[0].email,'z-test@users.tecnicat.invalid');
    const limit=()=>db.query<{ok:boolean}>('select check_auth_attempt($1,2) as ok',['9'.repeat(64)]);
    assert.equal((await limit()).rows[0].ok,true);assert.equal((await limit()).rows[0].ok,true);assert.equal((await limit()).rows[0].ok,false);
    await as(newUser);
    assert.equal((await db.query('select * from events')).rows.length,1);
    assert.equal((await db.query('select * from coach_registration_data($1)',[ev])).rows.length,1);
    await assert.rejects(db.query("select set_attendance($1,'general','ausente')",[rid]),/denegado/);
    await as(uid);await db.query('select save_coach_events($1,$2::uuid[])',[newUser,[]]);
    await as(newUser);assert.equal((await db.query('select * from events')).rows.length,0);
    await as(uid);
  });
  await t.test('eliminar entrenador: només administrador, mateixa organització i cap assignació',async()=>{
    const user='10000000-0000-4000-8000-000000000010';
    await as(uid);await db.query('select save_coach_events($1,$2::uuid[])',[user,[ev]]);
    await assert.rejects(db.query('select remove_unassigned_coach($1)',[user]),/Retira primer/);
    await assert.rejects(db.query('select remove_unassigned_coach($1)',[uid]),/autoritzat/);
    await as(outsider);await assert.rejects(db.query('select remove_unassigned_coach($1)',[user]),/autoritzat/);
    await as(coach);await assert.rejects(db.query('select remove_unassigned_coach($1)',[user]),/denegat/);
    await as(uid);await db.query('select save_coach_events($1,$2::uuid[])',[user,[]]);
    await db.query('select remove_unassigned_coach($1)',[user]);
    assert.equal((await db.query('select * from list_coach_accounts()')).rows.some((r:any)=>r.user_id===user),false);
    await db.exec('reset role;set role service_role');
    assert.equal((await db.query<{email:string|null}>("select resolve_coach_username('test.coach') as email")).rows[0].email,null);
    await as(user);assert.equal((await db.query('select * from events')).rows.length,0);
    await assert.rejects(db.query('select coach_event_balance($1)',[ev]),/denegat/);
      await assert.rejects(db.query('select * from coach_event_expenses($1)',[ev]),/denegat/);
    await as(uid);
  });
  await t.test('canvi inicial: propietaris, suma exacta, concurrència i permisos',async()=>{
    const event='30000000-0000-4000-8000-000000000077';
    await as(uid);await db.query("insert into events(id,org_id,name,date,price_cents) values($1,$2,'Prova canvi','2026-12-05',7000)",[event,org]);
    const rows=[{id:'a',name:'Propietari fictici A',amount_cents:2600},{id:'b',name:'Propietari fictici B',amount_cents:5000}];
    const save=(input:unknown,revision=0)=>db.query('select save_cash_contributions($1,$2::jsonb,$3)',[event,JSON.stringify(input),revision]);
    await as(coach);await assert.rejects(save(rows),/denegat/);
    await as(outsider);await assert.rejects(save(rows),/denegat/);
    await as(uid);await assert.rejects(save([{...rows[0],name:''}]),/Indica/);await assert.rejects(save([{...rows[0],amount_cents:-1}]),/Indica/);await assert.rejects(save([rows[0],rows[0]]),/duplicades/);
    await save(rows);
    const data=(await db.query<{cash_initial_cents:number;cash_change_revision:number;cash_contributions:unknown}>('select cash_initial_cents,cash_change_revision,cash_contributions from events where id=$1',[event])).rows[0];
    assert.equal(data.cash_initial_cents,7600);assert.equal(data.cash_change_revision,1);assert.deepEqual(data.cash_contributions,rows);
    await assert.rejects(save([{...rows[0],amount_cents:9999}],0),/altre dispositiu/);
    assert.equal((await db.query<{cash_initial_cents:number}>('select cash_initial_cents from events where id=$1',[event])).rows[0].cash_initial_cents,7600);
    await save([],1);assert.equal((await db.query<{cash_initial_cents:number}>('select cash_initial_cents from events where id=$1',[event])).rows[0].cash_initial_cents,0);
  });
  await t.test("token Google inaccesible a usuarios autenticados", async () => {
    await assert.rejects(
      db.query("select read_google_token($1)", [org]),
      /permission denied/,
    );
  });
  await t.test("cierre bloquea nuevos cobros y gastos", async () => {
    await as(uid);
    await db.query("select close_cash($1,1000,4500,'Arqueo')", [ev]);
    const c = (
      await db.query<{ difference_cents: number }>(
        "select * from cash_closures",
      )
    ).rows[0];
    assert.equal(c.difference_cents, 0);
    await assert.rejects(
      pay("40000000-0000-4000-8000-000000000005", -500),
      /Caja cerrada/,
    );
    await assert.rejects(
      db.query(
        "insert into expenses(event_id,concept,category,planned_cents,actual_cents,paid_cents,method,date) values($1,'X','Otros',0,0,0,'cash','2026-12-19')",
        [ev],
      ),
      /Caja cerrada/,
    );
  });
  await t.test('caixa editable: reobre sense perdre el tancament ni els moviments', async () => {
    await as(cashier);
    await assert.rejects(db.query('select save_cash_initial($1,1000)',[ev]),/denegat/);
    await as(uid);
    await db.query('select save_cash_initial($1,2600)',[ev]);
    assert.equal((await db.query('select * from cash_closures')).rows.length,0);
    await db.exec('begin');
    await pay('40000000-0000-4000-8000-000000000099',-500);
    await db.exec('rollback');
    assert.equal((await db.query<{cash_initial_cents:number}>('select cash_initial_cents from events where id=$1',[ev])).rows[0].cash_initial_cents,2600);
    await assert.rejects(db.query('select save_cash_initial($1,-1)',[ev]),/no vàlid/);
    await db.exec('reset role');
    assert.equal((await db.query('select * from private.cash_closure_history')).rows.length,1);
    await as(uid);
    assert.equal((await db.query('select * from payments')).rows.length,2);
  });
  await t.test('baixes Drive i exclusió manual: idempotència, àmbit, dades privades i comptabilitat', async () => {
    const event='30000000-0000-4000-8000-000000000099';
    await db.query("insert into events(id,org_id,name,date,price_cents,capacity) values($1,$2,'Prova baixes','2026-12-05',1000,10)",[event,org]);
    await db.query("insert into google_links(event_id,sheet_id,mapping,source_namespace) values($1,'fake','{}','source')",[event]);
    const rows=[{source_key:'a',name:'Fictícia A',sensitive:{email:'a@example.invalid'}},{source_key:'b',name:'Fictícia B'}];
    const sync=(r:unknown[])=>db.query('select sync_registration_snapshot($1,$2::jsonb,$3)',[event,JSON.stringify(r),'source']);
    await sync(rows);
    await assert.rejects(db.query('select sync_registration_snapshot($1,$2::jsonb,$3)',[event,JSON.stringify(rows),'wrong-source']),/autoritzat/);
    await assert.rejects(sync([{...rows[0],name:'No persistir'},{...rows[1],name:''}]),/Faltan/);
    assert.equal((await db.query<{name:string}>("select name from registrations where event_id=$1 and source_key='a'",[event])).rows[0].name,'Fictícia A');
    const [a,b]=(await db.query<{id:string}>("select id from registrations where event_id=$1 order by source_key",[event])).rows;
    await db.query("select record_payment($1,gen_random_uuid(),500,'cash','Prova',false)",[a.id]);
    await sync([rows[1]]);
    assert.equal((await db.query<{source_removed:boolean}>('select source_removed from registrations where id=$1',[a.id])).rows[0].source_removed,true);
    assert.equal((await db.query('select * from participant_roster($1)',[event])).rows.length,1);
    await sync(rows);
    assert.equal((await db.query('select * from participant_roster($1)',[event])).rows.length,2);
    await as(outsider);await assert.rejects(sync([]),/autoritzat/);await assert.rejects(db.query('select delete_registration($1)',[a.id]),/denegat/);
    await as(cashier);await assert.rejects(db.query('select delete_registration($1)',[b.id]),/denegat/);
    await as(uid);
    await db.query('select delete_registration($1)',[b.id]);
    await sync(rows); // deleted unpaid row cannot reappear
    assert.equal((await db.query('select * from registrations where id=$1',[b.id])).rows.length,0);
    await db.query('select delete_registration($1)',[a.id]);
    await sync(rows); // paid ledger stays but private data cannot return
    assert.equal((await db.query('select * from participant_roster($1)',[event])).rows.length,0);
    assert.equal((await db.query('select * from sensitive where registration_id=$1',[a.id])).rows.length,0);
    assert.equal((await db.query('select * from payments where registration_id=$1',[a.id])).rows.length,1);
  });
  await t.test(
    "anonimización conserva contabilidad y elimina sensibles",
    async () => {
      await db.query("select anonymize($1)", [ev]);
      assert.equal((await db.query("select s.* from sensitive s join registrations r on r.id=s.registration_id where r.event_id=$1",[ev])).rows.length, 0);
      assert.equal(
        (await db.query<{ name: string }>("select name from registrations where event_id=$1",[ev]))
          .rows[0].name,
        "Participante anonimizada",
      );
      assert.equal((await db.query("select * from payments where event_id=$1",[ev])).rows.length, 2);
    },
  );
  await t.test("auditoria general sense dades personals de les inscripcions", async () => {
    const logs = await db.query("select * from audit where action not like 'coach:%'");
    assert.ok(logs.rows.length > 3);
    assert.ok(!JSON.stringify(logs.rows).includes("example.invalid"));
  });
  await t.test(
    "precios SQL, snapshot histórico y lote atómico con aforo",
    async () => {
      const second = "30000000-0000-4000-8000-000000000002";
      await db.query(
        "insert into events(id,org_id,name,date,capacity,price_cents,pricing) values($1,$2,'Precio','2026-12-19',1,1200,$3::jsonb)",
        [
          second,
          org,
          JSON.stringify({
            mode: "session",
            siblingDiscount: 200,
            clubDiscounts: { Club: 100 },
            supplement: 100,
          }),
        ],
      );
      const input = [
        {
          source_key: "price",
          name: "Ficticia",
          club: "Club",
          units: 3,
          sibling: true,
        },
      ];
      await db.query("select import_registrations($1,$2::jsonb)", [
        second,
        JSON.stringify(input),
      ]);
      const r = (
        await db.query<{
          due_cents: number;
          original_cents: number;
          discount_cents: number;
        }>("select * from registrations where event_id=$1", [second])
      ).rows[0];
      assert.equal(r.original_cents, 3600);
      assert.equal(r.discount_cents, 300);
      assert.equal(r.due_cents, 3400);
      await db.query("update events set price_cents=9999 where id=$1", [
        second,
      ]);
      await db.query("select import_registrations($1,$2::jsonb)", [
        second,
        JSON.stringify(input),
      ]);
      assert.equal(
        (
          await db.query<{ due_cents: number }>(
            "select due_cents from registrations where event_id=$1",
            [second],
          )
        ).rows[0].due_cents,
        3400,
      );
      await assert.rejects(
        db.query("select import_registrations($1,$2::jsonb)", [
          second,
          JSON.stringify([
            { ...input[0], name: "No persistir" },
            { source_key: "overflow", name: "Otra" },
          ]),
        ]),
        /Aforo/,
      );
      assert.equal(
        (
          await db.query<{ name: string }>(
            "select name from registrations where event_id=$1",
            [second],
          )
        ).rows[0].name,
        "Ficticia",
      );
    },
  );
  await t.test("anonimización impide volver a importar", async () => {
    await assert.rejects(imp(), /cerrado/);
    await assert.rejects(
      db.query("update events set privacy_locked=false where id=$1", [ev]),
      /irreversible/,
    );
  });
  await t.test(
    "roles solo administrables dentro de la organización",
    async () => {
      await assert.rejects(
        db.query("select manage_member($1,'coach')", [outsider]),
        /otra organización/,
      );
      await assert.rejects(
        db.query("select manage_member($1,'coach')", [uid]),
        /propio acceso/,
      );
      await as(coach);
      await assert.rejects(
        db.query("select manage_member($1,'admin')", [coach]),
        /Acceso denegado/,
      );
      await as(uid);
    },
  );
  await t.test("justificantes privados por organización y rol", async () => {
    const path = org + "/" + ev + "/expense/receipt";
    await db.query(
      "insert into storage.objects(bucket_id,name) values('receipts',$1)",
      [path],
    );
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      1,
    );
    await as(cashier);
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      0,
    );
    await assert.rejects(
      db.query(
        "insert into storage.objects(bucket_id,name) values('receipts',$1)",
        [path],
      ),
      /row-level security/,
    );
    await as(outsider);
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      0,
    );
    await as(uid);
  });
  await db.close();
});
