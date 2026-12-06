import type { CourseGroup, ScheduleSlot, SemesterWeek } from "../types/schedule";
import { expandSlotDates } from "./conflict";

export interface MatrixCellEntry {
  course: CourseGroup;
  slot: ScheduleSlot;
}

export interface MatrixCellData {
  isoDate: string;
  weekIndex: number;
  thu: number;
  period: number;
  entries: MatrixCellEntry[];
  isConflict: boolean;
  hasPracticalOnly: boolean;
}

export interface MonthSpan {
  key: string;
  label: string;
  weekCount: number;
}

const MS_PER_DAY = 86_400_000;

function parseIsoUtcMs(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function formatUtcMsToIso(ms: number): string {
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Computes exact ISO date for a given week Monday and Vietnamese day-of-week (2=Mon..8=Sun).
 */
export function getIsoDateForWeekDay(weekMondayIso: string, thu: number): string {
  const offset = thu - 2;
  return formatUtcMsToIso(parseIsoUtcMs(weekMondayIso) + offset * MS_PER_DAY);
}

/**
 * Builds an O(1) lookup map keyed by `${isoDate}|${period}` -> MatrixCellData.
 */
export function buildSemesterMatrixLookup(
  courses: CourseGroup[],
  weeks: SemesterWeek[],
): Map<string, MatrixCellData> {
  const weekIndexByMonday = new Map<string, number>();
  for (const w of weeks) {
    weekIndexByMonday.set(w.monday, w.weekIndex);
  }

  const lookup = new Map<string, MatrixCellData>();

  for (const course of courses) {
    for (const slot of course.thoi_khoa_bieu) {
      const dates = expandSlotDates(slot);
      for (const isoDate of dates) {
        // Compute week Monday for this date to find its weekIndex
        const ms = parseIsoUtcMs(isoDate);
        const utcDay = new Date(ms).getUTCDay();
        const diffToMon = utcDay === 0 ? -6 : 1 - utcDay;
        const monIso = formatUtcMsToIso(ms + diffToMon * MS_PER_DAY);
        const weekIndex = weekIndexByMonday.get(monIso) ?? 0;

        for (let period = slot.tiet_bat_dau; period <= slot.tiet_ket_thuc; period += 1) {
          const key = `${isoDate}|${period}`;
          const existing = lookup.get(key);
          if (existing) {
            existing.entries.push({ course, slot });
            const distinctCourses = new Set(existing.entries.map((e) => e.course.id));
            existing.isConflict = distinctCourses.size > 1;
            existing.hasPracticalOnly = existing.entries.every((e) => e.slot.isPractical);
          } else {
            lookup.set(key, {
              isoDate,
              weekIndex,
              thu: slot.thu,
              period,
              entries: [{ course, slot }],
              isConflict: false,
              hasPracticalOnly: slot.isPractical,
            });
          }
        }
      }
    }
  }

  return lookup;
}

/**
 * Groups a band of consecutive weeks into month spans (e.g. "Tháng 01/2027", "Tháng 02/2027")
 * based on each week's Thursday (ISO week month convention) or Monday.
 */
export function groupWeeksByMonth(bandWeeks: SemesterWeek[]): MonthSpan[] {
  const spans: MonthSpan[] = [];
  for (const w of bandWeeks) {
    const [year, month] = w.monday.split("-");
    const key = `${year}-${month}`;
    const label = `Tháng ${Number(month)}/${year}`;
    const last = spans[spans.length - 1];
    if (last && last.key === key) {
      last.weekCount += 1;
    } else {
      spans.push({ key, label, weekCount: 1 });
    }
  }
  return spans;
}

/**
 * Splits semester weeks into balanced horizontal bands (max 10 weeks per band, like PTIT matrix).
 */
export function splitWeeksIntoBands(weeks: SemesterWeek[], maxPerBand = 10): SemesterWeek[][] {
  if (weeks.length <= maxPerBand) {
    return weeks.length > 0 ? [weeks] : [];
  }
  const bandCount = Math.ceil(weeks.length / maxPerBand);
  const perBand = Math.ceil(weeks.length / bandCount);
  const bands: SemesterWeek[][] = [];
  for (let i = 0; i < weeks.length; i += perBand) {
    bands.push(weeks.slice(i, i + perBand));
  }
  return bands;
}
