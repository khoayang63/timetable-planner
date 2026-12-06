import { useCallback, useEffect, useMemo, useState } from "react";
import { ListChecks, Wand2, X } from "lucide-react";
import { AutoSchedulerPanel } from "../components/AutoSchedulerPanel";
import { ConflictBanner } from "../components/ConflictBanner";
import { CourseTable } from "../components/CourseTable";
import { HeaderBar } from "../components/HeaderBar";
import { ImportModal } from "../components/ImportModal";
import { TimetableGrid } from "../components/TimetableGrid";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { COURSE_TONE_COUNT, STORAGE_KEYS } from "../constants/scheduleConfig";
import { cn } from "../lib/cn";
import type { CourseGroup, ScoredCombination } from "../types/schedule";
import { formatLecturerName } from "../utils/autoScheduler";
import { findAllConflicts } from "../utils/conflict";
import { parseAnyInput } from "../utils/parser";

function readStoredSelectedIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.selectedIds);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function readStoredTheme(): "light" | "dark" {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.theme);
    return raw === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function PlannerPage() {
  const [groups, setGroups] = useState<CourseGroup[]>([]);
  const [datasetSourceLabel, setDatasetSourceLabel] = useState<string>("tkb.csv");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const [selectedIdsList, setSelectedIdsList] = useState<string[]>(readStoredSelectedIds);
  const [activeTab, setActiveTab] = useState<"manual" | "auto">("manual");
  const [previewCombo, setPreviewCombo] = useState<{
    combo: ScoredCombination;
    index: number;
  } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(readStoredTheme);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.selectedIds, JSON.stringify(selectedIdsList));
    } catch {
      // Ignore storage quota errors
    }
  }, [selectedIdsList]);

  const loadDefaultCsv = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/tkb.csv");
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const text = await res.text();
      const parsed = parseAnyInput(text);
      setGroups(parsed);
      setDatasetSourceLabel("tkb.csv");
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? `Không thể nạp /tkb.csv: ${err.message}`
          : "Không thể nạp dữ liệu mặc định.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const savedRaw = localStorage.getItem(STORAGE_KEYS.customDataset);
      const savedLabel = localStorage.getItem(STORAGE_KEYS.datasetSourceLabel);
      if (savedRaw) {
        const parsed = parseAnyInput(savedRaw);
        setGroups(parsed);
        setDatasetSourceLabel(savedLabel || "Dữ liệu đã lưu");
        setLoading(false);
        return;
      }
    } catch {
      localStorage.removeItem(STORAGE_KEYS.customDataset);
      localStorage.removeItem(STORAGE_KEYS.datasetSourceLabel);
    }
    void loadDefaultCsv();
  }, [loadDefaultCsv]);

  const selectedIds = useMemo(() => new Set(selectedIdsList), [selectedIdsList]);

  const selectedCourses = useMemo(
    () => groups.filter((g) => selectedIds.has(g.id)),
    [groups, selectedIds],
  );

  const allCourseCodes = useMemo(
    () => Array.from(new Set(groups.map((g) => g.ma_mh))).sort(),
    [groups],
  );

  const manualConflicts = useMemo(
    () => findAllConflicts(selectedCourses),
    [selectedCourses],
  );

  const displayedCourses = previewCombo ? previewCombo.combo.groups : selectedCourses;
  const displayedConflicts = useMemo(
    () => (previewCombo ? findAllConflicts(previewCombo.combo.groups) : manualConflicts),
    [previewCombo, manualConflicts],
  );

  const totalCredits = useMemo(() => {
    const seen = new Set<string>();
    let sum = 0;
    for (const g of selectedCourses) {
      if (!seen.has(g.ma_mh)) {
        seen.add(g.ma_mh);
        sum += g.so_tc;
      }
    }
    return sum;
  }, [selectedCourses]);

  const handleToggleGroup = (group: CourseGroup) => {
    setPreviewCombo(null);
    setSelectedIdsList((prev) => {
      if (prev.includes(group.id)) {
        return prev.filter((id) => id !== group.id);
      }
      // Replace any previously selected group of the same subject & same kind (theory vs practical)
      const isTargetTheoryKind = group.to === "-";
      const filtered = prev.filter((id) => {
        const existing = groups.find((g) => g.id === id);
        if (!existing) return false;
        if (existing.ma_mh !== group.ma_mh) return true;
        return (existing.to === "-") !== isTargetTheoryKind;
      });
      return [...filtered, group.id];
    });
  };

  const handleRemoveCourse = (courseId: string) => {
    setSelectedIdsList((prev) => prev.filter((id) => id !== courseId));
  };

  const handleClearAll = () => {
    setPreviewCombo(null);
    setSelectedIdsList([]);
  };

  const handleCopySummary = async () => {
    const lines = selectedCourses.map((g) => {
      const toPart = g.to !== "-" ? ` | Tổ ${g.to}` : "";
      const lec = g.lecturers.map(formatLecturerName).join(", ");
      return `${g.ma_mh} | Nhóm ${g.nhom}${toPart} | ${g.so_tc} TC | ${g.ten_mon_hoc} (${lec})`;
    });
    const text = lines.join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleImportSuccess = (
    parsed: CourseGroup[],
    sourceLabel: string,
    rawText: string,
  ) => {
    setGroups(parsed);
    setDatasetSourceLabel(sourceLabel);
    setSelectedIdsList([]);
    setPreviewCombo(null);
    try {
      localStorage.setItem(STORAGE_KEYS.customDataset, rawText);
      localStorage.setItem(STORAGE_KEYS.datasetSourceLabel, sourceLabel);
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleRestoreDefault = () => {
    localStorage.removeItem(STORAGE_KEYS.customDataset);
    localStorage.removeItem(STORAGE_KEYS.datasetSourceLabel);
    setSelectedIdsList([]);
    setPreviewCombo(null);
    void loadDefaultCsv();
  };

  const handleApplyCombination = (combo: ScoredCombination) => {
    setSelectedIdsList(combo.groups.map((g) => g.id));
    setPreviewCombo(null);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <HeaderBar
        selectedCount={selectedCourses.length}
        totalCredits={totalCredits}
        conflictCount={manualConflicts.length}
        datasetSourceLabel={datasetSourceLabel}
        totalGroupsCount={groups.length}
        theme={theme}
        copied={copied}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        onOpenImport={() => setImportOpen(true)}
        onCopySummary={() => void handleCopySummary()}
        onClearAll={handleClearAll}
      />

      <main className="mx-auto flex max-w-screen-2xl flex-col gap-4 p-4">
        {loadError ? (
          <EmptyState
            icon={<X className="h-6 w-6 text-status-error" />}
            title="Không tải được dữ liệu thời khóa biểu"
            description={loadError}
            action={
              <Button variant="primary" size="sm" onClick={() => setImportOpen(true)}>
                Import dữ liệu thủ công
              </Button>
            }
          />
        ) : null}

        {!previewCombo ? (
          <ConflictBanner
            conflicts={manualConflicts}
            onRemoveCourse={handleRemoveCourse}
          />
        ) : null}

        {loading ? (
          <Card>
            <CardContent className="py-12 text-center text-compact text-muted-foreground">
              Đang nạp dữ liệu thời khóa biểu...
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
            {/* Left Workspace: Mode Switcher + Course Picker or Auto Scheduler */}
            <div className="flex flex-col gap-3 xl:col-span-5">
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted p-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("manual");
                    setPreviewCombo(null);
                  }}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-compact font-medium transition-colors cursor-pointer",
                    activeTab === "manual"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <ListChecks className="h-4 w-4" />
                  Chọn môn thủ công
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("auto")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-compact font-medium transition-colors cursor-pointer",
                    activeTab === "auto"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Wand2 className="h-4 w-4" />
                  Tự động xếp lịch
                </button>
              </div>

              {activeTab === "manual" ? (
                <CourseTable
                  groups={groups}
                  selectedIds={selectedIds}
                  selectedCourses={selectedCourses}
                  conflicts={manualConflicts}
                  onToggleGroup={handleToggleGroup}
                />
              ) : (
                <AutoSchedulerPanel
                  groups={groups}
                  activePreviewId={previewCombo?.combo.id ?? null}
                  onPreviewCombination={(combo, index) => {
                    if (combo) setPreviewCombo({ combo, index });
                    else setPreviewCombo(null);
                  }}
                  onApplyCombination={handleApplyCombination}
                />
              )}
            </div>

            {/* Right Workspace: Timetable Grid + Selected Summary */}
            <div className="flex flex-col gap-4 xl:col-span-7">
              <TimetableGrid
                courses={displayedCourses}
                allDatasetCourses={groups}
                allCourseCodes={allCourseCodes}
                conflicts={displayedConflicts}
                isPreview={Boolean(previewCombo)}
                previewLabel={
                  previewCombo
                    ? `Đang xem trước Phương án #${previewCombo.index + 1} (${previewCombo.combo.mainDays.length} ngày chính/tuần, ${previewCombo.combo.totalCredits} TC)`
                    : undefined
                }
                onApplyPreview={
                  previewCombo ? () => handleApplyCombination(previewCombo.combo) : undefined
                }
                onCancelPreview={previewCombo ? () => setPreviewCombo(null) : undefined}
              />

              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <CardTitle>Môn đã chốt ({selectedCourses.length})</CardTitle>
                  <Badge variant="mono">{totalCredits} TC</Badge>
                </CardHeader>
                <CardContent>
                  {selectedCourses.length === 0 ? (
                    <p className="text-micro text-muted-foreground">
                      Chưa có môn nào được chọn. Hãy tick chọn ở bảng bên trái hoặc chạy Tự động xếp lịch.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {selectedCourses.map((g) => {
                        const toneIdx =
                          Math.max(0, allCourseCodes.indexOf(g.ma_mh)) %
                          COURSE_TONE_COUNT;
                        return (
                          <div
                            key={g.id}
                            className="flex items-center gap-2 rounded-md border border-border bg-muted/50 px-2.5 py-1.5 text-micro"
                          >
                            <span
                              className={cn(
                                "h-2.5 w-2.5 shrink-0 rounded-xs",
                                `course-dot-${toneIdx}`,
                              )}
                            />
                            <span className="font-mono font-semibold text-foreground">
                              {g.ma_mh} N{g.nhom}
                              {g.to !== "-" ? `·T${g.to}` : ""}
                            </span>
                            <span className="text-muted-foreground">{g.ten_mon_hoc}</span>
                            <span className="font-mono text-nano text-muted-foreground">
                              ({g.so_tc} TC)
                            </span>
                            <button
                              type="button"
                              aria-label={`Bỏ ${g.ma_mh} nhóm ${g.nhom}`}
                              onClick={() => handleRemoveCourse(g.id)}
                              className="rounded-sm p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </main>

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImportSuccess={handleImportSuccess}
        onRestoreDefault={handleRestoreDefault}
      />
    </div>
  );
}
