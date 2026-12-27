import { describe, expect, test } from "bun:test";
import { shortenIdea, wrap } from "../src/lib/share-card";

describe("shortenIdea", () => {
  test("leaves an idea within the limit alone, apart from spacing", () => {
    expect(shortenIdea("  An app\n for   dog owners ")).toBe("An app for dog owners");
    expect(shortenIdea("a".repeat(80))).toBe("a".repeat(80));
  });
  test("ends on a whole word", () => {
    expect(shortenIdea("Match dog owners nearby", 14)).toBe("Match dog…");
  });
  test("keeps a word that ends exactly at the limit", () => {
    expect(shortenIdea("Match dog owners nearby", 17)).toBe("Match dog owners…");
  });
  test("drops punctuation left before the ellipsis", () => {
    expect(shortenIdea("Walks, sitting, grooming and more", 18)).toBe("Walks, sitting…");
  });
  test("cuts inside one very long word", () => {
    expect(shortenIdea("a".repeat(100))).toBe(`${"a".repeat(79)}…`);
    expect(shortenIdea(`See ${"a".repeat(100)}`)).toBe(`See ${"a".repeat(75)}…`);
  });
  test("never cuts an emoji in half", () => {
    expect(shortenIdea("🐶".repeat(100), 10)).toBe(`${"🐶".repeat(9)}…`);
  });
});

describe("wrap", () => {
  // One unit wide per character.
  const ctx = { measureText: (s: string) => ({ width: [...s].length }) as TextMetrics };

  test("keeps every word when the text fits", () => {
    expect(wrap(ctx, "one two three", 7, 3)).toEqual(["one two", "three"]);
  });
  test("ends on a whole word when it drops lines, with room for the ellipsis", () => {
    expect(wrap(ctx, "one two three four", 7, 1)).toEqual(["one…"]);
    expect(wrap(ctx, "one two three four", 8, 1)).toEqual(["one two…"]);
  });
  test("splits a word wider than a line instead of running off the card", () => {
    expect(wrap(ctx, "see abcdefghij ok", 5, 4)).toEqual(["see", "abcde", "fghij", "ok"]);
    expect(wrap(ctx, "abcdefghij", 5, 1)).toEqual(["abcd…"]);
  });
});
