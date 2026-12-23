const MALDIVES_OFFSET_MS = 5 * 60 * 60 * 1000;

export function toMaldivesDateString(isoOrDate: string | Date = new Date()): string {
  if (typeof isoOrDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) {
    return isoOrDate;
  }
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const shifted = new Date(d.getTime() + MALDIVES_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}

export function daysBetween(dateA: string, dateB: string): number {
  const a = Date.parse(toMaldivesDateString(dateA) + 'T00:00:00Z');
  const b = Date.parse(toMaldivesDateString(dateB) + 'T00:00:00Z');
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

/**
 * Returns [startDate, endDate] (inclusive YYYY-MM-DD) for the monthly budget cycle
 * anchored to `anchorDay` (1..28).
 */
export function getMonthlyBudgetCycle(referenceDate: string, anchorDay: number): {
  startDate: string;
  endDate: string;
} {
  const dayClamp = Math.max(1, Math.min(28, Math.floor(anchorDay)));
  const ref = toMaldivesDateString(referenceDate);
  const [year, month, day] = ref.split('-').map(Number);

  let startYear = year;
  let startMonth = month;
  if (day < dayClamp) {
    startMonth -= 1;
    if (startMonth === 0) {
      startMonth = 12;
      startYear -= 1;
    }
  }

  let endYear = startYear;
  let endMonth = startMonth + 1;
  if (endMonth === 13) {
    endMonth = 1;
    endYear += 1;
  }

  const startStr = `${startYear}-${String(startMonth).padStart(2, '0')}-${String(dayClamp).padStart(2, '0')}`;
  const nextStart = new Date(Date.UTC(endYear, endMonth - 1, dayClamp));
  nextStart.setUTCDate(nextStart.getUTCDate() - 1);
  const endStr = nextStart.toISOString().slice(0, 10);

  return { startDate: startStr, endDate: endStr };
}

/**
 * Weekly reporting runs Sunday through Saturday (Section 6).
 */
export function getSundayToSaturdayWeek(referenceDate: string): {
  startDate: string;
  endDate: string;
} {
  const ref = toMaldivesDateString(referenceDate);
  const d = new Date(ref + 'T00:00:00Z');
  const dow = d.getUTCDay(); // 0 = Sunday, 6 = Saturday
  const start = new Date(d);
  start.setUTCDate(d.getUTCDate() - dow);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
}
