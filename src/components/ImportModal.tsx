import { useState, type ChangeEvent } from "react";
import { RotateCcw, Upload, X } from "lucide-react";
import type { CourseGroup } from "../types/schedule";
import { parseAnyInput } from "../utils/parser";
import { Button } from "./ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./ui/Card";

export interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  onImportSuccess: (groups: CourseGroup[], sourceLabel: string, rawText: string) => void;
  onRestoreDefault: () => void;
}

export function ImportModal({
  open,
  onClose,
  onImportSuccess,
  onRestoreDefault,
}: ImportModalProps) {
  const [rawText, setRawText] = useState("");
  const [sourceLabel, setSourceLabel] = useState("Dữ liệu tùy chỉnh");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setRawText(content);
      setSourceLabel(file.name);
      setErrorMsg(null);
    } catch {
      setErrorMsg("Không thể đọc file vừa chọn.");
    }
  };

  const handleSubmit = () => {
    try {
      const parsed = parseAnyInput(rawText);
      setErrorMsg(null);
      onImportSuccess(parsed, sourceLabel, rawText);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể đọc dữ liệu lịch học.");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="modal-backdrop-surface fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <Card className="modal-panel-width w-full shadow-lg">
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <CardTitle id="import-modal-title">Import CSV hoặc dán bảng từ cổng trường</CardTitle>
            <CardDescription>
              Hỗ trợ file <span className="font-mono">.csv</span> chuẩn của tool hoặc copy-paste trực tiếp bảng TKB dạng <span className="font-mono">tkb.md</span>.
            </CardDescription>
          </div>
          <Button variant="ghost" size="icon" aria-label="Đóng" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>

        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-secondary px-3 py-1.5 text-compact font-medium text-secondary-foreground hover:bg-secondary/80">
              <Upload className="h-4 w-4" />
              <span>Chọn file .csv / .md / .txt</span>
              <input
                type="file"
                accept=".csv,.md,.txt"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onRestoreDefault();
                onClose();
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Khôi phục mặc định (tkb.csv)
            </Button>
          </div>

          <textarea
            rows={9}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setErrorMsg(null);
            }}
            placeholder="Dán nội dung file CSV hoặc copy trực tiếp bảng môn học từ cổng đăng ký tín chỉ vào đây..."
            className="w-full rounded-md border border-input bg-background p-3 font-mono text-micro text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />

          {errorMsg ? (
            <div className="conflict-banner-surface rounded-md border px-3 py-2 text-micro font-medium text-status-error">
              {errorMsg}
            </div>
          ) : null}
        </CardContent>

        {/* Form Footer: secondary action left, primary action right */}
        <CardFooter>
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          <Button variant="primary" disabled={!rawText.trim()} onClick={handleSubmit}>
            Nạp dữ liệu
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
