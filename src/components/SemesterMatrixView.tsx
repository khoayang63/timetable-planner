import { useMemo, useState } from "react";
import { AlertTriangle, MousePointerClick, X } from "lucide-react";
import {
  COURSE_TONE_COUNT,
  DAYS_OF_WEEK,
  PERIODS,
  SUNDAY_DAY,
  formatDayLabel,
} from "../constants/scheduleConfig";
import { cn } from "../lib/cn";
import type { CourseGroup, SemesterWeek } from "../types/schedule";
import { formatLecturerName } from "../utils/autoScheduler";
import { formatIsoToShortVn } from "../utils/conflict";
import {
  buildSemesterMatrixLookup,
  getIsoDateForWeekDay,
  groupWeeksByMonth,
  splitWeeksIntoBands,
  type MatrixCellData,
} from "../utils/semesterMatrix";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";

export interface SemesterMatrixViewProps {
  courses: CourseGroup[];
  allCourseCodes: string[];
  semesterWeeks: SemesterWeek[];
  onJumpToWeek: (weekIndexZeroBased: number) => void;
}

function formatFullVnDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

export function SemesterMatrixView({
  courses,
  allCourseCodes,
  semesterWeeks,
  onJumpToWeek,
}: SemesterMatrixViewProps) {
  const [hoveredCell, setHoveredCell] = useState<MatrixCellData | null>(null);
  const [pinnedCell, setPinnedCell] = useState<MatrixCellData | null>(null);
  const [colorMode, setColorMode] = useState<"subject" | "status">("subject");
  const [highlightedSubject, setHighlightedSubject] = useState<string | null>(null);

  const toneBySubject = useMemo(() => {
    const map = new Map<string, number>();
    allCourseCodes.forEach((code, idx) => {
      map.set(code, idx % COURSE_TONE_COUNT);
    });
    return map;
  }, [allCourseCodes]);

  const activeSubjects = useMemo(() => {
    const map = new Map<string, { code: string; name: string; toneIndex: number }>();
    for (const c of courses) {
      if (!map.has(c.ma_mh)) {
        map.set(c.ma_mh, {
          code: c.ma_mh,
          name: c.ten_mon_hoc,
          toneIndex: toneBySubject.get(c.ma_mh) ?? 0,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
  }, [courses, toneBySubject]);

  const hasSunday = useMemo(
    () =>
      courses.some((c) =>
        c.thoi_khoa_bieu.some((s) => s.thu === SUNDAY_DAY.value),
      ),
    [courses],
  );

  const dayColumns = useMemo(
    () => (hasSunday ? [...DAYS_OF_WEEK, SUNDAY_DAY] : [...DAYS_OF_WEEK]),
    [hasSunday],
  );

  const hasPeriod6 = useMemo(
    () =>
      courses.some((c) =>
        c.thoi_khoa_bieu.some((s) => s.tiet_bat_dau <= 6 && s.tiet_ket_thuc >= 6),
      ),
    [courses],
  );

  const visiblePeriods = useMemo(
    () => PERIODS.filter((p) => p.period !== 6 || hasPeriod6),
    [hasPeriod6],
  );

  const lookup = useMemo(
    () => buildSemesterMatrixLookup(courses, semesterWeeks),
    [courses, semesterWeeks],
  );

  const bands = useMemo(
    () => splitWeeksIntoBands(semesterWeeks, 10),
    [semesterWeeks],
  );

  const activeCell = pinnedCell ?? hoveredCell;

  if (semesterWeeks.length === 0) {
    return (
      <div className="p-6 text-center text-micro text-muted-foreground">
        Chưa có dữ liệu tuần học để hiển thị ma trận cả kỳ.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 p-3">
      {/* Legend & Color Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-nano text-muted-foreground">
        <div className="flex flex-wrap items-center gap-2">
          {colorMode === "subject" && activeSubjects.length > 0 ? (
            <>
              {activeSubjects.map((sub) => {
                const isFocused = highlightedSubject === sub.code;
                return (
                  <button
                    key={sub.code}
                    type="button"
                    onMouseEnter={() => setHighlightedSubject(sub.code)}
                    onMouseLeave={() => setHighlightedSubject(null)}
                    onClick={() =>
                      setHighlightedSubject((prev) =>
                        prev === sub.code ? null : sub.code,
                      )
                    }
                    title={`${sub.code} — ${sub.name} (di chuột/bấm để làm nổi bật môn này)`}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-1.5 py-0.5 text-nano font-mono transition-colors",
                      isFocused
                        ? "border-foreground bg-accent text-foreground"
                        : "border-border bg-card text-foreground hover:bg-accent/60",
                    )}
                  >
                    <span
                      className={cn(
                        "h-2.5 w-2.5 shrink-0 rounded-xs",
                        `course-dot-${sub.toneIndex}`,
                      )}
                    />
                    <span>{sub.code}</span>
                  </button>
                );
              })}
              <span className="inline-flex items-center gap-1.5 pl-1">
                <span className="matrix-cell matrix-cell-conflict inline-flex items-center justify-center rounded-sm font-mono font-bold">
                  !
                </span>
                <span>Trùng lịch</span>
              </span>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="matrix-cell matrix-cell-ok inline-flex items-center justify-center rounded-sm font-mono font-bold">
                  v
                </span>
                <span>Tiết chính</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="matrix-cell matrix-cell-practical inline-flex items-center justify-center rounded-sm font-mono font-bold">
                  P
                </span>
                <span>Thực hành</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="matrix-cell matrix-cell-conflict inline-flex items-center justify-center rounded-sm font-mono font-bold">
                  !
                </span>
                <span>Trùng lịch</span>
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-border bg-muted p-0.5">
            <button
              type="button"
              onClick={() => setColorMode("subject")}
              className={cn(
                "rounded-sm px-2 py-0.5 text-nano font-medium transition-colors cursor-pointer",
                colorMode === "subject"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Màu theo môn
            </button>
            <button
              type="button"
              onClick={() => {
                setColorMode("status");
                setHighlightedSubject(null);
              }}
              className={cn(
                "rounded-sm px-2 py-0.5 text-nano font-medium transition-colors cursor-pointer",
                colorMode === "status"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              1 màu
            </button>
          </div>
          <span className="inline-flex items-center gap-1">
            <MousePointerClick className="h-3.5 w-3.5" />
            Bấm <span className="font-mono">W1, W2...</span> để mở tuần đó.
          </span>
        </div>
      </div>

      {/* Interactive Inspector Bar */}
      <div
        className={cn(
          "matrix-inspector-bar flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-micro",
          activeCell?.isConflict
            ? "conflict-banner-surface"
            : "border-border bg-muted/50",
        )}
      >
        {activeCell ? (
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <Badge variant={activeCell.isConflict ? "error" : "mono"}>
              {activeCell.isConflict ? <AlertTriangle className="h-3 w-3" /> : null}
              {formatDayLabel(activeCell.thu)}, {formatFullVnDate(activeCell.isoDate)} • Tuần{" "}
              {activeCell.weekIndex} • Tiết {activeCell.period}
            </Badge>

            <div className="flex flex-wrap items-center gap-2">
              {activeCell.entries.map((entry, idx) => {
                const lec = entry.slot.gv
                  ? formatLecturerName(entry.slot.gv)
                  : "Chưa có GV";
                const toneIdx = toneBySubject.get(entry.course.ma_mh) ?? 0;
                return (
                  <span
                    key={`${entry.course.id}_${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-card px-2 py-0.5 text-micro text-foreground"
                  >
                    <span
                      className={cn(
                        "h-2.5 w-2.5 shrink-0 rounded-xs",
                        `course-dot-${toneIdx}`,
                      )}
                    />
                    <span className="font-mono font-semibold">
                      {entry.course.ma_mh} N{entry.course.nhom}
                      {entry.course.to !== "-" ? `·T${entry.course.to}` : ""}
                    </span>
                    <span className="text-muted-foreground">({entry.course.ten_mon_hoc})</span>
                    <span className="font-mono text-nano text-muted-foreground">
                      • {lec} • {entry.course.phong}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        ) : (
          <span className="text-micro text-muted-foreground">
            Di chuột qua các ô màu (hoặc mã môn ở trên) để soi lịch từng môn, giảng viên và ngày học cụ thể.
          </span>
        )}

        {pinnedCell ? (
          <Button variant="ghost" size="sm" onClick={() => setPinnedCell(null)}>
            <X className="h-3.5 w-3.5" />
            Bỏ ghim
          </Button>
        ) : null}
      </div>

      {/* Horizontal Week Bands */}
      <div className="flex flex-col gap-4">
        {bands.map((bandWeeks, bandIdx) => {
          const monthSpans = groupWeeksByMonth(bandWeeks);
          return (
            <div
              key={bandIdx}
              className="overflow-x-auto rounded-md border border-border bg-card"
            >
              <table className="matrix-table w-full text-left">
                <thead>
                  {/* Row 1: Month headers */}
                  <tr className="matrix-header-month border-b border-border text-nano font-semibold">
                    <th
                      rowSpan={3}
                      className="matrix-period-col border-r border-border bg-muted px-1 py-1 text-center font-mono text-micro text-muted-foreground"
                    >
                      Tiết
                    </th>
                    {monthSpans.map((span) => (
                      <th
                        key={span.key}
                        colSpan={span.weekCount * dayColumns.length}
                        className="matrix-week-divider border-b border-border px-2 py-1 text-center font-sans text-micro last:border-r-0"
                      >
                        {span.label}
                      </th>
                    ))}
                  </tr>

                  {/* Row 2: Week headers */}
                  <tr className="border-b border-border bg-muted/60 text-nano font-mono text-muted-foreground">
                    {bandWeeks.map((w) => (
                      <th
                        key={w.weekIndex}
                        colSpan={dayColumns.length}
                        className="matrix-week-divider p-0 text-center last:border-r-0"
                      >
                        <button
                          type="button"
                          onClick={() => onJumpToWeek(w.weekIndex - 1)}
                          title={`Mở xem chi tiết ${w.label}`}
                          className="w-full cursor-pointer px-1 py-0.5 text-center font-mono text-nano font-medium text-foreground transition-colors hover:bg-accent"
                        >
                          W{w.weekIndex} ({formatIsoToShortVn(w.monday)})
                        </button>
                      </th>
                    ))}
                  </tr>

                  {/* Row 3: Day-of-week numbers */}
                  <tr className="matrix-header-days border-b border-border font-mono text-nano font-semibold">
                    {bandWeeks.map((w) =>
                      dayColumns.map((day, dIdx) => {
                        const isLastDayOfWeek = dIdx === dayColumns.length - 1;
                        return (
                          <th
                            key={`${w.weekIndex}_${day.value}`}
                            className={cn(
                              "matrix-cell border-r border-border/30 font-mono",
                              isLastDayOfWeek && "matrix-week-divider",
                            )}
                          >
                            {day.value === SUNDAY_DAY.value ? "CN" : day.value}
                          </th>
                        );
                      }),
                    )}
                  </tr>
                </thead>

                <tbody>
                  {visiblePeriods.map((p) => {
                    const isSessionDivider = p.period === 7 || p.period === 13;
                    return (
                      <tr
                        key={p.period}
                        className={cn(
                          "border-b border-border last:border-b-0",
                          isSessionDivider && "matrix-session-divider",
                        )}
                      >
                        <td className="matrix-period-col border-r border-border bg-muted/40 px-1 py-0.5 text-center font-mono text-nano font-semibold text-muted-foreground">
                          T{p.period}
                        </td>

                        {bandWeeks.map((w) =>
                          dayColumns.map((day, dIdx) => {
                            const isLastDayOfWeek = dIdx === dayColumns.length - 1;
                            const isoDate = getIsoDateForWeekDay(w.monday, day.value);
                            const cellKey = `${isoDate}|${p.period}`;
                            const cell = lookup.get(cellKey);
                            const isPinned =
                              pinnedCell?.isoDate === isoDate &&
                              pinnedCell?.period === p.period;

                            let cellStateClass = "";
                            if (cell) {
                              if (cell.isConflict) {
                                cellStateClass =
                                  "matrix-cell-conflict font-bold cursor-pointer";
                              } else if (colorMode === "subject") {
                                const subjectCode = cell.entries[0].course.ma_mh;
                                const toneIdx = toneBySubject.get(subjectCode) ?? 0;
                                cellStateClass = `matrix-cell-tone-${toneIdx} font-bold cursor-pointer`;
                              } else if (cell.hasPracticalOnly) {
                                cellStateClass =
                                  "matrix-cell-practical font-bold cursor-pointer";
                              } else {
                                cellStateClass = "matrix-cell-ok font-bold cursor-pointer";
                              }
                            }

                            const isDimmed =
                              Boolean(highlightedSubject) &&
                              Boolean(cell) &&
                              !cell!.entries.some(
                                (e) => e.course.ma_mh === highlightedSubject,
                              );

                            const symbol = cell
                              ? cell.isConflict
                                ? "!"
                                : cell.hasPracticalOnly
                                  ? "P"
                                  : "v"
                              : "";

                            return (
                              <td
                                key={`${w.weekIndex}_${day.value}_${p.period}`}
                                onMouseEnter={() => {
                                  if (cell) setHoveredCell(cell);
                                }}
                                onMouseLeave={() => {
                                  if (cell) setHoveredCell(null);
                                }}
                                onClick={() => {
                                  if (!cell) return;
                                  setPinnedCell((prev) =>
                                    prev?.isoDate === cell.isoDate &&
                                    prev?.period === cell.period
                                      ? null
                                      : cell,
                                  );
                                }}
                                className={cn(
                                  "matrix-cell border-r border-border/60 font-mono select-none transition-opacity",
                                  isLastDayOfWeek && "matrix-week-divider",
                                  cellStateClass,
                                  isDimmed && "matrix-cell-dimmed",
                                  isPinned && "matrix-cell-selected",
                                )}
                              >
                                {symbol}
                              </td>
                            );
                          }),
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </div>
  );
}
