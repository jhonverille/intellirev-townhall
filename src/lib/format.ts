/** "Dec 23, 02:05 PM" in the reader's own locale. */
export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
