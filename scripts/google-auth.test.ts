import { describe, expect, test } from "bun:test";
import { googleErrorMessage, safePostAuthPath } from "../src/lib/google-auth";

describe("Google sign-in return paths", () => {
  test("keeps the saved report unlock destination", () => {
    expect(safePostAuthPath("/idea/abc-123?unlock=1")).toBe("/idea/abc-123?unlock=1");
  });

  test("keeps the saved ideas destination", () => {
    expect(safePostAuthPath("/ideas")).toBe("/ideas");
  });

  test("rejects external and protocol-relative destinations", () => {
    expect(safePostAuthPath("https://example.com/steal")).toBe("/ideas");
    expect(safePostAuthPath("//example.com/steal")).toBe("/ideas");
  });
});

describe("Google sign-in recovery messages", () => {
  test("explains how to recover a blocked popup", () => {
    expect(googleErrorMessage(new Error("Popup was blocked"))).toContain("Allow pop-ups");
  });

  test("does not report a cancelled attempt as a technical failure", () => {
    expect(googleErrorMessage(new Error("Sign in was cancelled"))).toContain("cancelled");
  });

  test("offers a fresh attempt after a state mismatch", () => {
    expect(googleErrorMessage(new Error("State is invalid"))).toContain("attempt expired");
  });
});
