import type { ConflictDetail, ConflictOverlap, CourseGroup, ScheduleSlot, SemesterWeek } from "../types/schedule";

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

export function formatIsoToShortVn(isoDate: string): string {
  const [, m, d] = isoDate.split("-");
  return `${d}/${m}`;
}

/**
 * Expands a slot's weekly recurrence between `ngay_bat_dau` and `ngay_ket_thuc`
 * using pure UTC calendar arithmetic (immune to local DST/timezone shifts).
 */
export function expandSlotDates(slot: ScheduleSlot): string[] {
  const startMs = parseIsoUtcMs(slot.ngay_bat_dau);
  const endMs = parseIsoUtcMs(slot.ngay_ket_thuc);
  if (endMs < startMs) return [];

  const dates: string[] = [];
  for (let cur = startMs; cur <= endMs; cur += 7 * MS_PER_DAY) {
    dates.push(formatUtcMsToIso(cur));
  }
  return dates;
}

/**
 * Checks whether two schedule slots collide on day-of-week, period range, AND actual dates.
 * Applies equally to both main and practical slots.
 */
export function findSlotOverlap(slotA: ScheduleSlot, slotB: ScheduleSlot): ConflictOverlap | null {
  if (slotA.thu !== slotB.thu) return null;

  const tietStart = Math.max(slotA.tiet_bat_dau, slotB.tiet_bat_dau);
  const tietEnd = Math.min(slotA.tiet_ket_thuc, slotB.tiet_ket_thuc);
  if (tietStart > tietEnd) return null;

  // Quick bounding-box rejection before expanding dates
  if (slotA.ngay_ket_thuc < slotB.ngay_bat_dau || slotB.ngay_ket_thuc < slotA.ngay_bat_dau) {
    return null;
  }

  const datesA = expandSlotDates(slotA);
  const datesBSet = new Set(expandSlotDates(slotB));
  const overlapDates = datesA.filter((d) => datesBSet.has(d));

  if (overlapDates.length === 0) return null;

  return {
    thu: slotA.thu,
    tietStart,
    tietEnd,
    overlapDates,
    slotA,
    slotB,
  };
}

export function findCoursePairConflict(a: CourseGroup, b: CourseGroup): ConflictDetail | null {
  if (a.id === b.id) return null;

  const overlaps: ConflictOverlap[] = [];
  for (const slotA of a.thoi_khoa_bieu) {
    for (const slotB of b.thoi_khoa_bieu) {
      const overlap = findSlotOverlap(slotA, slotB);
      if (overlap) {
        overlaps.push(overlap);
      }
    }
  }

  if (overlaps.length === 0) return null;
  return { courseA: a, courseB: b, overlaps };
}

export function findAllConflicts(selected: CourseGroup[]): ConflictDetail[] {
  const conflicts: ConflictDetail[] = [];
  for (let i = 0; i < selected.length; i += 1) {
    for (let j = i + 1; j < selected.length; j += 1) {
      const conflict = findCoursePairConflict(selected[i], selected[j]);
      if (conflict) {
        conflicts.push(conflict);
      }
    }
  }
  return conflicts;
}

/**
 * Evaluates which currently selected groups would conflict if `candidate` were selected
 * (ignoring groups of the same subject when `candidate` replaces them in single-row mode).
 */
export function findCandidateConflicts(
  candidate: CourseGroup,
  selected: CourseGroup[],
): ConflictDetail[] {
  const conflicts: ConflictDetail[] = [];
  for (const existing of selected) {
    if (existing.id === candidate.id) continue;
    // Same subject: in single-row mode selecting a different group replaces the current one;
    // in Kieu 2 (one `to === "-"` and one `to !== "-"`), theory and practical rows belong together.
    if (existing.ma_mh === candidate.ma_mh) {
      const sameToKind = (existing.to === "-") === (candidate.to === "-");
      if (sameToKind) continue;
    }
    const conflict = findCoursePairConflict(candidate, existing);
    if (conflict) {
      conflicts.push(conflict);
    }
  }
  return conflicts;
}

function getMondayUtcMs(utcMs: number): number {
  const day = new Date(utcMs).getUTCDay(); // 0=Sun, 1=Mon, ...
  const diffToMon = day === 0 ? -6 : 1 - day;
  return utcMs + diffToMon * MS_PER_DAY;
}

export function getAllSemesterWeeks(courses: CourseGroup[]): SemesterWeek[] {
  let minMs = Number.POSITIVE_INFINITY;
  let maxMs = Number.NEGATIVE_INFINITY;

  for (const c of courses) {
    for (const s of c.thoi_khoa_bieu) {
      const sMs = parseIsoUtcMs(s.ngay_bat_dau);
      const eMs = parseIsoUtcMs(s.ngay_ket_thuc);
      if (sMs < minMs) minMs = sMs;
      if (eMs > maxMs) maxMs = eMs;
    }
  }

  if (!Number.isFinite(minMs) || !Number.isFinite(maxMs)) {
    return [];
  }

  const firstMonday = getMondayUtcMs(minMs);
  const lastMonday = getMondayUtcMs(maxMs);
  const weeks: SemesterWeek[] = [];

  let index = 1;
  for (let mon = firstMonday; mon <= lastMonday; mon += 7 * MS_PER_DAY) {
    const sun = mon + 6 * MS_PER_DAY;
    const monIso = formatUtcMsToIso(mon);
    const sunIso = formatUtcMsToIso(sun);
    weeks.push({
      weekIndex: index,
      monday: monIso,
      sunday: sunIso,
      label: `Tuần ${index} (${formatIsoToShortVn(monIso)} - ${formatIsoToShortVn(sunIso)})`,
    });
    index += 1;
  }

  return weeks;
}

export function isSlotActiveInWeek(slot: ScheduleSlot, week: SemesterWeek): boolean {
  const dates = expandSlotDates(slot);
  return dates.some((d) => d >= week.monday && d <= week.sunday);
}
