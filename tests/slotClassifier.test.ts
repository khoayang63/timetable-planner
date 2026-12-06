import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseCsvDataset, parsePortalText } from "../src/utils/parser";

const ROOT = resolve(__dirname, "..");

describe("slotClassifier", () => {
  it("marks all slots in tkb.csv (to === '-') as main slots", () => {
    const csvRaw = readFileSync(resolve(ROOT, "tkb.csv"), "utf8");
    const groups = parseCsvDataset(csvRaw);

    for (const g of groups) {
      expect(g.to).toBe("-");
      for (const s of g.thoi_khoa_bieu) {
        expect(s.isPractical).toBe(false);
      }
    }
  });

  it("identifies practical slots in Kieu 1 (merged nhom + multiple to rows)", () => {
    const sample = [
      "INT1405\tCác hệ thống phân tán\t01\t01\t3\tD23HTTT01\t60\t60\t305-NT\tNgọc Trục",
      "Thứ 2, tiết 1 → 2, GV K.N.Bách, 11/01/27 đến 25/01/27",
      "Thứ 5, tiết 7 → 9, GV K.N.Bách, 14/01/27 đến 28/01/27",
      "",
      "INT1405\tCác hệ thống phân tán\t01\t02\t3\tD23HTTT01\t60\t60\t305-NT\tNgọc Trục",
      "Thứ 2, tiết 1 → 2, GV K.N.Bách, 11/01/27 đến 25/01/27",
      "Thứ 6, tiết 7 → 9, GV K.N.Bách, 15/01/27 đến 29/01/27",
    ].join("\n");

    const groups = parsePortalText(sample);
    expect(groups).toHaveLength(2);

    // To 01: T2 is common (main), T5 differs (practical)
    expect(groups[0].thoi_khoa_bieu[0].thu).toBe(2);
    expect(groups[0].thoi_khoa_bieu[0].isPractical).toBe(false);
    expect(groups[0].thoi_khoa_bieu[1].thu).toBe(5);
    expect(groups[0].thoi_khoa_bieu[1].isPractical).toBe(true);

    // To 02: T2 is common (main), T6 differs (practical)
    expect(groups[1].thoi_khoa_bieu[0].thu).toBe(2);
    expect(groups[1].thoi_khoa_bieu[0].isPractical).toBe(false);
    expect(groups[1].thoi_khoa_bieu[1].thu).toBe(6);
    expect(groups[1].thoi_khoa_bieu[1].isPractical).toBe(true);
  });

  it("identifies practical slots in Kieu 2 (separate to === '-' theory and to !== '-' practical rows)", () => {
    const sample = [
      "INT1405\tCác hệ thống phân tán\t01\t-\t3\tD23HTTT01\t60\t60\t305-NT\tNgọc Trục",
      "Thứ 2, tiết 1 → 2, GV K.N.Bách, 11/01/27 đến 25/01/27",
      "",
      "INT1405\tCác hệ thống phân tán\t01\t01\t3\tD23HTTT01\t30\t30\tPM1\tNgọc Trục",
      "Thứ 7, tiết 7 → 9, GV K.N.Bách, 16/01/27 đến 30/01/27",
    ].join("\n");

    const groups = parsePortalText(sample);
    expect(groups).toHaveLength(2);
    expect(groups[0].thoi_khoa_bieu[0].isPractical).toBe(false);
    expect(groups[1].thoi_khoa_bieu[0].isPractical).toBe(true);
  });
});
