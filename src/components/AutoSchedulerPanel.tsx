import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Sparkles,
  Wand2,
} from "lucide-react";
import {
  DAY_COUNT_OPTIONS,
  DAYS_OF_WEEK,
  DEFAULT_AUTO_SCHEDULER,
  STORAGE_KEYS,
  SUNDAY_DAY,
  formatDayLabel,
} from "../constants/scheduleConfig";
import { cn } from "../lib/cn";
import type {
  AutoScheduleResult,
  CourseGroup,
  DayCountMode,
  ScoredCombination,
} from "../types/schedule";
import {
  formatLecturerName,
  generateSchedules,
  getSubjectLecturers,
} from "../utils/autoScheduler";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./ui/Card";
import { EmptyState } from "./ui/EmptyState";

export interface AutoSchedulerPanelProps {
  groups: CourseGroup[];
  activePreviewId: string | null;
  onPreviewCombination: (combo: ScoredCombination | null, index: number) => void;
  onApplyCombination: (combo: ScoredCombination) => void;
}

interface PersistedAutoConfig {
  datasetSignature: string;
  selectedSubjects: string[];
  lecturersBySubject: Record<string, string[]>;
  targetDayCount: 3 | 4 | 5 | null;
  dayCountMode: DayCountMode;
  allowedDays: number[];
}

function isValidTargetDayCount(val: unknown): val is 3 | 4 | 5 | null {
  return val === null || val === 3 || val === 4 || val === 5;
}

function loadSavedAutoConfig(
  datasetSignature: string,
  allSubjectCodes: string[],
  groups: CourseGroup[],
): Omit<PersistedAutoConfig, "datasetSignature"> {
  const defaults: Omit<PersistedAutoConfig, "datasetSignature"> = {
    selectedSubjects: [...allSubjectCodes],
    lecturersBySubject: {},
    targetDayCount: DEFAULT_AUTO_SCHEDULER.targetDayCount,
    dayCountMode: DEFAULT_AUTO_SCHEDULER.dayCountMode,
    allowedDays: [...DEFAULT_AUTO_SCHEDULER.allowedDays],
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEYS.autoSchedulerConfig);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedAutoConfig>;

    const targetDayCount = isValidTargetDayCount(parsed.targetDayCount)
      ? parsed.targetDayCount
      : defaults.targetDayCount;
    const dayCountMode: DayCountMode =
      parsed.dayCountMode === "exact" || parsed.dayCountMode === "max"
        ? parsed.dayCountMode
        : defaults.dayCountMode;
    const allowedDays =
      Array.isArray(parsed.allowedDays) &&
      parsed.allowedDays.every((d) => typeof d === "number" && d >= 2 && d <= 8)
        ? Array.from(new Set(parsed.allowedDays)).sort((a, b) => a - b)
        : defaults.allowedDays;

    if (parsed.datasetSignature !== datasetSignature) {
      return {
        selectedSubjects: [...allSubjectCodes],
        lecturersBySubject: {},
        targetDayCount,
        dayCountMode,
        allowedDays,
      };
    }

    const validSubjectSet = new Set(allSubjectCodes);
    const selectedSubjects = Array.isArray(parsed.selectedSubjects)
      ? parsed.selectedSubjects.filter(
          (c): c is string => typeof c === "string" && validSubjectSet.has(c),
        )
      : [...allSubjectCodes];

    const lecturersBySubject: Record<string, string[]> = {};
    if (parsed.lecturersBySubject && typeof parsed.lecturersBySubject === "object") {
      for (const code of allSubjectCodes) {
        const savedLecs = parsed.lecturersBySubject[code];
        if (!Array.isArray(savedLecs)) continue;
        const validLecs = new Set(
          getSubjectLecturers(groups, code).map((opt) => opt.key),
        );
        const filtered = savedLecs.filter(
          (l): l is string => typeof l === "string" && validLecs.has(l),
        );
        if (filtered.length > 0) {
          lecturersBySubject[code] = filtered;
        }
      }
    }

    return {
      selectedSubjects,
      lecturersBySubject,
      targetDayCount,
      dayCountMode,
      allowedDays,
    };
  } catch {
    return defaults;
  }
}

