// Runtime settings are held in memory; Supabase environment variables remain read-only.
export const env:Record<string,string|undefined>={
 SUPABASE_URL:Deno.env.get('SUPABASE_URL'),
 SUPABASE_SERVICE_ROLE_KEY:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
 SUPABASE_ANON_KEY:Deno.env.get('SUPABASE_ANON_KEY'),
 NODE_ENV:'production',
};
