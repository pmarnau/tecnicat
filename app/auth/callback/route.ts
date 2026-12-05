import { serverDB } from "@/lib/server";
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code");
  if (code) {
    const db = await serverDB();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) return Response.redirect(new URL("/", process.env.APP_URL));
  }
  return Response.redirect(new URL("/?authError=1", process.env.APP_URL));
}
