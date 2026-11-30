// Run with: deno test supabase/functions/_shared/run-limits.test.ts
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ANON_IP_DAILY, RUN_LIMITS, runLimitPlan } from "./run-limits.ts";

Deno.test("anonymous visitors get 3 runs a day by visitor id, with an IP backstop", () => {
  assertEquals(RUN_LIMITS.anon, 3);
  const plan = runLimitPlan(null, false, false, "visitor-hash", "ip-hash");
  assertEquals(plan, { keys: ["v:visitor-hash", "ip:ip-hash"], limits: [3, ANON_IP_DAILY] });
});

Deno.test("signed-in users without an invite get 10 runs a day, counted by user id", () => {
  assertEquals(RUN_LIMITS.user, 10);
  const plan = runLimitPlan("user-123", false, false, "visitor-hash", "ip-hash");
  assertEquals(plan, { keys: ["u:user-123"], limits: [10] });
});

Deno.test("approved users get 30 runs a day", () => {
  assertEquals(RUN_LIMITS.approved, 30);
  const plan = runLimitPlan("user-123", false, true, "visitor-hash", "ip-hash");
  assertEquals(plan, { keys: ["u:user-123"], limits: [30] });
});

Deno.test("admins skip the daily cap entirely", () => {
  assertEquals(runLimitPlan("admin-1", true, true, "visitor-hash", "ip-hash"), null);
});
