import { UNASSIGNED_LECTURER } from "../constants/scheduleConfig";
import type { CourseGroup, RawScheduleSlot, ScheduleSlot } from "../types/schedule";
import { classifyPracticalSlots } from "./slotClassifier";

const PORTAL_SCHEDULE_RE =
  /^Thứ\s+(?<thu>\d+|CN),\s*tiết\s+(?<tiet_bd>\d+)\s*(?:→|->)\s*(?<tiet_kt>\d+),\s*(?:GV\s+(?<gv>[^,]+),\s*)?(?<ngay_bd>\d{2}\/\d{2}\/\d{2})(?:\s+đến\s+(?<ngay_kt>\d{2}\/\d{2}\/\d{2}))?$/i;

function extractLecturers(slots: RawScheduleSlot[]): string[] {
  const unique = new Set<string>();
  for (const s of slots) {
    if (s.gv && s.gv.trim() !== "") {
      unique.add(s.gv.trim());
    }
  }
  if (unique.size === 0) {
    return [UNASSIGNED_LECTURER];
  }
  return Array.from(unique);
}

function buildGroupId(maMh: string, nhom: string, to: string, fallbackIndex: number): string {
  const base = `${maMh}__${nhom}__${to}`;
  return fallbackIndex === 0 ? base : `${base}__${fallbackIndex}`;
}

function toScheduleSlots(rawSlots: RawScheduleSlot[]): ScheduleSlot[] {
  return rawSlots.map((s) => ({ ...s, isPractical: false }));
}

function normalizeDdMmYyToIso(ddmmyy: string): string {
  const [dd, mm, yy] = ddmmyy.split("/");
  const yearNum = Number(yy);
  const fullYear = yearNum >= 70 ? 1900 + yearNum : 2000 + yearNum;
  return `${fullYear}-${mm}-${dd}`;
}

/**
 * Parses RFC 4180 CSV content (handling BOM, CRLF/LF, quoted fields, and escaped quotes).
 */
