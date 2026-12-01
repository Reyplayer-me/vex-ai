import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

// Execute the real handler with isolated network/database dependencies. No AI
// requests or database writes are made while exercising the SSE failure path.
const source = readFileSync(new URL("../supabase/functions/quick-verdict/index.ts", import.meta.url), "utf8")
  .replace(/^import[\s\S]*?from\s+"[^"]+";\s*/gm, "");
const handlerSource = new Bun.Transpiler({ loader: "ts" }).transformSync(source);

class VexError extends Error {
  constructor(public code: string, public detail?: string, public userMessage?: string) {
    super(detail ?? code);
  }
}

async function failedRun(failure: Error, refund: "ok" | "reject" | "error", capped = true) {
  let handler: ((req: Request) => Promise<Response>) | undefined;
  let refundCalls = 0;
  const db = {
    rpc: async (name: string) => {
      if (name === "consume_rate_limit") return { data: true, error: null };
      refundCalls++;
      if (refund === "reject") throw new Error("refund unavailable");
      return { error: refund === "error" ? { message: "refund unavailable" } : null };
    },
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        gte: () => query,
        maybeSingle: async () => ({ data: null }),
      };
      return query;
    },
  };
  const dependencies = {
    serve: (callback: typeof handler) => { handler = callback; },
    aiToolCall: async () => { throw failure; },
    asData: (text: string) => text,
    cleanText: () => null,
    clientIp: () => "test-ip",
    corsHeaders: {},
    DATA_RULE: "",
    fail: () => new Response(null, { status: 400 }),
    friendly: (code: string) => code === "busy"
      ? "The board is busy right now. Please try again in a minute."
      : "Something went wrong on our side. Please try again.",
    getUser: async () => null,
    hasAccess: async () => false,
    isAdmin: async () => false,
    randomToken: () => "test-token",
    salt: () => "test-salt",
    serviceClient: () => db,
    sha256: async () => "test-hash",
    VexError,
    webSearch: async () => [],
    buildResult: () => ({}),
    precheck: () => null,
    RUN_LIMITS: { anon: 3, user: 10, approved: 30 },
    runLimitPlan: () => capped ? { keys: ["test-key"], limits: [3] } : null,
  };
  new Function(...Object.keys(dependencies), handlerSource)(...Object.values(dependencies));
  if (!handler) throw new Error("Handler was not registered");
  const response = await handler(new Request("https://example.test/quick-verdict", {
    method: "POST",
    body: JSON.stringify({ idea: "Invoice tracking for independent plumbers", visitorId: "test-visitor" }),
  }));
  const wire = await response.text(); // Must finish cleanly, not reject during close.
  const events = wire.trim().split("\n\n").map((block) => ({
    event: block.match(/^event: (.+)$/m)?.[1],
    data: JSON.parse(block.match(/^data: (.+)$/m)?.[1] ?? "null"),
  }));
  return { events, refundCalls };
}

describe("quick-verdict SSE failures", () => {
  for (const status of [402, 429]) {
    for (const refund of ["ok", "reject", "error"] as const) {
      test(`gateway ${status} emits busy before closing even with refund ${refund}`, async () => {
        const { events, refundCalls } = await failedRun(new VexError("busy", `AI gateway ${status}`), refund);
        expect(events.map((event) => event.event)).toEqual(["stage", "error"]);
        expect(events[0].data.stage).toBe("screening");
        expect(events[1].data).toEqual({
          error: "busy",
          message: "The board is busy right now. Please try again in a minute.",
          retryable: true,
        });
        expect(refundCalls).toBe(1);
      });
    }
  }
  test("unexpected failures still emit internal when the refund throws", async () => {
    const { events } = await failedRun(new Error("unexpected failure"), "reject");
    expect(events.map((event) => event.event)).toEqual(["stage", "error"]);
    expect(events[1].data.error).toBe("internal");
  });
  test("uncapped runs emit errors without refunding", async () => {
    const { events, refundCalls } = await failedRun(new VexError("busy"), "reject", false);
    expect(events[1].data.error).toBe("busy");
    expect(refundCalls).toBe(0);
  });
  test("rejected input preserves its specific error when refunding fails", async () => {
    const { events } = await failedRun(new VexError("rejected_input", "screen", "Try a different idea."), "reject");
    expect(events[1].data).toEqual({ error: "rejected_input", message: "Try a different idea.", retryable: false });
  });
});