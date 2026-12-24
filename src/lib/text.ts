/** "Excel, , Python," becomes ["Excel", "Python"]. */
export const splitList = (text?: string | null) => (text ?? "").split(",").map((s) => s.trim()).filter(Boolean);
