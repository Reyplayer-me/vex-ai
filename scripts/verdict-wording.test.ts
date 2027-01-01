import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { VerdictResult } from "../src/components/verdict/VerdictResult";
import type { FounderStage, QuickVerdict, Verdict } from "../src/types/verdict";

const html = (verdict: Verdict, stage: FounderStage | null) => {
  const result: QuickVerdict = {
    verdict, overall_score: 6.8,
    scores: { problem_clarity: 7, market_demand: 7, execution_difficulty: 4, differentiation: 6 },
    one_liner: "x", top_risks: ["a"], killer_question: "Who pays?", competitors: [], competitors_status: "none_found",
    regulatory_flags: [], what_would_change_my_mind: "y", confidence: "high",
  };
  return renderToStaticMarkup(createElement(VerdictResult, { idea: "An idea", result, stage }));
};

describe("the verdict speaks to where the founder is", () => {
  test("only an idea is told to build", () => {
    expect(html("PROCEED", "idea")).toContain("Build it");
    expect(html("PROCEED", "idea")).toContain("before you build");
  });
  // Seen on 1 Jan 2027: a live product opened on another device said "Build it".
  test("a live product, or one whose stage is unknown, never is", () => {
    for (const stage of ["live", null] as const) {
      for (const verdict of ["PROCEED", "PIVOT", "KILL"] as const) {
        expect(html(verdict, stage)).not.toContain("Build it");
        expect(html(verdict, stage)).not.toContain("The question to answer before you build");
      }
    }
  });
});
