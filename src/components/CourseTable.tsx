import { useMemo, useState } from "react";
import { AlertTriangle, Check, Search } from "lucide-react";
import { DAYS_OF_WEEK, SUNDAY_DAY, formatDayLabel } from "../constants/scheduleConfig";
import { cn } from "../lib/cn";
import type { ConflictDetail, CourseGroup } from "../types/schedule";
import { formatLecturerName } from "../utils/autoScheduler";
import { findCandidateConflicts, formatIsoToShortVn } from "../utils/conflict";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/Card";
import { EmptyState } from "./ui/EmptyState";
import { Input } from "./ui/Input";

export interface CourseTableProps {
  groups: CourseGroup[];
  selectedIds: Set<string>;
  selectedCourses: CourseGroup[];
  conflicts: ConflictDetail[];
  onToggleGroup: (group: CourseGroup) => void;
}

export function CourseTable({
  groups,
  selectedIds,
  selectedCourses,
  conflicts,
  onToggleGroup,
}: CourseTableProps) {
  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<string>("ALL");
  const [dayFilter, setDayFilter] = useState<number | "ALL">("ALL");

  const subjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of groups) {
      if (!map.has(g.ma_mh)) {
        map.set(g.ma_mh, g.ten_mon_hoc);
      }
    }
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [groups]);

  const hasSunday = useMemo(
    () => groups.some((g) => g.thoi_khoa_bieu.some((s) => s.thu === SUNDAY_DAY.value)),
    [groups],
  );

  const dayOptions = useMemo(
    () => (hasSunday ? [...DAYS_OF_WEEK, SUNDAY_DAY] : [...DAYS_OF_WEEK]),
    [hasSunday],
  );

  // Map selected course ID -> labels of conflicting selected peers
  const selectedConflictMap = useMemo(() => {
    const map = new Map<string, string[]>();
    const add = (id: string, peerLabel: string) => {
      const list = map.get(id);
      if (list) {
        if (!list.includes(peerLabel)) list.push(peerLabel);
      } else {
        map.set(id, [peerLabel]);
      }
    };

    for (const c of conflicts) {
      add(c.courseA.id, `${c.courseB.ma_mh} N${c.courseB.nhom}`);
      add(c.courseB.id, `${c.courseA.ma_mh} N${c.courseA.nhom}`);
    }
    return map;
  }, [conflicts]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups.filter((g) => {
      if (subjectFilter !== "ALL" && g.ma_mh !== subjectFilter) return false;
      if (
        dayFilter !== "ALL" &&
        !g.thoi_khoa_bieu.some((s) => s.thu === dayFilter)
      ) {
        return false;
      }
      if (!q) return true;

      const lecText = g.lecturers.map(formatLecturerName).join(" ").toLowerCase();
      return (
        g.ma_mh.toLowerCase().includes(q) ||
        g.ten_mon_hoc.toLowerCase().includes(q) ||
        g.nhom.toLowerCase().includes(q) ||
        g.phong.toLowerCase().includes(q) ||
        lecText.includes(q)
      );
    });
  }, [groups, subjectFilter, dayFilter, query]);

  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Danh sách nhóm học phần</CardTitle>
            <CardDescription>
              Tick vào ô để đưa lên thời khóa biểu. Nếu trùng lịch thực tế, hệ thống vẫn cho tick thử và bôi đỏ cảnh báo.
            </CardDescription>
          </div>
          <Badge variant="mono">
            {filteredGroups.length}/{groups.length} nhóm
          </Badge>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo mã môn, tên môn, giảng viên, phòng..."
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant={subjectFilter === "ALL" ? "primary" : "outline"}
            onClick={() => setSubjectFilter("ALL")}
          >
            Tất cả môn
          </Button>
          {subjects.map((sub) => (
            <Button
              key={sub.code}
              size="sm"
              variant={subjectFilter === sub.code ? "primary" : "outline"}
              onClick={() => setSubjectFilter(sub.code)}
              title={sub.name}
            >
              <span className="font-mono">{sub.code}</span>
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant={dayFilter === "ALL" ? "secondary" : "ghost"}
            onClick={() => setDayFilter("ALL")}
          >
            Mọi thứ
          </Button>
          {dayOptions.map((d) => (
            <Button
              key={d.value}
              size="sm"
              variant={dayFilter === d.value ? "secondary" : "ghost"}
              onClick={() => setDayFilter(d.value)}
            >
              {d.shortLabel}
            </Button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {filteredGroups.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<Search className="h-6 w-6" />}
              title="Không tìm thấy nhóm môn phù hợp"
              description="Thử xóa từ khóa tìm kiếm hoặc chọn lại bộ lọc môn / thứ."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQuery("");
                    setSubjectFilter("ALL");
                    setDayFilter("ALL");
                  }}
                >
                  Xóa bộ lọc
                </Button>
              }
            />
          </div>
        ) : (
          <div className="table-scroll-area overflow-auto">
            <table className="w-full border-collapse text-left text-compact">
              <thead className="sticky top-0 z-10 border-b border-border bg-muted text-micro font-semibold uppercase tracking-eyebrow text-muted-foreground">
                <tr>
                  <th className="w-10 px-3 py-2 text-center">Chọn</th>
                  <th className="px-3 py-2">Môn học</th>
                  <th className="px-2 py-2 text-center">Nhóm / Tổ</th>
                  <th className="px-2 py-2 text-center">TC</th>
                  <th className="px-3 py-2">Thời khóa biểu chi tiết</th>
                  <th className="px-3 py-2">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {filteredGroups.map((group) => {
                  const isSelected = selectedIds.has(group.id);
                  const activeConflicts = selectedConflictMap.get(group.id) ?? [];
                  const potentialConflicts = !isSelected
                    ? findCandidateConflicts(group, selectedCourses)
                    : [];
                  const hasActiveConflict = isSelected && activeConflicts.length > 0;
                  const hasPotentialConflict = !isSelected && potentialConflicts.length > 0;

                  const daySummary = Array.from(
                    new Set(group.thoi_khoa_bieu.map((s) => formatDayLabel(s.thu, true))),
                  ).join(", ");

                  return (
                    <tr
                      key={group.id}
                      onClick={() => onToggleGroup(group)}
                      className={cn(
                        "cursor-pointer border-b border-border transition-colors last:border-b-0 hover:bg-accent/50",
                        hasActiveConflict && "conflict-row",
                        !hasActiveConflict && hasPotentialConflict && "warning-row",
                        isSelected && !hasActiveConflict && "bg-accent/40",
                      )}
                    >
                      <td className="px-3 py-2.5 text-center align-top">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleGroup(group)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Chọn ${group.ma_mh} nhóm ${group.nhom}`}
                          className="mt-0.5 h-4 w-4 cursor-pointer accent-primary"
                        />
                      </td>

                      <td className="px-3 py-2.5 align-top">
                        <div className="flex flex-col gap-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-semibold text-foreground">
                              {group.ma_mh}
                            </span>
                            <Badge variant="mono">{daySummary}</Badge>
                          </div>
                          <span className="text-micro font-medium text-foreground">
                            {group.ten_mon_hoc}
                          </span>
                          <span className="text-nano font-mono text-muted-foreground">
                            {group.phong} • {group.co_so}
                          </span>
                        </div>
                      </td>

                      <td className="px-2 py-2.5 text-center align-top font-mono text-micro">
                        <div className="flex flex-col items-center">
                          <span className="font-semibold text-foreground">N{group.nhom}</span>
                          {group.to !== "-" ? (
                            <span className="text-nano text-muted-foreground">Tổ {group.to}</span>
                          ) : null}
                        </div>
                      </td>

                      <td className="px-2 py-2.5 text-center align-top font-mono text-micro font-semibold">
                        {group.so_tc}
                      </td>

                      <td className="px-3 py-2.5 align-top">
                        <ul className="flex flex-col gap-0.5 text-nano font-mono text-muted-foreground">
                          {group.thoi_khoa_bieu.map((s, idx) => (
                            <li key={idx} className="flex flex-wrap items-center gap-1">
                              <span className="font-semibold text-foreground">
                                {formatDayLabel(s.thu, true)}
                              </span>
                              <span>
                                T{s.tiet_bat_dau}→{s.tiet_ket_thuc}
                              </span>
                              {s.isPractical ? (
                                <span className="rounded-sm border border-border bg-muted px-1 text-nano">
                                  TH
                                </span>
                              ) : null}
                              <span>
                                ({formatIsoToShortVn(s.ngay_bat_dau)}
                                {s.ngay_bat_dau !== s.ngay_ket_thuc
                                  ? `-${formatIsoToShortVn(s.ngay_ket_thuc)}`
                                  : ""}
                                )
                              </span>
                              <span className="font-sans">
                                {s.gv ? `GV ${s.gv}` : "Chưa có GV"}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </td>

                      <td className="px-3 py-2.5 align-top">
                        {hasActiveConflict ? (
                          <Badge variant="error">
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            Trùng {activeConflicts.join(", ")}
                          </Badge>
                        ) : isSelected ? (
                          <Badge variant="success">
                            <Check className="h-3 w-3 shrink-0" />
                            Đã chọn
                          </Badge>
                        ) : hasPotentialConflict ? (
                          <Badge variant="warning">
                            Sẽ trùng{" "}
                            {potentialConflicts
                              .map((c) => `${c.courseB.ma_mh} N${c.courseB.nhom}`)
                              .join(", ")}
                          </Badge>
                        ) : (
                          <span className="text-nano text-muted-foreground">Hợp lệ</span>
                        )}
                      </td>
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
