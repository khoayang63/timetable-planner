import { AlertTriangle, X } from "lucide-react";
import { formatDayLabel } from "../constants/scheduleConfig";
import type { ConflictDetail, CourseGroup } from "../types/schedule";
import { formatIsoToShortVn } from "../utils/conflict";
import { Button } from "./ui/Button";

export interface ConflictBannerProps {
  conflicts: ConflictDetail[];
  onRemoveCourse: (courseId: string) => void;
}

function formatCourseShort(course: CourseGroup): string {
  const toPart = course.to !== "-" ? `-T${course.to}` : "";
  return `${course.ma_mh} (N${course.nhom}${toPart})`;
}

export function ConflictBanner({ conflicts, onRemoveCourse }: ConflictBannerProps) {
  if (conflicts.length === 0) return null;

  return (
    <div
      role="alert"
      className="conflict-banner-surface rounded-lg border px-4 py-3 text-compact"
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 font-semibold text-status-error">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Phát hiện {conflicts.length} cặp môn bị trùng lịch thực tế — hãy bỏ chọn 1 trong 2 môn để hết xung đột:
          </span>
        </div>

        <ul className="flex flex-col gap-1.5">
          {conflicts.map((conflict) => {
            const key = `${conflict.courseA.id}__${conflict.courseB.id}`;
            return (
              <li
                key={key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card/80 px-3 py-2"
              >
                <div className="flex flex-wrap items-center gap-1.5 text-micro">
                  <span className="font-mono font-semibold text-foreground">
                    {formatCourseShort(conflict.courseA)}
                  </span>
                  <span className="text-muted-foreground">({conflict.courseA.ten_mon_hoc})</span>
                  <span className="font-medium text-status-error">trùng với</span>
                  <span className="font-mono font-semibold text-foreground">
                    {formatCourseShort(conflict.courseB)}
                  </span>
                  <span className="text-muted-foreground">({conflict.courseB.ten_mon_hoc})</span>
                  <span className="text-muted-foreground">—</span>
                  <span className="font-mono text-foreground">
                    {conflict.overlaps
                      .map((o) => {
                        const dateSample = o.overlapDates
                          .slice(0, 3)
                          .map(formatIsoToShortVn)
                          .join(", ");
                        const more =
                          o.overlapDates.length > 3 ? ` (+${o.overlapDates.length - 3} ngày)` : "";
                        return `${formatDayLabel(o.thu)}, tiết ${o.tietStart}→${o.tietEnd} (ngày ${dateSample}${more})`;
                      })
                      .join("; ")}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onRemoveCourse(conflict.courseA.id)}
                  >
                    <X className="h-3 w-3" />
                    Bỏ {conflict.courseA.ma_mh} N{conflict.courseA.nhom}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onRemoveCourse(conflict.courseB.id)}
                  >
                    <X className="h-3 w-3" />
                    Bỏ {conflict.courseB.ma_mh} N{conflict.courseB.nhom}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
