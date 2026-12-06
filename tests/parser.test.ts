import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { UNASSIGNED_LECTURER } from "../src/constants/scheduleConfig";
import { parseAnyInput, parseCsvDataset, parsePortalText } from "../src/utils/parser";

const ROOT = resolve(__dirname, "..");

describe("parser", () => {
  it("parses tkb.csv and tkb.md to identical 29 course groups and 131 schedule slots", () => {
    const csvRaw = readFileSync(resolve(ROOT, "tkb.csv"), "utf8");
    const mdRaw = readFileSync(resolve(ROOT, "tkb.md"), "utf8");

    const fromCsv = parseCsvDataset(csvRaw);
    const fromMd = parsePortalText(mdRaw);

    expect(fromCsv).toHaveLength(29);
    expect(fromMd).toHaveLength(29);

    const csvSlots = fromCsv.reduce((sum, g) => sum + g.thoi_khoa_bieu.length, 0);
    const mdSlots = fromMd.reduce((sum, g) => sum + g.thoi_khoa_bieu.length, 0);

    expect(csvSlots).toBe(131);
    expect(mdSlots).toBe(131);
    expect(fromCsv).toEqual(fromMd);
  });

  it("maps unassigned lecturers (gv: null) to UNASSIGNED_LECTURER", () => {
    const csvRaw = readFileSync(resolve(ROOT, "tkb.csv"), "utf8");
    const groups = parseAnyInput(csvRaw);

    const int1446N02 = groups.find((g) => g.ma_mh === "INT1446" && g.nhom === "02");
    expect(int1446N02).toBeDefined();
    expect(int1446N02?.lecturers).toEqual([UNASSIGNED_LECTURER]);

    const int1445N04 = groups.find((g) => g.ma_mh === "INT1445" && g.nhom === "04");
    expect(int1445N04).toBeDefined();
    expect(int1445N04?.lecturers).toEqual([UNASSIGNED_LECTURER]);
  });
});
