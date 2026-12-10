export function fillPercent(confirmed: number, capacity: number): number {
  if (capacity <= 0) return 0;
  return Math.round((confirmed / capacity) * 10000) / 100;
}
export function isValidEventInterval(start: Date, end: Date): boolean {
  return !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start.getTime() < end.getTime();
}
export function csvSafeCell(input: unknown): string {
  let value = String(input ?? '');
  if (/^[\u0000-\u0020]*[=+\-@]/.test(value)) value = `'${value}`;
  return `"${value.replace(/"/g, '""')}"`;
}
export function queueSortKey(joinedAt: Date, id: string): string {
  return `${joinedAt.toISOString()}|${id}`;
}
