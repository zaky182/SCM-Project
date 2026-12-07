export function generateDocNumber(
  prefix: "WO" | "MR" | "GR" | "GI" | "RT" | "ADJ" | "P2H" | "BL" | "PR" | "PO" | "FL" | "CR"
): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `${prefix}-${yyyy}${mm}${dd}-${rand}`;
}
