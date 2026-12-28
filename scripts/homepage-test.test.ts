import { describe, expect, it } from "bun:test";
import { HOMEPAGE_TEST, showsSampleVerdict } from "../src/lib/homepage-test";

const from = Date.parse(HOMEPAGE_TEST.from);
const day = 24 * 3600_000;

describe("homepage sample verdict test", () => {
  it("is off before and after the test", () => {
    expect(showsSampleVerdict(from - 1)).toBe(false);
    expect(showsSampleVerdict(Date.parse(HOMEPAGE_TEST.to))).toBe(false);
  });
  it("switches at midnight UTC, starting on", () => {
    expect(showsSampleVerdict(from)).toBe(true);
    expect(showsSampleVerdict(from + day - 1)).toBe(true);
    expect(showsSampleVerdict(from + day)).toBe(false);
  });
  it("gives each arm every weekday once", () => {
    const days = Array.from({ length: 14 }, (_, i) => new Date(from + i * day));
    const weekdays = (on: boolean) => new Set(days.filter((d) => showsSampleVerdict(d) === on).map((d) => d.getUTCDay())).size;
    expect(weekdays(true)).toBe(7);
    expect(weekdays(false)).toBe(7);
  });
});
