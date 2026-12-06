import {
  EVENING_START_PERIOD,
  MAX_AUTO_COMBINATIONS,
  UNASSIGNED_LECTURER,
  UNASSIGNED_LECTURER_LABEL,
  formatDayLabel,
} from "../constants/scheduleConfig";
import type {
  AutoScheduleOptions,
  AutoScheduleResult,
  CourseGroup,
  ScoredCombination,
} from "../types/schedule";
import { findCoursePairConflict } from "./conflict";
import { isNoPracticalGroup } from "./slotClassifier";

export interface SubjectLecturerOption {
  key: string;
  label: string;
  groupCount: number;
}

type CandidateUnit = CourseGroup[];

export function formatLecturerName(key: string): string {
  return key === UNASSIGNED_LECTURER ? UNASSIGNED_LECTURER_LABEL : key;
}

export function getSubjectLecturers(
  groups: CourseGroup[],
  subjectCode: string,
): SubjectLecturerOption[] {
  const counts = new Map<string, number>();

  for (const g of groups) {
    if (g.ma_mh !== subjectCode) continue;
    for (const lec of g.lecturers) {
      counts.set(lec, (counts.get(lec) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .sort(([a], [b]) => {
      if (a === UNASSIGNED_LECTURER) return 1;
      if (b === UNASSIGNED_LECTURER) return -1;
      return a.localeCompare(b, "vi");
    })
    .map(([key, groupCount]) => ({
      key,
      label: formatLecturerName(key),
      groupCount,
    }));
}

export function getMainDaysForGroup(group: CourseGroup): number[] {
  const days = new Set<number>();
  for (const s of group.thoi_khoa_bieu) {
    if (!s.isPractical) {
      days.add(s.thu);
    }
  }
  return Array.from(days).sort((a, b) => a - b);
}

export function getAllDaysForGroup(group: CourseGroup): number[] {
  const days = new Set<number>();
  for (const s of group.thoi_khoa_bieu) {
    days.add(s.thu);
  }
  return Array.from(days).sort((a, b) => a - b);
}

function getMainDaysForUnit(unit: CandidateUnit): number[] {
  const days = new Set<number>();
  for (const g of unit) {
    for (const d of getMainDaysForGroup(g)) {
      days.add(d);
    }
  }
  return Array.from(days).sort((a, b) => a - b);
}

function getUnitLecturers(unit: CandidateUnit): string[] {
  const realLecturers = new Set<string>();
  for (const g of unit) {
    for (const lec of g.lecturers) {
      if (lec !== UNASSIGNED_LECTURER) {
        realLecturers.add(lec);
      }
    }
  }
  if (realLecturers.size > 0) {
    return Array.from(realLecturers);
  }
  return [UNASSIGNED_LECTURER];
}

function buildCandidateUnits(groups: CourseGroup[], subjectCode: string): CandidateUnit[] {
  const subjectGroups = groups.filter((g) => g.ma_mh === subjectCode);
  const byNhom = new Map<string, CourseGroup[]>();

  for (const g of subjectGroups) {
    const list = byNhom.get(g.nhom);
    if (list) list.push(g);
    else byNhom.set(g.nhom, [g]);
  }

  const units: CandidateUnit[] = [];
  for (const nhomGroups of byNhom.values()) {
    const theoryRows = nhomGroups.filter((g) => isNoPracticalGroup(g.to));
    const practicalRows = nhomGroups.filter((g) => !isNoPracticalGroup(g.to));

    if (theoryRows.length > 0 && practicalRows.length > 0) {
      // Kieu 2: pair each theory row with each practical row in the same nhom
      for (const th of theoryRows) {
        for (const pr of practicalRows) {
          units.push([th, pr]);
        }
      }
    } else {
      for (const g of nhomGroups) {
        units.push([g]);
      }
    }
  }

  return units;
}

function unitHasConflictWith(unit: CandidateUnit, pickedGroups: CourseGroup[]): boolean {
  for (const g of unit) {
    for (const p of pickedGroups) {
      if (findCoursePairConflict(g, p)) {
        return true;
      }
    }
  }
  return false;
}

function computeCombinationMetrics(groups: CourseGroup[]): Omit<ScoredCombination, "id" | "groups"> {
  const mainDaysSet = new Set<number>();
  const allDaysSet = new Set<number>();
  const periodsByDay = new Map<number, Array<{ start: number; end: number }>>();
  let eveningSlotCount = 0;

  for (const g of groups) {
    for (const s of g.thoi_khoa_bieu) {
      allDaysSet.add(s.thu);
      if (!s.isPractical) {
        mainDaysSet.add(s.thu);
      }
      if (s.tiet_bat_dau >= EVENING_START_PERIOD) {
        eveningSlotCount += 1;
      }
      const list = periodsByDay.get(s.thu);
      const interval = { start: s.tiet_bat_dau, end: s.tiet_ket_thuc };
      if (list) list.push(interval);
      else periodsByDay.set(s.thu, [interval]);
    }
  }

  let gapCount = 0;
  for (const intervals of periodsByDay.values()) {
    const sorted = [...intervals].sort((a, b) => a.start - b.start || a.end - b.end);
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      if (curr.start > prev.end + 1) {
        let gap = curr.start - prev.end - 1;
        // Period 6 is the noon break between morning (1-5) and afternoon (7-12)
        if (prev.end <= 5 && curr.start >= 7) {
          gap = Math.max(0, gap - 1);
        }
        gapCount += gap;
      }
    }
  }

  const seenSubjects = new Set<string>();
  let totalCredits = 0;
  for (const g of groups) {
    if (!seenSubjects.has(g.ma_mh)) {
      seenSubjects.add(g.ma_mh);
      totalCredits += g.so_tc;
    }
  }

  return {
    mainDays: Array.from(mainDaysSet).sort((a, b) => a - b),
    allDays: Array.from(allDaysSet).sort((a, b) => a - b),
    eveningSlotCount,
    gapCount,
    totalCredits,
  };
}

export function generateSchedules(
  allGroups: CourseGroup[],
  options: AutoScheduleOptions,
): AutoScheduleResult {
  const maxResults = options.maxResults ?? MAX_AUTO_COMBINATIONS;
  const allowedDaysSet = new Set(options.allowedDays);
  const diagnostics: string[] = [];

  if (options.subjectCodes.length === 0) {
    return {
      combinations: [],
      totalFound: 0,
      truncated: false,
      diagnostics: ["Chưa chọn môn học nào để xếp lịch."],
    };
  }

  if (options.allowedDays.length === 0) {
    return {
      combinations: [],
      totalFound: 0,
      truncated: false,
      diagnostics: ["Chưa chọn Thứ nào trong danh sách Thứ mong muốn."],
    };
  }

  const candidatesPerSubject: Array<{ subjectCode: string; subjectName: string; units: CandidateUnit[] }> = [];

  for (const code of options.subjectCodes) {
    const allUnits = buildCandidateUnits(allGroups, code);
    if (allUnits.length === 0) {
      diagnostics.push(`Môn ${code} không có nhóm lớp nào trong dữ liệu.`);
      continue;
    }

    const subjectName = allUnits[0][0].ten_mon_hoc;
    const selectedLecturers = options.lecturersBySubject[code] ?? [];

    // Step A: Filter by selected lecturers (empty = accept all lecturers)
    const afterLecturer =
      selectedLecturers.length === 0
        ? allUnits
        : allUnits.filter((unit) => {
            const unitLecturers = getUnitLecturers(unit);
            return unitLecturers.some((l) => selectedLecturers.includes(l));
          });

    if (afterLecturer.length === 0) {
      const lecNames = selectedLecturers.map(formatLecturerName).join(", ");
      diagnostics.push(`Môn ${code} (${subjectName}) không có lớp nào của giảng viên: ${lecNames}.`);
      continue;
    }

    // Step B: Filter by allowedDays on MAIN slots ONLY (practical slots are not constrained by allowedDays)
    const afterDays = afterLecturer.filter((unit) => {
      const mainDays = getMainDaysForUnit(unit);
      return mainDays.every((d) => allowedDaysSet.has(d));
    });

    if (afterDays.length === 0) {
      const availableDays = Array.from(
        new Set(afterLecturer.flatMap((u) => getMainDaysForUnit(u))),
      )
        .sort((a, b) => a - b)
        .map((d) => formatDayLabel(d))
        .join(", ");
      const lecNote =
        selectedLecturers.length > 0
          ? ` (với GV ${selectedLecturers.map(formatLecturerName).join(", ")})`
          : "";
      diagnostics.push(
        `Môn ${code} (${subjectName})${lecNote} chỉ có lịch chính vào ${availableDays}, không nằm trong các Thứ bạn đã chọn.`,
      );
      continue;
    }

    candidatesPerSubject.push({ subjectCode: code, subjectName, units: afterDays });
  }

  if (diagnostics.length > 0) {
    return {
      combinations: [],
      totalFound: 0,
      truncated: false,
      diagnostics,
    };
  }

  // Step C: MRV ordering (fewest valid candidates first)
  candidatesPerSubject.sort((a, b) => a.units.length - b.units.length);

  // Step D: Backtrack with early pruning; collect up to internal search cap then rank
  const searchCollectCap = Math.max(maxResults * 3, 600);
  const rawResults: ScoredCombination[] = [];
  let totalFound = 0;
  let truncated = false;

  const pickedGroups: CourseGroup[] = [];
  const mainDayCounts = new Map<number, number>();

  function addMainDays(days: number[]): void {
    for (const d of days) {
      mainDayCounts.set(d, (mainDayCounts.get(d) ?? 0) + 1);
    }
  }

  function removeMainDays(days: number[]): void {
    for (const d of days) {
      const prev = mainDayCounts.get(d) ?? 0;
      if (prev <= 1) mainDayCounts.delete(d);
      else mainDayCounts.set(d, prev - 1);
    }
  }

  function backtrack(depth: number): void {
    if (rawResults.length >= searchCollectCap) {
      truncated = true;
      return;
    }

    if (depth === candidatesPerSubject.length) {
      const distinctMainDays = mainDayCounts.size;
      if (options.targetDayCount !== null) {
        if (options.dayCountMode === "exact" && distinctMainDays !== options.targetDayCount) {
          return;
        }
        if (options.dayCountMode === "max" && distinctMainDays > options.targetDayCount) {
          return;
        }
      }

      totalFound += 1;
      const snapshot = [...pickedGroups].sort((a, b) => a.ma_mh.localeCompare(b.ma_mh));
      const metrics = computeCombinationMetrics(snapshot);
      rawResults.push({
        id: snapshot.map((g) => g.id).join("|"),
        groups: snapshot,
        ...metrics,
      });
      return;
    }

    const { units } = candidatesPerSubject[depth];
    for (const unit of units) {
      // Conflict check covers ALL slots (main AND practical)
      if (unitHasConflictWith(unit, pickedGroups)) {
        continue;
      }

      const unitMainDays = getMainDaysForUnit(unit);
      addMainDays(unitMainDays);

      // Early pruning when max/exact day cap is already exceeded
      if (options.targetDayCount !== null && mainDayCounts.size > options.targetDayCount) {
        removeMainDays(unitMainDays);
        continue;
      }

      pickedGroups.push(...unit);
      backtrack(depth + 1);
      pickedGroups.length -= unit.length;
      removeMainDays(unitMainDays);

      if (rawResults.length >= searchCollectCap) {
        truncated = true;
        return;
      }
    }
  }

  backtrack(0);

  // Step E: Rank combinations
  rawResults.sort((a, b) => {
    if (a.mainDays.length !== b.mainDays.length) {
      return a.mainDays.length - b.mainDays.length;
    }
    if (a.eveningSlotCount !== b.eveningSlotCount) {
      return a.eveningSlotCount - b.eveningSlotCount;
    }
    if (a.gapCount !== b.gapCount) {
      return a.gapCount - b.gapCount;
    }
    return a.id.localeCompare(b.id);
  });

  const combinations = rawResults.slice(0, maxResults);
  if (rawResults.length > maxResults) {
    truncated = true;
  }

  if (combinations.length === 0) {
    const modeDesc =
      options.targetDayCount !== null
        ? options.dayCountMode === "exact"
          ? `đúng ${options.targetDayCount} ngày/tuần`
          : `tối đa ${options.targetDayCount} ngày/tuần`
        : "các Thứ đã chọn";
    diagnostics.push(
      `Từng môn đều có lớp hợp lệ, nhưng không ghép được tổ hợp nào không trùng lịch (kể cả tiết thực hành) trong giới hạn ${modeDesc}. Hãy thử tăng số ngày, chọn thêm Thứ hoặc bỏ bớt ràng buộc giảng viên.`,
    );
  }

  return {
    combinations,
    totalFound,
    truncated,
    diagnostics,
  };
}
