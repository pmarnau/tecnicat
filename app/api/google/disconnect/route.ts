import { requireUser, sameOrigin, serviceDB, failure } from "@/lib/server";
export async function POST() {
  try {
    await sameOrigin();
    const { member } = await requireUser(true);
    const { error } = await serviceDB().rpc("delete_google_token", {
      p_org: member.org_id,
    });
    if (error) throw error;
    return Response.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
