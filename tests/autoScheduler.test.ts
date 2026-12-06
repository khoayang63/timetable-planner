import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { generateSchedules, getSubjectLecturers } from "../src/utils/autoScheduler";
import { findAllConflicts } from "../src/utils/conflict";
import { parseCsvDataset, parsePortalText } from "../src/utils/parser";

const ROOT = resolve(__dirname, "..");
const realGroups = parseCsvDataset(readFileSync(resolve(ROOT, "tkb.csv"), "utf8"));
const allSubjects = Array.from(new Set(realGroups.map((g) => g.ma_mh)));

describe("autoScheduler", () => {
  it("generates conflict-free combinations for 3, 4, and 5 day caps on real tkb.csv", () => {
    for (const dayCount of [3, 4, 5] as const) {
      const res = generateSchedules(realGroups, {
        subjectCodes: allSubjects,
        allowedDays: [2, 3, 4, 5, 6],
        targetDayCount: dayCount,
        dayCountMode: "max",
        lecturersBySubject: {},
      });

      expect(res.combinations.length).toBeGreaterThan(0);
      for (const combo of res.combinations) {
        expect(combo.groups).toHaveLength(allSubjects.length);
        expect(combo.mainDays.length).toBeLessThanOrEqual(dayCount);
        expect(combo.mainDays.every((d) => [2, 3, 4, 5, 6].includes(d))).toBe(true);
        expect(findAllConflicts(combo.groups)).toHaveLength(0);
      }
    }
  });

  it("filters combinations by multi-select lecturers per subject while defaulting empty array to all", () => {
    const int1405Lecturers = getSubjectLecturers(realGroups, "INT1405").map((l) => l.key);
    expect(int1405Lecturers).toContain("K.N.Bách");
    expect(int1405Lecturers).toContain("L.V.Vịnh");

    const res = generateSchedules(realGroups, {
      subjectCodes: allSubjects,
      allowedDays: [2, 3, 4, 5, 6],
      targetDayCount: 5,
      dayCountMode: "max",
      lecturersBySubject: {
        INT1405: ["K.N.Bách"],
        INT1422: ["N.Q.Chi", "T.A.Tú"],
      },
    });

    expect(res.combinations.length).toBeGreaterThan(0);
    for (const combo of res.combinations) {
      const g1405 = combo.groups.find((g) => g.ma_mh === "INT1405")!;
      const g1422 = combo.groups.find((g) => g.ma_mh === "INT1422")!;
      expect(g1405.lecturers).toContain("K.N.Bách");
      expect(g1422.lecturers.some((l) => l === "N.Q.Chi" || l === "T.A.Tú")).toBe(true);
    }
  });

  it("ignores practical slots for day-count/allowed-day filtering BUT still rejects combinations with practical slot collisions", () => {
    const sample = [
      // MON1: main on T2, practical on T7 (to 01) or T5 (to 02)
      "MON1\tMôn Một\t01\t01\t3\tD23\t60\t60\tP1\tNT",
      "Thứ 2, tiết 1 → 2, GV A, 11/01/27 đến 25/01/27",
      "Thứ 7, tiết 7 → 9, GV A, 16/01/27 đến 30/01/27",
      "",
      "MON1\tMôn Một\t01\t02\t3\tD23\t60\t60\tP1\tNT",
      "Thứ 2, tiết 1 → 2, GV A, 11/01/27 đến 25/01/27",
      "Thứ 5, tiết 7 → 9, GV A, 14/01/27 đến 28/01/27",
      "",
      // MON2: main on T3, practical on T7 (collides with MON1 to 01!) or T6 (clean)
      "MON2\tMôn Hai\t01\t01\t3\tD23\t60\t60\tP2\tNT",
      "Thứ 3, tiết 1 → 2, GV B, 12/01/27 đến 26/01/27",
      "Thứ 7, tiết 8 → 9, GV B, 16/01/27 đến 30/01/27",
      "",
      "MON2\tMôn Hai\t01\t02\t3\tD23\t60\t60\tP2\tNT",
      "Thứ 3, tiết 1 → 2, GV B, 12/01/27 đến 26/01/27",
      "Thứ 6, tiết 8 → 9, GV B, 15/01/27 đến 29/01/27",
    ].join("\n");

    const groups = parsePortalText(sample);

    // Allowed days = [2, 3] ONLY. Practical slots are on T5, T6, T7 -> should NOT be excluded by allowedDays!
    const res = generateSchedules(groups, {
      subjectCodes: ["MON1", "MON2"],
      allowedDays: [2, 3],
      targetDayCount: 3,
      dayCountMode: "max",
      lecturersBySubject: {},
    });

    // 4 total pairs, minus 1 colliding pair (MON1-01 + MON2-01 both on T7 tiet 7-9 / 8-9) = 3 valid pairs!
    expect(res.combinations).toHaveLength(3);
    for (const combo of res.combinations) {
      expect(combo.mainDays).toEqual([2, 3]);
      expect(findAllConflicts(combo.groups)).toHaveLength(0);
      const mon1 = combo.groups.find((g) => g.ma_mh === "MON1")!;
      const mon2 = combo.groups.find((g) => g.ma_mh === "MON2")!;
      expect(mon1.to === "01" && mon2.to === "01").toBe(false);
    }
  });

  it("provides clear diagnostics when a subject has no groups matching selected days", () => {
    const res = generateSchedules(realGroups, {
      subjectCodes: allSubjects,
      allowedDays: [2, 3, 5, 6], // Exclude Thu 4 (SKD1108 only exists on Thu 4)
      targetDayCount: 4,
      dayCountMode: "max",
      lecturersBySubject: {},
    });

    expect(res.combinations).toHaveLength(0);
    expect(res.diagnostics.some((d) => d.includes("SKD1108"))).toBe(true);
  });
});
