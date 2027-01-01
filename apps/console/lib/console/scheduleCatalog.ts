export type ScheduleProposal = {
  startsAt: string;
  endsAt: string;
};

export function generateScheduleDates({
  startsOn,
  endsOn,
  daysOfWeek,
  startTime,
  endTime,
}: {
  startsOn: string;
  endsOn: string;
  daysOfWeek: readonly number[];
  startTime: string;
  endTime: string;
}): ScheduleProposal[] {
  const start = new Date(`${startsOn}T00:00:00Z`);
  const end = new Date(`${endsOn}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return [];
  const days = new Set(daysOfWeek);
  const proposals: ScheduleProposal[] = [];
  for (const cursor = new Date(start); cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const jsDay = cursor.getUTCDay();
    const isoDay = jsDay === 0 ? 7 : jsDay;
    if (!days.has(isoDay)) continue;
    const date = cursor.toISOString().slice(0, 10);
    proposals.push({
      startsAt: `${date}T${startTime}:00+06:00`,
      endsAt: `${date}T${endTime}:00+06:00`,
    });
  }
  return proposals;
}
