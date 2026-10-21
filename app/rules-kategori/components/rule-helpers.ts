/** Helper murni pemformatan metadata sekunder aturan untuk tampilan layar sempit (ponsel). */
export function formatRuleSecondaryMeta(
  pilarUtama: string,
  kategoriUtama: string,
  targetValue?: string | null,
  pilarTerdampak?: string | null,
  kategoriTerdampak?: string | null,
  priority?: number
): string {
  const parts = [`${pilarUtama} → ${kategoriUtama}`];
  if (targetValue) {
    parts[0] += ` (${targetValue})`;
  }
  if (pilarTerdampak && kategoriTerdampak) {
    parts.push(`2-sisi: ${pilarTerdampak} → ${kategoriTerdampak}`);
  }
  if (typeof priority === "number") {
    parts.push(`Prio: ${priority}`);
  }
  return parts.join(" · ");
}
