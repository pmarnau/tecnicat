import { requireUser, sameOrigin, failure, assertImportableEvent } from '@/lib/server';
import { sheetRows } from '@/lib/sync';
import { AUTO_MAPPING } from '@/lib/registration-template';
export async function POST(req: Request) {
  try {
    await sameOrigin();
    const {member,db} = await requireUser(true);
    const input = await req.json();
    if ((!input.sheet_id && !input.form_id) || typeof input.source_namespace !== 'string') throw Error('Tria un fitxer d’inscripcions.');
    await assertImportableEvent(db,String(input.event || ""));
    const rows = await sheetRows(member.org_id, {sheet_id:String(input.sheet_id||''),form_id:String(input.form_id||''),range:'A1:AZ5001',mapping:AUTO_MAPPING,source_namespace:input.source_namespace});
    return Response.json({count:rows.length});
  } catch(e) { return failure(e); }
}
