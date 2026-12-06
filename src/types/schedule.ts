export interface RawScheduleSlot {
  thu: number;
  tiet_bat_dau: number;
  tiet_ket_thuc: number;
  tiet: string;
  gv: string | null;
  ngay_bat_dau: string;
  ngay_ket_thuc: string;
}

export interface ScheduleSlot extends RawScheduleSlot {
  isPractical: boolean;
}

export interface CourseGroup {
  id: string;
  ma_mh: string;
  ten_mon_hoc: string;
  nhom: string;
  to: string;
  so_tc: number;
  lop: string;
  so_luong: number;
  con_lai: number;
  phong: string;
  co_so: string;
  lecturers: string[];
  thoi_khoa_bieu: ScheduleSlot[];
}

export interface ConflictOverlap {
  thu: number;
  tietStart: number;
  tietEnd: number;
  overlapDates: string[];
  slotA: ScheduleSlot;
  slotB: ScheduleSlot;
}

export interface ConflictDetail {
  courseA: CourseGroup;
  courseB: CourseGroup;
  overlaps: ConflictOverlap[];
}

export type DayCountMode = "max" | "exact";

export interface AutoScheduleOptions {
  subjectCodes: string[];
  allowedDays: number[];
  targetDayCount: 3 | 4 | 5 | null;
  dayCountMode: DayCountMode;
  lecturersBySubject: Record<string, string[]>;
  maxResults?: number;
}

export interface ScoredCombination {
  id: string;
  groups: CourseGroup[];
  mainDays: number[];
  allDays: number[];
  eveningSlotCount: number;
  gapCount: number;
  totalCredits: number;
}

export interface AutoScheduleResult {
  combinations: ScoredCombination[];
  totalFound: number;
  truncated: boolean;
  diagnostics: string[];
}

export interface SemesterWeek {
  weekIndex: number;
  monday: string;
  sunday: string;
  label: string;
}
