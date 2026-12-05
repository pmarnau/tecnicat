// Do not silently truncate balances at PostgREST's max_rows.
export async function allRows(
  query: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: any[] | null; error: any }>,
) {
  const rows: any[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await query(from, from + 499);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < 500) return rows;
  }
}
