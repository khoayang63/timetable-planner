import { useMemo, useState } from "react";
import { AlertTriangle, Calendar, Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  COURSE_TONE_COUNT,
  DAYS_OF_WEEK,
  PERIODS,
  SUNDAY_DAY,
} from "../constants/scheduleConfig";
import { cn } from "../lib/cn";
import type { ConflictDetail, CourseGroup, ScheduleSlot } from "../types/schedule";
import { formatLecturerName } from "../utils/autoScheduler";
import {
  formatIsoToShortVn,
  getAllSemesterWeeks,
  isSlotActiveInWeek,
} from "../utils/conflict";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/Card";
import { SemesterMatrixView } from "./SemesterMatrixView";

export interface TimetableGridProps {
  courses: CourseGroup[];
  allDatasetCourses: CourseGroup[];
  allCourseCodes: string[];
  conflicts: ConflictDetail[];
  isPreview?: boolean;
  previewLabel?: string;
  onApplyPreview?: () => void;
  onCancelPreview?: () => void;
}

interface PlacedBlock {
  key: string;
  course: CourseGroup;
  thu: number;
  tietStart: number;
  tietEnd: number;
  isPractical: boolean;
  lecturers: string[];
  dateRanges: string[];
  toneIndex: number;
  hasConflict: boolean;
  conflictWithLabels: string[];
}

function slotIdentity(courseId: string, slot: ScheduleSlot): string {
  return `${courseId}|${slot.thu}|${slot.tiet_bat_dau}|${slot.tiet_ket_thuc}|${slot.ngay_bat_dau}|${slot.ngay_ket_thuc}`;
}

function formatSlotDateRange(slot: ScheduleSlot): string {
  return slot.ngay_bat_dau === slot.ngay_ket_thuc
    ? formatIsoToShortVn(slot.ngay_bat_dau)
    : `${formatIsoToShortVn(slot.ngay_bat_dau)}-${formatIsoToShortVn(slot.ngay_ket_thuc)}`;
}