function parseCsvRows(csvText: string): string[][] {
  const clean = csvText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];

    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (clean[i + 1] === "\n") {
        i += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

export function parseCsvDataset(csvText: string): CourseGroup[] {
  const matrix = parseCsvRows(csvText);
  if (matrix.length < 2) {
    throw new Error("File CSV trống hoặc không có dòng dữ liệu.");
  }

  const headers = matrix[0].map((h) => h.trim());
  const indexOf = (col: string): number => {
    const idx = headers.indexOf(col);
    if (idx === -1) {
      throw new Error(`Thiếu cột bắt buộc "${col}" trong file CSV.`);
    }
    return idx;
  };

  const colIdx = {
    ma_mh: indexOf("ma_mh"),
    ten_mon_hoc: indexOf("ten_mon_hoc"),
    nhom: indexOf("nhom"),
    to: indexOf("to"),
    so_tc: indexOf("so_tc"),
    lop: indexOf("lop"),
    so_luong: indexOf("so_luong"),
    con_lai: indexOf("con_lai"),
    phong: indexOf("phong"),
    co_so: indexOf("co_so"),
    thoi_khoa_bieu: indexOf("thoi_khoa_bieu"),
  };

  const seenIds = new Map<string, number>();
  const rawGroups: CourseGroup[] = [];

  for (let i = 1; i < matrix.length; i += 1) {
    const r = matrix[i];
    const maMh = (r[colIdx.ma_mh] ?? "").trim();
    const tenMonHoc = (r[colIdx.ten_mon_hoc] ?? "").trim();
    const nhom = (r[colIdx.nhom] ?? "").trim();
    const to = (r[colIdx.to] ?? "-").trim() || "-";

    if (!maMh || !tenMonHoc) {
      throw new Error(`Dòng ${i + 1}: thiếu mã môn học hoặc tên môn học.`);
    }

    const rawScheduleText = r[colIdx.thoi_khoa_bieu] ?? "[]";
    let rawSlots: RawScheduleSlot[];
    try {
      rawSlots = JSON.parse(rawScheduleText) as RawScheduleSlot[];
    } catch {
      throw new Error(`Dòng ${i + 1} (${maMh} N${nhom}): JSON cột thoi_khoa_bieu không hợp lệ.`);
    }

    if (!Array.isArray(rawSlots) || rawSlots.length === 0) {
      throw new Error(`Dòng ${i + 1} (${maMh} N${nhom}): không có buổi học nào trong thoi_khoa_bieu.`);
    }

    const baseKey = `${maMh}__${nhom}__${to}`;
    const count = seenIds.get(baseKey) ?? 0;
    seenIds.set(baseKey, count + 1);

    rawGroups.push({
      id: buildGroupId(maMh, nhom, to, count),
      ma_mh: maMh,
      ten_mon_hoc: tenMonHoc,
      nhom,
      to,
      so_tc: Number(r[colIdx.so_tc]) || 0,
      lop: (r[colIdx.lop] ?? "").trim(),
      so_luong: Number(r[colIdx.so_luong]) || 0,
      con_lai: Number(r[colIdx.con_lai]) || 0,
      phong: (r[colIdx.phong] ?? "").trim(),
      co_so: (r[colIdx.co_so] ?? "").trim(),
      lecturers: extractLecturers(rawSlots),
      thoi_khoa_bieu: toScheduleSlots(rawSlots),
    });
  }

  return classifyPracticalSlots(rawGroups);
}

export function parsePortalText(rawText: string): CourseGroup[] {
  const lines = rawText.replace(/^\uFEFF/, "").split(/\r?\n/);
  const seenIds = new Map<string, number>();
  const groups: Array<Omit<CourseGroup, "lecturers" | "thoi_khoa_bieu"> & { rawSlots: RawScheduleSlot[] }> = [];
  let current: (Omit<CourseGroup, "lecturers" | "thoi_khoa_bieu"> & { rawSlots: RawScheduleSlot[] }) | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const line = rawLine.trim();
    if (!line) continue;

    if (rawLine.includes("\t")) {
      const parts = rawLine.replace(/\r$/, "").split("\t").map((p) => p.trim());
      while (parts.length > 0 && parts[parts.length - 1] === "") {
        parts.pop();
      }
      if (parts.length < 10) {
        throw new Error(`Dòng ${i + 1}: cần đủ 10 cột phân tách bằng Tab (nhận được ${parts.length}).`);
      }
      const maMh = parts[0];
      const nhom = parts[2];
      const to = parts[3] || "-";
      const baseKey = `${maMh}__${nhom}__${to}`;
      const count = seenIds.get(baseKey) ?? 0;
      seenIds.set(baseKey, count + 1);

      current = {
        id: buildGroupId(maMh, nhom, to, count),
        ma_mh: maMh,
        ten_mon_hoc: parts[1],
        nhom,
        to,
        so_tc: Number(parts[4]) || 0,
        lop: parts[5],
        so_luong: Number(parts[6]) || 0,
        con_lai: Number(parts[7]) || 0,
        phong: parts[8],
        co_so: parts[9],
        rawSlots: [],
      };
      groups.push(current);
      continue;
    }

    if (!current) {
      throw new Error(`Dòng ${i + 1}: dòng lịch học xuất hiện trước dòng thông tin môn.`);
    }

    const match = PORTAL_SCHEDULE_RE.exec(line);
    if (!match || !match.groups) {
      throw new Error(`Dòng ${i + 1}: không đọc được định dạng lịch học "${line}".`);
    }

    const thuRaw = match.groups.thu.toUpperCase();
    const thu = thuRaw === "CN" ? 8 : Number(thuRaw);
    const tietBd = Number(match.groups.tiet_bd);
    const tietKt = Number(match.groups.tiet_kt);
    const gv = match.groups.gv ? match.groups.gv.trim() : null;
    const ngayBd = normalizeDdMmYyToIso(match.groups.ngay_bd);
    const ngayKt = match.groups.ngay_kt ? normalizeDdMmYyToIso(match.groups.ngay_kt) : ngayBd;

    current.rawSlots.push({
      thu,
      tiet_bat_dau: tietBd,
      tiet_ket_thuc: tietKt,
      tiet: `${tietBd}->${tietKt}`,
      gv,
      ngay_bat_dau: ngayBd,
      ngay_ket_thuc: ngayKt,
    });
  }

  if (groups.length === 0) {
    throw new Error("Không tìm thấy dữ liệu môn học hợp lệ.");
  }

  const normalized: CourseGroup[] = groups.map((g) => {
    if (g.rawSlots.length === 0) {
      throw new Error(`Nhóm ${g.ma_mh} (${g.nhom}) không có dòng lịch học nào.`);
    }
    return {
      id: g.id,
      ma_mh: g.ma_mh,
      ten_mon_hoc: g.ten_mon_hoc,
      nhom: g.nhom,
      to: g.to,
      so_tc: g.so_tc,
      lop: g.lop,
      so_luong: g.so_luong,
      con_lai: g.con_lai,
      phong: g.phong,
      co_so: g.co_so,
      lecturers: extractLecturers(g.rawSlots),
      thoi_khoa_bieu: toScheduleSlots(g.rawSlots),
    };
  });

  return classifyPracticalSlots(normalized);
}

export function parseAnyInput(text: string): CourseGroup[] {
  const trimmed = text.replace(/^\uFEFF/, "").trim();
  if (!trimmed) {
    throw new Error("Nội dung dữ liệu đang trống.");
  }
  const firstLine = trimmed.split(/\r?\n/, 1)[0] ?? "";
  if (firstLine.includes("ma_mh") && firstLine.includes(",")) {
    return parseCsvDataset(trimmed);
  }
  return parsePortalText(trimmed);
}
