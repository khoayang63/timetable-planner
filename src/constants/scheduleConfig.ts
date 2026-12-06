export const DAYS_OF_WEEK = [
  { value: 2, label: "Thứ 2", shortLabel: "T2" },
  { value: 3, label: "Thứ 3", shortLabel: "T3" },
  { value: 4, label: "Thứ 4", shortLabel: "T4" },
  { value: 5, label: "Thứ 5", shortLabel: "T5" },
  { value: 6, label: "Thứ 6", shortLabel: "T6" },
  { value: 7, label: "Thứ 7", shortLabel: "T7" },
] as const;

export const SUNDAY_DAY = { value: 8, label: "Chủ nhật", shortLabel: "CN" } as const;

export type PeriodSession = "sang" | "chieu" | "toi";

export interface PeriodMeta {
  period: number;
  label: string;
  timeRange: string;
  session: PeriodSession;
}

export const PERIODS: readonly PeriodMeta[] = [
  { period: 1, label: "Tiết 1", timeRange: "07:00-07:50", session: "sang" },
  { period: 2, label: "Tiết 2", timeRange: "07:50-08:40", session: "sang" },
  { period: 3, label: "Tiết 3", timeRange: "08:50-09:40", session: "sang" },
  { period: 4, label: "Tiết 4", timeRange: "09:50-10:40", session: "sang" },
  { period: 5, label: "Tiết 5", timeRange: "10:40-11:30", session: "sang" },
  { period: 6, label: "Tiết 6", timeRange: "12:00-12:50", session: "chieu" },
  { period: 7, label: "Tiết 7", timeRange: "13:00-13:50", session: "chieu" },
  { period: 8, label: "Tiết 8", timeRange: "13:50-14:40", session: "chieu" },
  { period: 9, label: "Tiết 9", timeRange: "14:50-15:40", session: "chieu" },
  { period: 10, label: "Tiết 10", timeRange: "15:50-16:40", session: "chieu" },
  { period: 11, label: "Tiết 11", timeRange: "16:40-17:30", session: "chieu" },
  { period: 12, label: "Tiết 12", timeRange: "17:40-18:30", session: "chieu" },
  { period: 13, label: "Tiết 13", timeRange: "18:30-19:20", session: "toi" },
  { period: 14, label: "Tiết 14", timeRange: "19:20-20:10", session: "toi" },
] as const;

export const DAY_COUNT_OPTIONS = [3, 4, 5] as const;

export const UNASSIGNED_LECTURER = "__UNASSIGNED__";
export const UNASSIGNED_LECTURER_LABEL = "Chưa phân công GV";

export const MAX_AUTO_COMBINATIONS = 200;
export const COURSE_TONE_COUNT = 8;
export const EVENING_START_PERIOD = 13;

export const DEFAULT_AUTO_SCHEDULER = {
  targetDayCount: 4 as 3 | 4 | 5 | null,
  dayCountMode: "max" as const,
  allowedDays: [2, 3, 4, 5, 6] as number[],
} as const;

export const STORAGE_KEYS = {
  selectedIds: "tkb_planner_selected_ids_v1",
  theme: "tkb_planner_theme_v1",
  customDataset: "tkb_planner_custom_dataset_v1",
  datasetSourceLabel: "tkb_planner_dataset_label_v1",
  autoSchedulerConfig: "tkb_planner_auto_config_v1",
} as const;

export function formatDayLabel(thu: number, short = false): string {
  if (thu === SUNDAY_DAY.value) {
    return short ? SUNDAY_DAY.shortLabel : SUNDAY_DAY.label;
  }
  const found = DAYS_OF_WEEK.find((d) => d.value === thu);
  if (found) {
    return short ? found.shortLabel : found.label;
  }
  return short ? `T${thu}` : `Thứ ${thu}`;
}