export function TimetableGrid({
  courses,
  allDatasetCourses,
  allCourseCodes,
  conflicts,
  isPreview = false,
  previewLabel,
  onApplyPreview,
  onCancelPreview,
}: TimetableGridProps) {
  const [viewMode, setViewMode] = useState<"matrix" | "semester" | "week">("matrix");
  const [selectedWeekIndex, setSelectedWeekIndex] = useState(0);

  const semesterWeeks = useMemo(
    () => getAllSemesterWeeks(allDatasetCourses.length > 0 ? allDatasetCourses : courses),
    [allDatasetCourses, courses],
  );
  const safeWeekIndex = Math.min(selectedWeekIndex, Math.max(0, semesterWeeks.length - 1));
  const activeWeek = semesterWeeks[safeWeekIndex];

  const hasSunday = useMemo(
    () =>
      courses.some((c) =>
        c.thoi_khoa_bieu.some((s) => s.thu === SUNDAY_DAY.value),
      ),
    [courses],
  );

  const columns = useMemo(
    () => (hasSunday ? [...DAYS_OF_WEEK, SUNDAY_DAY] : [...DAYS_OF_WEEK]),
    [hasSunday],
  );

  const toneBySubject = useMemo(() => {
    const map = new Map<string, number>();
    allCourseCodes.forEach((code, idx) => {
      map.set(code, idx % COURSE_TONE_COUNT);
    });
    return map;
  }, [allCourseCodes]);

  const conflictSlotMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    const addLabel = (key: string, label: string) => {
      const set = map.get(key);
      if (set) set.add(label);
      else map.set(key, new Set([label]));
    };

    for (const c of conflicts) {
      for (const o of c.overlaps) {
        addLabel(
          slotIdentity(c.courseA.id, o.slotA),
          `${c.courseB.ma_mh} N${c.courseB.nhom}`,
        );
        addLabel(
          slotIdentity(c.courseB.id, o.slotB),
          `${c.courseA.ma_mh} N${c.courseA.nhom}`,
        );
      }
    }
    return map;
  }, [conflicts]);

  // Merge date-split slots of the SAME course at the same (thu, tietStart, tietEnd, isPractical)
  // into a single clean block (e.g. before-Tet and after-Tet slots of INT1405 N01).
  const placedByDay = useMemo(() => {
    const map = new Map<number, PlacedBlock[]>();
    for (const col of columns) {
      map.set(col.value, []);
    }

    const blockIndex = new Map<string, PlacedBlock>();

    for (const course of courses) {
      const toneIndex = toneBySubject.get(course.ma_mh) ?? 0;
      for (const slot of course.thoi_khoa_bieu) {
        if (viewMode === "week" && activeWeek && !isSlotActiveInWeek(slot, activeWeek)) {
          continue;
        }
        const dayList = map.get(slot.thu);
        if (!dayList) continue;

        const conflictPeers = conflictSlotMap.get(slotIdentity(course.id, slot));
        const hasSlotConflict = Boolean(conflictPeers && conflictPeers.size > 0);
        const dateRange = formatSlotDateRange(slot);
        const mergeKey = `${course.id}|${slot.thu}|${slot.tiet_bat_dau}|${slot.tiet_ket_thuc}|${slot.isPractical ? "P" : "M"}`;

        const existing = blockIndex.get(mergeKey);
        if (existing) {
          if (!existing.dateRanges.includes(dateRange)) {
            existing.dateRanges.push(dateRange);
          }
          if (slot.gv && !existing.lecturers.includes(slot.gv)) {
            existing.lecturers.push(slot.gv);
          }
          if (hasSlotConflict) {
            existing.hasConflict = true;
            for (const label of conflictPeers ?? []) {
              if (!existing.conflictWithLabels.includes(label)) {
                existing.conflictWithLabels.push(label);
              }
            }
          }
        } else {
          const block: PlacedBlock = {
            key: mergeKey,
            course,
            thu: slot.thu,
            tietStart: slot.tiet_bat_dau,
            tietEnd: slot.tiet_ket_thuc,
            isPractical: slot.isPractical,
            lecturers: slot.gv ? [slot.gv] : [],
            dateRanges: [dateRange],
            toneIndex,
            hasConflict: hasSlotConflict,
            conflictWithLabels: conflictPeers ? Array.from(conflictPeers) : [],
          };
          blockIndex.set(mergeKey, block);
          dayList.push(block);
        }
      }
    }

    return map;
  }, [courses, columns, toneBySubject, viewMode, activeWeek, conflictSlotMap]);

  // Determine per day whether rowSpan can be safely used (only if no partial overlaps exist on that day)
  const canUseRowSpanByDay = useMemo(() => {
    const result = new Map<number, boolean>();
    for (const [thu, items] of placedByDay.entries()) {
      let partialOverlap = false;
      for (let i = 0; i < items.length; i += 1) {
        for (let j = i + 1; j < items.length; j += 1) {
          const a = items[i];
          const b = items[j];
          const overlaps = a.tietStart <= b.tietEnd && b.tietStart <= a.tietEnd;
          const exactSame = a.tietStart === b.tietStart && a.tietEnd === b.tietEnd;
          if (overlaps && !exactSame) {
            partialOverlap = true;
            break;
          }
        }
        if (partialOverlap) break;
      }
      result.set(thu, !partialOverlap);
    }
    return result;
  }, [placedByDay]);

  const hasPeriod6Slots = useMemo(
    () =>
      courses.some((c) =>
        c.thoi_khoa_bieu.some((s) => s.tiet_bat_dau <= 6 && s.tiet_ket_thuc >= 6),
      ),
    [courses],
  );

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <CardTitle>Thời khóa biểu</CardTitle>
          {courses.length > 0 ? (
            <Badge variant="mono">{courses.length} lớp</Badge>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-border bg-muted p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("matrix")}
              disabled={semesterWeeks.length === 0}
              className={cn(
                "rounded-sm px-2.5 py-1 text-micro font-medium transition-colors cursor-pointer disabled:opacity-50",
                viewMode === "matrix"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Lịch cả kỳ (Tháng)
            </button>
            <button
              type="button"
              onClick={() => setViewMode("semester")}
              className={cn(
                "rounded-sm px-2.5 py-1 text-micro font-medium transition-colors cursor-pointer",
                viewMode === "semester"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Tổng quan tuần
            </button>
            <button
              type="button"
              onClick={() => setViewMode("week")}
              disabled={semesterWeeks.length === 0}
              className={cn(
                "rounded-sm px-2.5 py-1 text-micro font-medium transition-colors cursor-pointer disabled:opacity-50",
                viewMode === "week"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Theo tuần
            </button>
          </div>

          {viewMode === "week" && semesterWeeks.length > 0 ? (
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                aria-label="Tuần trước"
                disabled={safeWeekIndex <= 0}
                onClick={() => setSelectedWeekIndex((w) => Math.max(0, w - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <select
                aria-label="Chọn tuần học"
                value={safeWeekIndex}
                onChange={(e) => setSelectedWeekIndex(Number(e.target.value))}
                className="h-8 rounded-md border border-input bg-background px-2 text-micro font-mono text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {semesterWeeks.map((w, idx) => (
                  <option key={w.weekIndex} value={idx}>
                    {w.label}
                  </option>
                ))}
              </select>
              <Button
                variant="outline"
                size="icon"
                aria-label="Tuần sau"
                disabled={safeWeekIndex >= semesterWeeks.length - 1}
                onClick={() =>
                  setSelectedWeekIndex((w) => Math.min(semesterWeeks.length - 1, w + 1))
                }
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          ) : null}
        </div>
      </CardHeader>

      {isPreview ? (
        <div className="preview-banner-surface flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2">
          <div className="flex items-center gap-2 text-compact">
            <Badge variant="info">Xem trước</Badge>
            <span className="font-medium text-foreground">
              {previewLabel ?? "Đang xem trước tổ hợp từ Auto Scheduler"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {onCancelPreview ? (
              <Button variant="outline" size="sm" onClick={onCancelPreview}>
                <X className="h-3.5 w-3.5" />
                Đóng xem trước
              </Button>
            ) : null}
            {onApplyPreview ? (
              <Button variant="primary" size="sm" onClick={onApplyPreview}>
                <Check className="h-3.5 w-3.5" />
                Áp dụng phương án này
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <CardContent className="p-0">
        {viewMode === "matrix" ? (
          <SemesterMatrixView
            courses={courses}
            allCourseCodes={allCourseCodes}
            semesterWeeks={semesterWeeks}
            onJumpToWeek={(weekIdx) => {
              setSelectedWeekIndex(weekIdx);
              setViewMode("week");
            }}
          />
        ) : (
        <div className="overflow-x-auto">
          <table className="timetable-grid-table w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-muted/60">
                <th className="timetable-period-col border-r border-border px-2 py-2 text-micro font-semibold uppercase tracking-eyebrow text-muted-foreground">
                  Tiết
                </th>
                {columns.map((col) => (
                  <th
                    key={col.value}
                    className="border-r border-border px-2 py-2 text-center text-compact font-semibold text-foreground last:border-r-0"
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERIODS.map((p) => {
                const isPeriod6Empty = p.period === 6 && !hasPeriod6Slots;
                const isSessionBoundary = p.period === 7 || p.period === 13;

                if (isPeriod6Empty) {
                  return (
                    <tr
                      key={p.period}
                      className="border-b border-border bg-muted/35"
                    >
                      <td className="border-r border-border px-2 py-1 text-nano font-mono text-muted-foreground">
                        Nghỉ trưa
                      </td>
                      <td
                        colSpan={columns.length}
                        className="px-2 py-1 text-center text-nano text-muted-foreground"
                      >
                        Nghỉ trưa ({p.timeRange})
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr
                    key={p.period}
                    className={cn(
                      "border-b border-border last:border-b-0",
                      isSessionBoundary && "border-t-2 border-t-border",
                    )}
                  >
                    <td className="timetable-slot-cell border-r border-border bg-muted/25 px-2 py-1 align-top">
                      <div className="flex flex-col">
                        <span className="text-micro font-mono font-semibold text-foreground">
                          T{p.period}
                        </span>
                        <span className="text-nano font-mono text-muted-foreground">
                          {p.timeRange}
                        </span>
                      </div>
                    </td>

                    {columns.map((col) => {
                      const dayItems = placedByDay.get(col.value) ?? [];
                      const useRowSpan = canUseRowSpanByDay.get(col.value) ?? false;

                      if (useRowSpan) {
                        const coveredByEarlier = dayItems.some(
                          (item) =>
                            item.tietStart < p.period && item.tietEnd >= p.period,
                        );
                        if (coveredByEarlier) {
                          return null;
                        }

                        const startingHere = dayItems.filter(
                          (item) => item.tietStart === p.period,
                        );

                        if (startingHere.length === 0) {
                          return (
                            <td
                              key={col.value}
                              className="timetable-slot-cell border-r border-border p-1 align-top last:border-r-0"
                            />
                          );
                        }

                        const span =
                          startingHere[0].tietEnd - startingHere[0].tietStart + 1;
                        const distinctCourses = new Set(
                          startingHere.map((item) => item.course.id),
                        );
                        const isAlternatingShared =
                          distinctCourses.size > 1 &&
                          startingHere.every((item) => !item.hasConflict);

                        return (
                          <td
                            key={col.value}
                            rowSpan={span}
                            className="overflow-hidden border-r border-border p-1 align-top last:border-r-0"
                          >
                            <div className="flex h-full min-w-0 flex-col gap-1">
                              {startingHere.map((item) => (
                                <SlotCard
                                  key={item.key}
                                  item={item}
                                  isPreview={isPreview}
                                  isAlternatingShared={isAlternatingShared}
                                  compact={startingHere.length > 1}
                                />
                              ))}
                            </div>
                          </td>
                        );
                      }

                      // Fallback when partial overlaps exist on this day: render cell per period
                      const activeInPeriod = dayItems.filter(
                        (item) =>
                          item.tietStart <= p.period && item.tietEnd >= p.period,
                      );

                      return (
                        <td
                          key={col.value}
                          className="timetable-slot-cell overflow-hidden border-r border-border p-1 align-top last:border-r-0"
                        >
                          {activeInPeriod.length > 0 ? (
                            <div className="flex min-w-0 flex-col gap-1">
                              {activeInPeriod.map((item) => (
                                <SlotCard
                                  key={`${item.key}_${p.period}`}
                                  item={item}
                                  isPreview={isPreview}
                                  isAlternatingShared={false}
                                  compact={true}
                                />
                              ))}
                            </div>
                          ) : null}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </CardContent>
    </Card>
  );
}

function SlotCard({
  item,
  isPreview,
  isAlternatingShared,
  compact,
}: {
  item: PlacedBlock;
  isPreview: boolean;
  isAlternatingShared: boolean;
  compact: boolean;
}) {
  const {
    course,
    tietStart,
    tietEnd,
    isPractical,
    lecturers,
    dateRanges,
    toneIndex,
    hasConflict,
    conflictWithLabels,
  } = item;
  const toneClass = hasConflict ? "course-conflict" : `course-tone-${toneIndex}`;
  const lecturerLabel = lecturers.map(formatLecturerName).join(", ");
  const dateLabel = dateRanges.join(", ");

  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-col justify-between gap-0.5 overflow-hidden rounded-md border px-2 py-1.5 text-micro",
        toneClass,
        isPreview && !hasConflict && "course-preview",
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="truncate font-mono font-semibold leading-tight">
            {course.ma_mh}{" "}
            <span className={cn(!hasConflict && "course-tone-accent")}>
              N{course.nhom}
              {course.to !== "-" ? `·T${course.to}` : ""}
            </span>
          </span>
          <div className="flex shrink-0 items-center gap-1">
            {isPractical ? (
              <span className="rounded-sm border border-border bg-card/80 px-1 text-nano font-mono">
                TH
              </span>
            ) : null}
            {hasConflict ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-status-error" />
            ) : null}
          </div>
        </div>

        <span
          className={cn(
            "font-medium leading-snug text-foreground",
            compact ? "line-clamp-1 text-nano" : "line-clamp-2 text-micro",
          )}
        >
          {course.ten_mon_hoc}
        </span>
      </div>

      <div className="flex min-w-0 flex-col gap-0.5 text-nano font-mono text-muted-foreground">
        <span className="truncate">
          {course.phong}
          {lecturerLabel ? ` • ${lecturerLabel}` : ""}
        </span>
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="break-words">
            T{tietStart}→{tietEnd} ({dateLabel})
          </span>
          {isAlternatingShared ? (
            <span className="rounded-sm bg-card/80 px-1 text-nano text-foreground">
              Luân phiên
            </span>
          ) : null}
        </div>
        {hasConflict ? (
          <span className="font-sans font-medium text-status-error">
            Trùng {conflictWithLabels.join(", ")}
          </span>
        ) : null}
      </div>
    </div>
  );
}
