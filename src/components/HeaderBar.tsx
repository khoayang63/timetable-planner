import { AlertTriangle, CheckCircle2, Copy, Check, Moon, Sun, Trash2, Upload } from "lucide-react";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";

export interface HeaderBarProps {
  selectedCount: number;
  totalCredits: number;
  conflictCount: number;
  datasetSourceLabel: string;
  totalGroupsCount: number;
  theme: "light" | "dark";
  copied: boolean;
  onToggleTheme: () => void;
  onOpenImport: () => void;
  onCopySummary: () => void;
  onClearAll: () => void;
}

export function HeaderBar({
  selectedCount,
  totalCredits,
  conflictCount,
  datasetSourceLabel,
  totalGroupsCount,
  theme,
  copied,
  onToggleTheme,
  onOpenImport,
  onCopySummary,
  onClearAll,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight text-foreground">
                TKB Planner
              </h1>
              <Badge variant="mono">{datasetSourceLabel}</Badge>
              <span className="text-micro font-mono text-muted-foreground">
                {totalGroupsCount} nhóm
              </span>
            </div>
            <p className="text-micro text-muted-foreground">
              Đăng ký học phần thử &amp; tự động xếp tổ hợp thời khóa biểu tại local
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
              Đã chọn: <span className="font-mono font-semibold">{selectedCount}</span> môn
            </Badge>
            <Badge variant="secondary">
              Tổng: <span className="font-mono font-semibold">{totalCredits}</span> TC
            </Badge>
            {selectedCount === 0 ? (
              <Badge variant="outline">Chưa chọn môn</Badge>
            ) : conflictCount > 0 ? (
              <Badge variant="error">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span className="font-mono">{conflictCount}</span> cặp trùng lịch
              </Badge>
            ) : (
              <Badge variant="success">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Không trùng lịch
              </Badge>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={onOpenImport}>
            <Upload className="h-3.5 w-3.5" />
            Import CSV / Dán lịch
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={selectedCount === 0}
            onClick={onCopySummary}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Đã copy" : "Copy danh sách"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={selectedCount === 0}
            onClick={onClearAll}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Bỏ chọn tất cả
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
            onClick={onToggleTheme}
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    </header>
  );
}
