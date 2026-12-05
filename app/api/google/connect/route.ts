import { requireUser, failure } from "@/lib/server";
import { redirectURI } from "@/lib/google";
import { cookies } from "next/headers";
import { randomBytes, createHash } from "node:crypto";
export async function GET() {
  try {
    const { user } = await requireUser(true);
    if (
      !process.env.GOOGLE_CLIENT_ID ||
      !process.env.GOOGLE_CLIENT_SECRET ||
      !process.env.TOKEN_ENCRYPTION_KEY
    )
      throw Error("Falta configuración OAuth de Google");
    const state = randomBytes(32).toString("hex"),
      verifier = randomBytes(48).toString("base64url");
    (await cookies()).set(
      "google_oauth",
      JSON.stringify({ state, verifier, uid: user.id }),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/api/google",
        maxAge: 600,
      },
    );
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      redirect_uri: redirectURI(),
      response_type: "code",
      scope:
        "https://www.googleapis.com/auth/drive.metadata.readonly https://www.googleapis.com/auth/spreadsheets.readonly https://www.googleapis.com/auth/forms.body.readonly https://www.googleapis.com/auth/forms.responses.readonly",
      access_type: "offline",
      prompt: "consent",
      state,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
    }).toString();
    return Response.redirect(url);
  } catch (e) {
    return failure(e);
  }
}
