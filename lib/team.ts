/** Read a numeric team size, with compatibility for previously stored coach names. */
export function coachCount(value: unknown): number | null {
  const text=String(value ?? '').trim();
  if (/^\d+$/.test(text)) {
    const count=Number(text); return Number.isSafeInteger(count)&&count>=1&&count<=100?count:null;
  }
  if (!text || /equip|pendent|per confirmar/i.test(text) || !/[a-zÀ-ÿ]/i.test(text)) return null;
  const names=text.split(/[,;\n]+|\s+i\s+|\s+y\s+/i).map(s=>s.trim()).filter(Boolean);
  return names.length>=1&&names.length<=100?names.length:null;
}
export function benefitPerCoach(benefit: number, count: number | null): number | null {
  return count && Number.isSafeInteger(count) && count>0 ? benefit/count : null;
}
