import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getAllSemesterWeeks } from "../src/utils/conflict";
import { parseCsvDataset } from "../src/utils/parser";
import {
  buildSemesterMatrixLookup,
  groupWeeksByMonth,
  splitWeeksIntoBands,
} from "../src/utils/semesterMatrix";

const ROOT = resolve(__dirname, "..");
const realGroups = parseCsvDataset(readFileSync(resolve(ROOT, "tkb.csv"), "utf8"));
const allWeeks = getAllSemesterWeeks(realGroups);

describe("semesterMatrix", () => {
  it("spans full semester Jan-May 2027 and splits cleanly into 2 bands with month groups", () => {
    expect(allWeeks.length).toBeGreaterThanOrEqual(18);
    const bands = splitWeeksIntoBands(allWeeks, 10);
    expect(bands).toHaveLength(2);

    const band1Months = groupWeeksByMonth(bands[0]);
    expect(band1Months[0].label).toBe("Tháng 1/2027");
    expect(band1Months.some((m) => m.label === "Tháng 2/2027")).toBe(true);
    expect(band1Months.some((m) => m.label === "Tháng 3/2027")).toBe(true);
  });

  it("shows alternating tiet 3 weeks with ZERO conflict cells for INT1445 N01 + INT1405 N01", () => {
    const int1445N01 = realGroups.find((g) => g.ma_mh === "INT1445" && g.nhom === "01")!;
    const int1405N01 = realGroups.find((g) => g.ma_mh === "INT1405" && g.nhom === "01")!;

    const lookup = buildSemesterMatrixLookup([int1445N01, int1405N01], allWeeks);

    // 2027-01-11 tiet 3 -> only INT1445 N01
    const jan11T3 = lookup.get("2027-01-11|3");
    expect(jan11T3?.entries).toHaveLength(1);
    expect(jan11T3?.entries[0].course.ma_mh).toBe("INT1445");
    expect(jan11T3?.isConflict).toBe(false);

    // 2027-03-01 tiet 3 -> only INT1405 N01
    const mar01T3 = lookup.get("2027-03-01|3");
    expect(mar01T3?.entries).toHaveLength(1);
    expect(mar01T3?.entries[0].course.ma_mh).toBe("INT1405");
    expect(mar01T3?.isConflict).toBe(false);

    // Entire semester has ZERO conflict cells
    for (const cell of lookup.values()) {
      expect(cell.isConflict).toBe(false);
    }
  });

  it("marks exact colliding dates as conflict cells for INT1405 N01 + INT1445 N02", () => {
    const int1405N01 = realGroups.find((g) => g.ma_mh === "INT1405" && g.nhom === "01")!;
    const int1445N02 = realGroups.find((g) => g.ma_mh === "INT1445" && g.nhom === "02")!;

    const lookup = buildSemesterMatrixLookup([int1405N01, int1445N02], allWeeks);
    const jan11T4 = lookup.get("2027-01-11|4");
    expect(jan11T4?.isConflict).toBe(true);
    expect(jan11T4?.entries).toHaveLength(2);
  });
});
