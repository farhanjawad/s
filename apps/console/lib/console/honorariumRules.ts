function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateHonorariumPeriod(start: string, end: string): string | null {
  if (!isValidDate(start) || !isValidDate(end)) return "Valid period start and end dates are required";
  if (start > end) return "Period start must not be after period end";
  return null;
}

export function validateHonorariumApproval(reason: string): string | null {
  if (!reason.trim() || reason.length > 1000) {
    return "Approval reason is required and must be at most 1000 characters";
  }
  return null;
}

export function findDuplicateScheduleIds(
  scheduleIds: readonly string[],
  existingScheduleIds: readonly string[],
): string[] {
  const existing = new Set(existingScheduleIds);
  return [...new Set(scheduleIds.filter(id => existing.has(id)))];
}

function parseMoneyCents(amount: string): bigint {
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(amount);
  if (!match) throw new Error("Class rate snapshot is not a valid amount");
  return BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
}

export function calculateHonorariumTotal(rates: readonly string[]): string {
  const cents = rates.reduce((sum, rate) => sum + parseMoneyCents(rate), 0n);
  if (cents > 999999999999n) throw new Error("Honorarium total exceeds the supported amount");
  return `${cents / 100n}.${(cents % 100n).toString().padStart(2, "0")}`;
}