export function AutoSchedulerPanel({
  groups,
  activePreviewId,
  onPreviewCombination,
  onApplyCombination,
}: AutoSchedulerPanelProps) {
  const subjects = useMemo(() => {
    const map = new Map<string, { code: string; name: string; credits: number }>();
    for (const g of groups) {
      if (!map.has(g.ma_mh)) {
        map.set(g.ma_mh, { code: g.ma_mh, name: g.ten_mon_hoc, credits: g.so_tc });
      }
    }
    return Array.from(map.values());
  }, [groups]);

  const allSubjectCodes = useMemo(() => subjects.map((s) => s.code), [subjects]);
  const datasetSignature = useMemo(
    () => [...allSubjectCodes].sort().join(","),
    [allSubjectCodes],
  );

  const hasSunday = useMemo(
    () => groups.some((g) => g.thoi_khoa_bieu.some((s) => s.thu === SUNDAY_DAY.value)),
    [groups],
  );

  const dayOptions = useMemo(
    () => (hasSunday ? [...DAYS_OF_WEEK, SUNDAY_DAY] : [...DAYS_OF_WEEK]),
    [hasSunday],
  );

  const initialConfig = useMemo(
    () => loadSavedAutoConfig(datasetSignature, allSubjectCodes, groups),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(
    initialConfig.selectedSubjects,
  );
  const [lecturersBySubject, setLecturersBySubject] = useState<Record<string, string[]>>(
    initialConfig.lecturersBySubject,
  );
  const [targetDayCount, setTargetDayCount] = useState<3 | 4 | 5 | null>(
    initialConfig.targetDayCount,
  );
  const [dayCountMode, setDayCountMode] = useState<DayCountMode>(
    initialConfig.dayCountMode,
  );
  const [allowedDays, setAllowedDays] = useState<number[]>(initialConfig.allowedDays);
  const [result, setResult] = useState<AutoScheduleResult | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [panelView, setPanelView] = useState<"config" | "results">("config");

  const prevSignatureRef = useRef<string>(datasetSignature);

  useEffect(() => {
    if (prevSignatureRef.current === datasetSignature) return;
    prevSignatureRef.current = datasetSignature;
    const restored = loadSavedAutoConfig(datasetSignature, allSubjectCodes, groups);
    setSelectedSubjects(restored.selectedSubjects);
    setLecturersBySubject(restored.lecturersBySubject);
    setTargetDayCount(restored.targetDayCount);
    setDayCountMode(restored.dayCountMode);
    setAllowedDays(restored.allowedDays);
    setResult(null);
    setActiveIndex(0);
    setPanelView("config");
  }, [datasetSignature, allSubjectCodes, groups]);

  useEffect(() => {
    if (!datasetSignature) return;
    const payload: PersistedAutoConfig = {
      datasetSignature,
      selectedSubjects,
      lecturersBySubject,
      targetDayCount,
      dayCountMode,
      allowedDays,
    };
    try {
      localStorage.setItem(STORAGE_KEYS.autoSchedulerConfig, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    datasetSignature,
    selectedSubjects,
    lecturersBySubject,
    targetDayCount,
    dayCountMode,
    allowedDays,
  ]);

  const isAtDefault = useMemo(() => {
    const defaultDays = DEFAULT_AUTO_SCHEDULER.allowedDays;
    const sameDays =
      allowedDays.length === defaultDays.length &&
      allowedDays.every((d, idx) => d === defaultDays[idx]);
    const sameSubjects =
      selectedSubjects.length === allSubjectCodes.length &&
      allSubjectCodes.every((c) => selectedSubjects.includes(c));
    const noSpecificLecturers = Object.values(lecturersBySubject).every(
      (list) => list.length === 0,
    );
    return (
      targetDayCount === DEFAULT_AUTO_SCHEDULER.targetDayCount &&
      dayCountMode === DEFAULT_AUTO_SCHEDULER.dayCountMode &&
      sameDays &&
      sameSubjects &&
      noSpecificLecturers
    );
  }, [
    targetDayCount,
    dayCountMode,
    allowedDays,
    selectedSubjects,
    allSubjectCodes,
    lecturersBySubject,
  ]);

  const activeFilterSummary = useMemo(() => {
    const dayCapLabel =
      targetDayCount === null
        ? "Không giới hạn ngày"
        : dayCountMode === "exact"
          ? `Đúng ${targetDayCount} ngày`
          : `Tối đa ${targetDayCount} ngày`;
    const daysLabel = allowedDays.map((d) => formatDayLabel(d, true)).join(", ");
    const filteredLecturerSubjects = selectedSubjects.filter(
      (code) => (lecturersBySubject[code]?.length ?? 0) > 0,
    );
    return {
      dayCapLabel,
      daysLabel,
      subjectCount: selectedSubjects.length,
      filteredLecturerCount: filteredLecturerSubjects.length,
    };
  }, [targetDayCount, dayCountMode, allowedDays, selectedSubjects, lecturersBySubject]);

  const handleResetFilters = () => {
    setTargetDayCount(DEFAULT_AUTO_SCHEDULER.targetDayCount);
    setDayCountMode(DEFAULT_AUTO_SCHEDULER.dayCountMode);
    setAllowedDays([...DEFAULT_AUTO_SCHEDULER.allowedDays]);
    setSelectedSubjects([...allSubjectCodes]);
    setLecturersBySubject({});
    setResult(null);
    setActiveIndex(0);
    setPanelView("config");
    onPreviewCombination(null, 0);
  };

  const toggleSubject = (code: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const toggleLecturer = (subjectCode: string, lecturerKey: string) => {
    setLecturersBySubject((prev) => {
      const current = prev[subjectCode] ?? [];
      const next = current.includes(lecturerKey)
        ? current.filter((l) => l !== lecturerKey)
        : [...current, lecturerKey];
      return { ...prev, [subjectCode]: next };
    });
  };

  const clearLecturersForSubject = (subjectCode: string) => {
    setLecturersBySubject((prev) => ({ ...prev, [subjectCode]: [] }));
  };

  const toggleAllowedDay = (dayVal: number) => {
    setAllowedDays((prev) =>
      prev.includes(dayVal)
        ? prev.filter((d) => d !== dayVal)
        : [...prev, dayVal].sort((a, b) => a - b),
    );
  };

  const handleGenerate = () => {
    const res = generateSchedules(groups, {
      subjectCodes: selectedSubjects,
      allowedDays,
      targetDayCount,
      dayCountMode,
      lecturersBySubject,
    });
    setResult(res);
    setActiveIndex(0);
    setPanelView("results");
    if (res.combinations.length > 0) {
      onPreviewCombination(res.combinations[0], 0);
    } else {
      onPreviewCombination(null, 0);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectCombination = (idx: number) => {
    if (!result || !result.combinations[idx]) return;
    setActiveIndex(idx);
    onPreviewCombination(result.combinations[idx], idx);
  };

  // Step 2: Results view replaces the filter card so it sits directly side-by-side with the Timetable
  if (panelView === "results" && result) {
    return (
      <Card>
        <CardHeader className="gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPanelView("config")}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Quay lại bộ lọc
              </Button>
              <CardTitle>Kết quả tổ hợp</CardTitle>
              <Badge variant={result.combinations.length > 0 ? "success" : "warning"}>
                <span className="font-mono">
                  {result.combinations.length}
                  {result.truncated ? ` / ${result.totalFound}+` : ""}
                </span>{" "}
                phương án
              </Badge>
            </div>

            {result.combinations.length > 0 ? (
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Phương án trước"
                  disabled={activeIndex <= 0}
                  onClick={() => handleSelectCombination(activeIndex - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-2 font-mono text-micro text-muted-foreground">
                  {activeIndex + 1}/{result.combinations.length}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Phương án tiếp theo"
                  disabled={activeIndex >= result.combinations.length - 1}
                  onClick={() => handleSelectCombination(activeIndex + 1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-nano text-muted-foreground">
            <Badge variant="outline">{activeFilterSummary.dayCapLabel}</Badge>
            <Badge variant="mono">{activeFilterSummary.daysLabel || "Chưa chọn thứ"}</Badge>
            <Badge variant="mono">{activeFilterSummary.subjectCount} môn</Badge>
            {activeFilterSummary.filteredLecturerCount > 0 ? (
              <Badge variant="info">
                Lọc GV: <span className="font-mono">{activeFilterSummary.filteredLecturerCount}</span> môn
              </Badge>
            ) : (
              <Badge variant="outline">Tất cả GV</Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-2">
          {result.combinations.length === 0 ? (
            <EmptyState
              icon={<Wand2 className="h-6 w-6" />}
              title="Không tìm thấy tổ hợp thỏa mãn"
              description={
                <ul className="flex flex-col gap-1 text-left">
                  {result.diagnostics.map((d, idx) => (
                    <li key={idx}>• {d}</li>
                  ))}
                </ul>
              }
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setPanelView("config")}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Chỉnh lại bộ lọc
                </Button>
              }
            />
          ) : (
            <div className="combo-list-scroll-area flex flex-col gap-2 overflow-y-auto pr-1">
              {result.combinations.map((combo, idx) => {
                const isPreviewing = activePreviewId === combo.id;
                return (
                  <div
                    key={combo.id}
                    onClick={() => handleSelectCombination(idx)}
                    className={cn(
                      "flex cursor-pointer flex-col gap-2 rounded-md border p-3 transition-colors hover:bg-accent/50",
                      isPreviewing
                        ? "preview-banner-surface"
                        : "border-border bg-card",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-compact font-semibold text-foreground">
                          Phương án #{idx + 1}
                        </span>
                        <Badge variant="info">
                          <span className="font-mono">{combo.mainDays.length}</span> ngày:{" "}
                          <span className="font-mono">
                            {combo.mainDays.map((d) => formatDayLabel(d, true)).join(", ")}
                          </span>
                        </Badge>
                        {combo.eveningSlotCount > 0 ? (
                          <Badge variant="warning">
                            <span className="font-mono">{combo.eveningSlotCount}</span> buổi tối
                          </Badge>
                        ) : (
                          <Badge variant="success">Không học tối</Badge>
                        )}
                        {combo.gapCount > 0 ? (
                          <Badge variant="outline">
                            Trống <span className="font-mono">{combo.gapCount}</span> tiết
                          </Badge>
                        ) : null}
                      </div>

                      <Button
                        size="sm"
                        variant={isPreviewing ? "primary" : "secondary"}
                        onClick={(e) => {
                          e.stopPropagation();
                          onApplyCombination(combo);
                        }}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Áp dụng
                      </Button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {combo.groups.map((g) => (
                        <span
                          key={g.id}
                          className="rounded-sm border border-border bg-muted/60 px-2 py-0.5 text-nano font-mono text-foreground"
                        >
                          {g.ma_mh} N{g.nhom}
                          {g.to !== "-" ? `·T${g.to}` : ""} (
                          {g.lecturers.map(formatLecturerName).join(", ")})
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  // Step 1: Filter configuration view
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-muted-foreground" />
            <CardTitle>Cấu hình Auto Scheduler</CardTitle>
          </div>
          <CardDescription>
            Lựa chọn của bạn được tự động lưu lại. Nhấn Đặt lại để về mặc định.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={isAtDefault && result === null}
          onClick={handleResetFilters}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Đặt lại mặc định
        </Button>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {/* Day count selector */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-micro font-semibold uppercase tracking-eyebrow text-muted-foreground">
              1. Số ngày học / tuần (tiết chính)
            </span>
            {targetDayCount !== null ? (
              <div className="inline-flex rounded-md border border-border bg-muted p-0.5">
                <button
                  type="button"
                  onClick={() => setDayCountMode("max")}
                  className={cn(
                    "rounded-sm px-2 py-0.5 text-nano font-medium cursor-pointer",
                    dayCountMode === "max"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Tối đa {targetDayCount} ngày
                </button>
                <button
                  type="button"
                  onClick={() => setDayCountMode("exact")}
                  className={cn(
                    "rounded-sm px-2 py-0.5 text-nano font-medium cursor-pointer",
                    dayCountMode === "exact"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Đúng {targetDayCount} ngày
                </button>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {DAY_COUNT_OPTIONS.map((count) => (
              <Button
                key={count}
                size="sm"
                variant={targetDayCount === count ? "primary" : "outline"}
                onClick={() => setTargetDayCount(count)}
              >
                <span className="font-mono">{count}</span> ngày
              </Button>
            ))}
            <Button
              size="sm"
              variant={targetDayCount === null ? "primary" : "outline"}
              onClick={() => setTargetDayCount(null)}
            >
              Không giới hạn
            </Button>
          </div>
        </div>

        {/* Allowed days */}
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-micro font-semibold uppercase tracking-eyebrow text-muted-foreground">
              2. Thứ mong muốn đăng ký
            </span>
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setAllowedDays([2, 3, 4, 5, 6])}
              >
                T2–T6
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setAllowedDays(dayOptions.map((d) => d.value))}
              >
                Cả tuần
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {dayOptions.map((day) => {
              const active = allowedDays.includes(day.value);
              return (
                <Button
                  key={day.value}
                  size="sm"
                  variant={active ? "primary" : "outline"}
                  onClick={() => toggleAllowedDay(day.value)}
                >
                  {day.label}
                </Button>
              );
            })}
          </div>

          <p className="text-nano text-muted-foreground">
            Lưu ý: Bộ lọc số ngày và Thứ chỉ áp dụng cho <strong>tiết chính</strong> (bỏ qua tiết thực hành khi đếm ngày/lọc thứ). Trùng tiết thực hành vẫn bị loại.
          </p>
        </div>

        {/* Subject + Multi-select lecturer chips */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-micro font-semibold uppercase tracking-eyebrow text-muted-foreground">
              3. Môn học &amp; Giảng viên mong muốn
            </span>
            <span className="text-nano font-mono text-muted-foreground">
              {selectedSubjects.length}/{subjects.length} môn
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {subjects.map((sub) => {
              const isIncluded = selectedSubjects.includes(sub.code);
              const lecturerOptions = getSubjectLecturers(groups, sub.code);
              const chosenLecturers = lecturersBySubject[sub.code] ?? [];
              const isAllLecturers = chosenLecturers.length === 0;

              return (
                <div
                  key={sub.code}
                  className={cn(
                    "flex flex-col gap-2 rounded-md border border-border p-2.5 transition-colors",
                    isIncluded ? "bg-card" : "bg-muted/40 opacity-60",
                  )}
                >
                  <label className="flex cursor-pointer items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isIncluded}
                        onChange={() => toggleSubject(sub.code)}
                        className="h-4 w-4 cursor-pointer accent-primary"
                      />
                      <span className="font-mono text-compact font-semibold text-foreground">
                        {sub.code}
                      </span>
                      <span className="text-compact font-medium text-foreground">
                        {sub.name}
                      </span>
                    </div>
                    <Badge variant="mono">{sub.credits} TC</Badge>
                  </label>

                  {isIncluded ? (
                    <div className="flex flex-wrap items-center gap-1.5 pl-6">
                      <Button
                        size="sm"
                        variant={isAllLecturers ? "secondary" : "outline"}
                        onClick={() => clearLecturersForSubject(sub.code)}
                      >
                        Tất cả GV
                      </Button>
                      {lecturerOptions.map((lec) => {
                        const selected = chosenLecturers.includes(lec.key);
                        return (
                          <Button
                            key={lec.key}
                            size="sm"
                            variant={selected ? "primary" : "outline"}
                            onClick={() => toggleLecturer(sub.code, lec.key)}
                          >
                            <span>{lec.label}</span>
                            <span className="font-mono opacity-75">({lec.groupCount})</span>
                          </Button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {result ? (
            <Button
              variant="outline"
              size="lg"
              onClick={() => setPanelView("results")}
            >
              Xem kết quả gần nhất (<span className="font-mono">{result.combinations.length}</span>)
            </Button>
          ) : (
            <span />
          )}
          <Button
            variant="primary"
            size="lg"
            className={cn(!result && "w-full")}
            onClick={handleGenerate}
          >
            <Sparkles className="h-4 w-4" />
            Tìm tổ hợp lịch
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
