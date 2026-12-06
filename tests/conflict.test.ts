import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { findAllConflicts, findCoursePairConflict } from "../src/utils/conflict";
import { parseCsvDataset, parsePortalText } from "../src/utils/parser";

const ROOT = resolve(__dirname, "..");
const realGroups = parseCsvDataset(readFileSync(resolve(ROOT, "tkb.csv"), "utf8"));

describe("conflict detection", () => {
  it("does NOT report false conflict for alternating weeks on tiet 3 & tiet 13-14 (INT1445 N01 vs INT1405 N01)", () => {
    const int1445N01 = realGroups.find((g) => g.ma_mh === "INT1445" && g.nhom === "01");
    const int1405N01 = realGroups.find((g) => g.ma_mh === "INT1405" && g.nhom === "01");

    expect(int1445N01).toBeDefined();
    expect(int1405N01).toBeDefined();

    const conflict = findCoursePairConflict(int1445N01!, int1405N01!);
    expect(conflict).toBeNull();
  });

  it("detects real overlap between INT1405 N01 and INT1445 N02 on Thu 2 tiet 4-5", () => {
    const int1405N01 = realGroups.find((g) => g.ma_mh === "INT1405" && g.nhom === "01");
    const int1445N02 = realGroups.find((g) => g.ma_mh === "INT1445" && g.nhom === "02");

    expect(int1405N01).toBeDefined();
    expect(int1445N02).toBeDefined();

    const conflict = findCoursePairConflict(int1405N01!, int1445N02!);
    expect(conflict).not.toBeNull();
    expect(conflict!.overlaps.some((o) => o.thu === 2 && o.tietStart === 4 && o.tietEnd === 5)).toBe(true);
  });

  it("detects conflict even when overlapping slots are practical", () => {
    const sample = [
      "MON1\tMôn Một\t01\t01\t3\tD23\t60\t60\tP1\tNT",
      "Thứ 2, tiết 1 → 2, GV A, 11/01/27 đến 25/01/27",
      "Thứ 7, tiết 7 → 9, GV A, 16/01/27 đến 30/01/27",
      "",
      "MON1\tMôn Một\t01\t02\t3\tD23\t60\t60\tP1\tNT",
      "Thứ 2, tiết 1 → 2, GV A, 11/01/27 đến 25/01/27",
      "Thứ 6, tiết 7 → 9, GV A, 15/01/27 đến 29/01/27",
      "",
      "MON2\tMôn Hai\t01\t01\t3\tD23\t60\t60\tP2\tNT",
      "Thứ 3, tiết 1 → 2, GV B, 12/01/27 đến 26/01/27",
      "Thứ 7, tiết 8 → 10, GV B, 16/01/27 đến 30/01/27",
      "",
      "MON2\tMôn Hai\t01\t02\t3\tD23\t60\t60\tP2\tNT",
      "Thứ 3, tiết 1 → 2, GV B, 12/01/27 đến 26/01/27",
      "Thứ 5, tiết 8 → 10, GV B, 14/01/27 đến 28/01/27",
    ].join("\n");

    const groups = parsePortalText(sample);
    const mon1To01 = groups.find((g) => g.ma_mh === "MON1" && g.to === "01")!;
    const mon2To01 = groups.find((g) => g.ma_mh === "MON2" && g.to === "01")!;

    expect(mon1To01.thoi_khoa_bieu[1].isPractical).toBe(true);
    expect(mon2To01.thoi_khoa_bieu[1].isPractical).toBe(true);

    const conflicts = findAllConflicts([mon1To01, mon2To01]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].overlaps[0].thu).toBe(7);
    expect(conflicts[0].overlaps[0].tietStart).toBe(8);
    expect(conflicts[0].overlaps[0].tietEnd).toBe(9);
  });
});
