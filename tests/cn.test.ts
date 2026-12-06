import { describe, expect, it } from "vitest";
import { cn } from "../src/lib/cn";

describe("cn (custom tailwind-merge)", () => {
  it("preserves text color classes alongside custom design-kit font-size utilities", () => {
    const primarySmall = cn(
      "bg-primary text-primary-foreground",
      "h-7 px-2.5 text-micro",
    );
    expect(primarySmall).toContain("text-primary-foreground");
    expect(primarySmall).toContain("text-micro");

    const errorCompact = cn("text-status-error", "text-compact");
    expect(errorCompact).toContain("text-status-error");
    expect(errorCompact).toContain("text-compact");

    const mutedNano = cn("text-muted-foreground", "text-nano");
    expect(mutedNano).toContain("text-muted-foreground");
    expect(mutedNano).toContain("text-nano");
  });

  it("still deduplicates conflicting font-size classes", () => {
    const merged = cn("text-compact", "text-micro");
    expect(merged).toBe("text-micro");
  });
});
