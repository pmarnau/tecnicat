import { requireUser, serviceDB, failure } from "@/lib/server";
import { encrypt, exchange, redirectURI } from "@/lib/google";
import { cookies } from "next/headers";
export async function GET(req: Request) {
  try {
    const { user, member } = await requireUser(true),
      jar = await cookies(),
      saved = jar.get("google_oauth")?.value;
    jar.set("google_oauth", "", { path: "/api/google", maxAge: 0 });
    if (!saved) throw Error("Autorización caducada");
    const s = JSON.parse(saved),
      url = new URL(req.url);
    if (
      s.uid !== user.id ||
      s.state !== url.searchParams.get("state") ||
      !url.searchParams.get("code")
    )
      throw Error("Estado OAuth inválido");
    const token = await exchange({
      code: url.searchParams.get("code")!,
      grant_type: "authorization_code",
      redirect_uri: redirectURI(),
      code_verifier: s.verifier,
    });
    if (!token.refresh_token)
      throw Error(
        "Google no devolvió acceso offline; revoca y vuelve a conectar",
      );
    const { error } = await serviceDB().rpc("save_google_token", {
      p_org: member.org_id,
      p_owner: user.id,
      p_encrypted: encrypt(token.refresh_token),
    });
    if (error) throw error;
    return Response.redirect(
      new URL("/?google=connected", process.env.APP_URL),
    );
  } catch (e) {
    return failure(e);
  }
}
