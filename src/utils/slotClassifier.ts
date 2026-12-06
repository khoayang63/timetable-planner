import type { CourseGroup, ScheduleSlot } from "../types/schedule";

export function isNoPracticalGroup(to: string): boolean {
  const trimmed = to.trim();
  return trimmed === "" || trimmed === "-";
}

function slotSignature(slot: ScheduleSlot): string {
  return `${slot.thu}|${slot.tiet_bat_dau}|${slot.tiet_ket_thuc}|${slot.ngay_bat_dau}|${slot.ngay_ket_thuc}`;
}

/**
 * Classifies each slot as main (`isPractical = false`) vs practical (`isPractical = true`).
 *
 * Supports:
 * - Current datasets with `to === "-"` -> all slots are main.
 * - Kieu 2 (separate theory row `to === "-"` + practical rows `to !== "-"` in same nhom):
 *   theory row slots are main, practical row slots are practical.
 * - Kieu 1 (merged rows `to = "01", "02", ...` in same nhom with no `to === "-"` row):
 *   slots identical across all sibling `to` rows in that nhom are main; differing slots are practical.
 */
export function classifyPracticalSlots(groups: CourseGroup[]): CourseGroup[] {
  const buckets = new Map<string, CourseGroup[]>();

  for (const group of groups) {
    const key = `${group.ma_mh}__${group.nhom}`;
    const list = buckets.get(key);
    if (list) {
      list.push(group);
    } else {
      buckets.set(key, [group]);
    }
  }

  const classifiedById = new Map<string, ScheduleSlot[]>();

  for (const bucket of buckets.values()) {
    const hasTheoryRow = bucket.some((g) => isNoPracticalGroup(g.to));
    const practicalRows = bucket.filter((g) => !isNoPracticalGroup(g.to));

    if (practicalRows.length === 0) {
      // No practical rows in this group at all (e.g. current tkb.csv)
      for (const g of bucket) {
        classifiedById.set(
          g.id,
          g.thoi_khoa_bieu.map((s) => ({ ...s, isPractical: false })),
        );
      }
      continue;
    }

    if (hasTheoryRow) {
      // Kieu 2: separate theory (`to === "-"`) and practical (`to !== "-"`) rows
      for (const g of bucket) {
        const isPracRow = !isNoPracticalGroup(g.to);
        classifiedById.set(
          g.id,
          g.thoi_khoa_bieu.map((s) => ({ ...s, isPractical: isPracRow })),
        );
      }
      continue;
    }

    // Kieu 1: all rows in this nhom have `to !== "-"`
    if (bucket.length === 1) {
      const only = bucket[0];
      classifiedById.set(
        only.id,
        only.thoi_khoa_bieu.map((s) => ({ ...s, isPractical: false })),
      );
      continue;
    }

    // Find slot signatures present in EVERY row of the bucket -> common theory slots
    const signatureCounts = new Map<string, number>();
    for (const g of bucket) {
      const uniqueInGroup = new Set(g.thoi_khoa_bieu.map(slotSignature));
      for (const sig of uniqueInGroup) {
        signatureCounts.set(sig, (signatureCounts.get(sig) ?? 0) + 1);
      }
    }

    const commonSignatures = new Set<string>();
    for (const [sig, count] of signatureCounts.entries()) {
      if (count === bucket.length) {
        commonSignatures.add(sig);
      }
    }

    for (const g of bucket) {
      classifiedById.set(
        g.id,
        g.thoi_khoa_bieu.map((s) => ({
          ...s,
          isPractical: !commonSignatures.has(slotSignature(s)),
        })),
      );
    }
  }

  return groups.map((g) => ({
    ...g,
    thoi_khoa_bieu: classifiedById.get(g.id) ?? g.thoi_khoa_bieu,
  }));
}
