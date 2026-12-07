import {createClient} from "@supabase/supabase-js";
import { createBrowserClient } from "@supabase/ssr";
export const configured = () =>
  Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
let client: ReturnType<typeof createBrowserClient>;
export function browserDB() {
  if (!configured())
    throw Error("Cal configurar la connexió amb la base de dades");
  return (client ??= (process.env.NEXT_PUBLIC_API_BASE ? createClient : createBrowserClient)(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  ));
}
