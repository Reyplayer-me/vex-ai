import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { quickVerdictSchema } from "../src/types/verdict.ts";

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
    MONEY_RULE: "",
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
    MAX_SHORTLIST: 6,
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

// Loads a shared module's real code without its imports, which Bun can't fetch.
function load(file: string, names: string[], deps: Record<string, unknown> = {}) {
  const code = readFileSync(new URL(`../supabase/functions/_shared/${file}`, import.meta.url), "utf8")
    .replace(/^import[\s\S]*?from\s+"[^"]+";\s*/gm, "")
    .replace(/^export /gm, "");
  const js = new Bun.Transpiler({ loader: "ts" }).transformSync(`${code}\nglobalThis.__exports = { ${names.join(", ")} };`);
  new Function(...Object.keys(deps), js)(...Object.values(deps));
  return (globalThis as unknown as { __exports: Record<string, unknown> }).__exports;
}

// Bilingual news feed, 24 Dec 2026: the risks named Ground News, the list didn't.
async function newsRun(groundNewsExists: boolean, ownSite?: { title: string; url: string; content: string }[] | null) {
  const vex = load("vex.ts", ["asData", "clampScore", "cleanList", "cleanText", "corsHeaders", "DATA_RULE", "fail", "friendly", "MONEY_RULE", "VexError"]);
  const rules = load("verdict-rules.ts", ["addPrices", "buildResult", "cleanProducts", "combineVotes", "findOwnProduct", "isOwnProduct", "isOwnSite", "isPartnerPage", "listRiskRivals", "MAX_SHORTLIST", "mentions", "ownFigures", "ownSitePage", "precheck", "priceSources", "rejectedRivals", "showsPrice", "statedDomain", "weaklyLinked"], vex);
  const page = (name: string, url: string) => ({ title: name, url, content: `${name} is a news app.` });
  const pages = [page("Echosphere", "https://echosphere.example/"), page("Calm Brief", "https://calmbrief.example/"), page("Google News", "https://news.google.com/")];
  const queries: string[] = [];
  let handler: ((req: Request) => Promise<Response>) | undefined;
  const query: Record<string, unknown> = {
    maybeSingle: async () => ({ data: null }),
    upsert: async () => ({ error: null }),
    single: async () => ({ data: { id: "test-id", created_at: "2026-12-24" }, error: null }),
  };
  for (const step of ["select", "eq", "gte", "insert"]) query[step] = () => query;
  const board = {
    band: "needs_change",
    scores: { problem_clarity: 7, market_demand: 7, execution_difficulty: 5, differentiation: 5 },
    one_liner: "Bilingual readers are underserved.",
    top_risks: ["Ground News already compares coverage.", "Google News is free.", "Translation costs."],
    rivals_in_risks: [{ name: "Ground News", source_id: "", difference: "Not bilingual." }],
    killer_question: "Who pays?",
    competitors: pages.map((p, i) => ({ name: p.title, source_id: `C${i + 1}`, pricing: "", difference: "x" })),
    confidence: "high",
  };
  const dependencies = {
    ...vex,
    ...rules,
    serve: (callback: typeof handler) => { handler = callback; },
    aiToolCall: async ({ toolName }: { toolName: string }) =>
      toolName === "prepare_research" ? { status: "ok", short_name: "bilingual news feed", known_products: ["Ground News"] }
      : toolName === "shortlist_products" ? { products: [] }
      : board,
    webSearch: async (q: string) => {
      if (q.includes(" alternatives ") || q.includes(" pricing plans ")) return []; // covered by their own tests below
      queries.push(q);
      // ownSite: the first searches find only an article; this is what the own-site search returns.
      if (ownSite !== undefined) {
        if (q.endsWith("official website")) return ownSite;
        return [...pages, { ...page("Ground News", "https://www.facebook.com/fb-answers/news-apps"), title: "Facebook" }];
      }
      return !q.startsWith("Ground News") ? pages : groundNewsExists ? [page("Ground News", "https://ground.news/")] : [];
    },
    webExtract: async () => [],
    clientIp: () => "test-ip",
    getUser: async () => null,
    hasAccess: async () => false,
    isAdmin: async () => false,
    randomToken: () => "test-token",
    salt: () => "test-salt",
    sha256: async () => "test-hash",
    serviceClient: () => ({ from: () => query }),
    RUN_LIMITS: {},
    runLimitPlan: () => null,
  };
  new Function(...Object.keys(dependencies), handlerSource)(...Object.values(dependencies));
  const response = await handler!(new Request("https://example.test/quick-verdict", {
    method: "POST",
    body: JSON.stringify({ idea: "A bilingual local and world news feed", visitorId: "test-visitor" }),
  }));
  const last = (await response.text()).trim().split("\n\n").at(-1) ?? "";
  expect(last).toStartWith("event: result");
  const { result } = JSON.parse(last.match(/^data: (.+)$/m)![1]);
  return { result, lookups: queries.filter((q) => q.startsWith("Ground News")) };
}

describe("quick-verdict rivals named in the risks", () => {
  test("a rival the first searches missed is looked up once and listed with its link", async () => {
    const { result, lookups } = await newsRun(true);
    expect(lookups).toEqual(["Ground News bilingual news feed"]);
    expect(result.competitors.map((c: { name: string }) => c.name)).toEqual(["Echosphere", "Google News", "Ground News"]);
    expect(result.competitors[2].url).toBe("https://ground.news/");
    expect(result.sources.at(-1)).toEqual({ id: "N1", title: "Ground News", url: "https://ground.news/" });
    expect(quickVerdictSchema.safeParse(result).error).toBeUndefined(); // the site accepts it
  });
  test("a rival no search can back is not listed", async () => {
    const { result } = await newsRun(false);
    expect(result.competitors.map((c: { name: string }) => c.name)).toEqual(["Echosphere", "Calm Brief", "Google News"]);
  });
});

describe("quick-verdict competitor links", () => {
  const home = { title: "Ground News", url: "https://ground.news/", content: "Compare how news outlets cover a story." };
  const ground = (r: { competitors: { name: string; url: string }[] }) => r.competitors.find((c) => c.name === "Ground News")?.url;
  test("a rival found only in an article is linked to its own site", async () => {
    const { result, lookups } = await newsRun(true, [home]);
    expect(lookups).toEqual(["Ground News bilingual news feed official website"]); // one extra search, only for the weak link
    expect(ground(result)).toBe("https://ground.news/");
    expect(result.sources.at(-1)).toEqual({ id: "N1", title: "Ground News", url: "https://ground.news/" });
    expect(quickVerdictSchema.safeParse(result).error).toBeUndefined();
  });
  test("the article link stays when the search fails or finds no own site", async () => {
    for (const found of [null, [], [{ ...home, url: "https://reviews.example/ground-news" }]]) {
      const { result } = await newsRun(true, found);
      expect(ground(result)).toBe("https://www.facebook.com/fb-answers/news-apps");
      expect(result.sources.some((s: { id: string }) => s.id.startsWith("N"))).toBe(false);
    }
  });
});

// Two real misses from 27 Dec 2026. Privyr: no search found it. FlowSavvy: found, then left off a shortlist of four.
type Page = { title: string; url: string; content: string };
async function rivalRun({ known, alternatives, shortlist = [], prices = [], priceSearch = [], siteSearch = [], extract = {} }: {
  known: string[]; alternatives: Page[] | null; shortlist?: string[];
  prices?: unknown; priceSearch?: Page[] | null; siteSearch?: Page[] | null; extract?: Record<string, string>;
}) {
  const vex = load("vex.ts", ["asData", "clampScore", "cleanList", "cleanText", "corsHeaders", "DATA_RULE", "fail", "friendly", "MONEY_RULE", "VexError"]);
  const rules = load("verdict-rules.ts", ["addPrices", "buildResult", "cleanProducts", "combineVotes", "findOwnProduct", "isOwnProduct", "isOwnSite", "isPartnerPage", "listRiskRivals", "MAX_SHORTLIST", "mentions", "ownFigures", "ownSitePage", "precheck", "priceSources", "rejectedRivals", "showsPrice", "statedDomain", "weaklyLinked"], vex);
  const queries: string[] = [];
  const prompts: Record<string, string> = {};
  let handler: ((req: Request) => Promise<Response>) | undefined;
  const query: Record<string, unknown> = {
    maybeSingle: async () => ({ data: null }),
    upsert: async () => ({ error: null }),
    single: async () => ({ data: { id: "test-id", created_at: "2026-12-27" }, error: null }),
  };
  for (const step of ["select", "eq", "gte", "insert"]) query[step] = () => query;
  const dependencies = {
    ...vex,
    ...rules,
    serve: (callback: typeof handler) => { handler = callback; },
    aiToolCall: async ({ toolName, user }: { toolName: string; user: string }) => {
      prompts[toolName] = user;
      if (toolName === "prepare_research") return { status: "ok", short_name: "lead alert app", known_products: known };
      if (toolName === "shortlist_products") return { products: shortlist.map((name) => ({ name, domain: "" })) };
      if (toolName === "read_prices") {
        if (prices instanceof Error) throw prices;
        return { prices };
      }
      return {
        band: "needs_change",
        scores: { problem_clarity: 7, market_demand: 7, execution_difficulty: 5, differentiation: 5 },
        one_liner: "Speed to lead matters.",
        top_risks: ["Free tools exist.", "Low loyalty.", "Meta can change its rules."],
        rivals_in_risks: [],
        killer_question: "Why not a free alert?",
        competitors: [{ name: "Privyr", source_id: "C2", pricing: "", difference: "x" }],
        confidence: "high",
      };
    },
    webSearch: async (q: string) => {
      queries.push(q);
      if (q.includes(" alternatives ")) return alternatives;
      if (q.includes(" pricing plans ")) return priceSearch;
      if (q.endsWith("official website")) return siteSearch;
      return [{ title: "Roofing leads", url: "https://roofing.example/", content: "Leads for roofers." }];
    },
    webExtract: async (urls: string[]) => urls.filter((url) => extract[url]).map((url) => ({ url, content: extract[url] })),
    clientIp: () => "test-ip",
    getUser: async () => null,
    hasAccess: async () => false,
    isAdmin: async () => false,
    randomToken: () => "test-token",
    salt: () => "test-salt",
    sha256: async () => "test-hash",
    serviceClient: () => ({ from: () => query }),
    RUN_LIMITS: {},
    runLimitPlan: () => null,
  };
  new Function(...Object.keys(dependencies), handlerSource)(...Object.values(dependencies));
  const response = await handler!(new Request("https://example.test/quick-verdict", {
    method: "POST",
    body: JSON.stringify({ idea: "An app that sends ad leads to your phone", audience: "roofers", visitorId: "test-visitor" }),
  }));
  const last = (await response.text()).trim().split("\n\n").at(-1) ?? "";
  expect(last).toStartWith("event: result");
  const { result } = JSON.parse(last.match(/^data: (.+)$/m)![1]);
  expect(quickVerdictSchema.safeParse(result).error).toBeUndefined();
  return { result, queries, prompts };
}

describe("quick-verdict wider rival search", () => {
  const privyr = { title: "LeadsBridge alternatives", url: "https://lists.example/leadsbridge", content: "Privyr sends instant lead alerts." };
  test("a rival named only on an alternatives page is listed", async () => {
    const { result, queries } = await rivalRun({ known: ["LeadsBridge", "Zapier"], alternatives: [privyr] });
    expect(queries.filter((q) => q.includes("alternatives"))).toEqual(["LeadsBridge alternatives lead alert app"]); // one search only
    expect(result.competitors.map((c: { name: string }) => c.name)).toEqual(["Privyr"]);
  });
  test("no known rival means no alternatives search", async () => {
    const { result, queries } = await rivalRun({ known: [], alternatives: [privyr] });
    expect(queries.some((q) => q.includes("alternatives"))).toBe(false);
    expect(result.competitors).toEqual([]);
  });
  test("a failed alternatives search doesn't stop the verdict", async () => {
    const { result } = await rivalRun({ known: ["LeadsBridge"], alternatives: null });
    expect(result.verdict).toBe("PIVOT");
  });
  test("the board sees a fifth and sixth shortlisted product", async () => {
    const names = ["Dayrail", "Lifestack", "Motion", "Reclaim", "FlowSavvy", "Morgen"];
    const { prompts } = await rivalRun({ known: [], alternatives: null, shortlist: [...names, "Seventh"] });
    expect(prompts.board_verdict).toContain(`Likely closest products: ${names.join(", ")}\n`);
  });
});

describe("quick-verdict second look for prices and sites", () => {
  const list = { title: "LeadsBridge alternatives", url: "https://lists.example/leadsbridge", content: "Privyr sends instant lead alerts." };
  const review = { title: "Privyr pricing", url: "https://reviews.example/privyr", content: "Privyr Pro is $22 per user per month." };
  const about = { title: "Privyr", url: "https://wiki.example/privyr", content: "Privyr is a lead app. Website: www.privyr.com Founded 2018." };
  const run = (more: object) => rivalRun({ known: ["LeadsBridge"], alternatives: [list], ...more });
  const rival = (r: { competitors: { name: string; url: string; pricing: string; pricing_url: string | null }[] }) => r.competitors[0];

  test("a missing price is looked up, read and linked to its source", async () => {
    const { result } = await run({ priceSearch: [review], prices: [{ name: "Privyr", pricing: "$22/user/month", source_id: "E1" }] });
    expect(rival(result)).toMatchObject({ pricing: "$22/user/month", pricing_url: review.url });
    expect(result.sources.some((s: { url: string }) => s.url === review.url)).toBe(true);
  });
  test("a price its source doesn't show, or shows for another product, is refused", async () => {
    const other = { title: "Zapier pricing", url: "https://reviews.example/zapier", content: "Zapier is $22 per month." };
    for (const [page, pricing] of [[review, "$19.99/month"], [other, "$22/month"]] as const) {
      const { result } = await run({ priceSearch: [page], prices: [{ name: "Privyr", pricing, source_id: "E1" }] });
      expect(rival(result)).toMatchObject({ pricing: "Pricing not found in search results", pricing_url: null });
    }
  });
  test("a price from an article dated years ago is refused", async () => {
    const old = { ...review, url: "https://news.example/2009/10/01/privyr" };
    const { result } = await run({ priceSearch: [old], prices: [{ name: "Privyr", pricing: "$22/user/month", source_id: "E1" }] });
    expect(rival(result).pricing_url).toBeNull();
  });
  test("a failed second look doesn't stop the verdict", async () => {
    for (const more of [{ priceSearch: null, siteSearch: null }, { priceSearch: [review], prices: new Error("busy") }]) {
      const { result } = await run(more);
      expect(rival(result)).toMatchObject({ name: "Privyr", url: list.url, pricing_url: null });
    }
  });
  test("an address stated on a page about the rival is read, then linked", async () => {
    const { result } = await run({ siteSearch: [about], extract: { "https://privyr.com": "Privyr sends every lead to your phone with an instant alert." } });
    expect(rival(result).url).toBe("https://privyr.com");
  });
  test("a stated address that can't be read or is about something else isn't linked", async () => {
    for (const extract of [{}, { "https://privyr.com": "Privyr is a Danish bakery." }]) {
      const { result } = await run({ siteSearch: [about], extract });
      expect(rival(result).url).toBe(list.url);
    }
  });
});

// Live data product, 1 Jan 2027: a live product turned up in its own search and was listed as a rival.
async function ownProductRun(stage: "live" | "idea") {
  const vex = load("vex.ts", ["asData", "clampScore", "cleanList", "cleanText", "corsHeaders", "DATA_RULE", "fail", "friendly", "MONEY_RULE", "VexError"]);
  const rules = load("verdict-rules.ts", ["addPrices", "buildResult", "cleanProducts", "combineVotes", "findOwnProduct", "isOwnProduct", "isOwnSite", "isPartnerPage", "listRiskRivals", "MAX_SHORTLIST", "mentions", "ownFigures", "ownSitePage", "precheck", "priceSources", "rejectedRivals", "showsPrice", "statedDomain", "weaklyLinked"], vex);
  const extracts: string[][] = [];
  let prompt = "";
  let handler: ((req: Request) => Promise<Response>) | undefined;
  const query: Record<string, unknown> = {
    maybeSingle: async () => ({ data: null }),
    upsert: async () => ({ error: null }),
    single: async () => ({ data: { id: "test-id", created_at: "2027-01-01" }, error: null }),
  };
  for (const step of ["select", "eq", "gte", "insert"]) query[step] = () => query;
  // The search snippet doesn't show the figures; the home page does.
  const pages = [
    { title: "FitmentBase", url: "https://fitmentbase.example/tools", content: "FitmentBase has wheel fitment data." },
    { title: "Wheel-Size.com", url: "https://www.wheel-size.com/", content: "Wheel-Size.com is a fitment API." },
    { title: "Presswell", url: "https://presswell.example/", content: "Presswell is a PR firm." },
  ];
  const dependencies = {
    ...vex,
    ...rules,
    serve: (callback: typeof handler) => { handler = callback; },
    aiToolCall: async ({ toolName, user, onModel }: { toolName: string; user: string; onModel?: (model: string) => void }) => {
      onModel?.("test/board-model");
      if (toolName === "prepare_research") return { status: "ok", short_name: "wheel fitment database", known_products: [] };
      if (toolName === "shortlist_products") return { products: [{ name: "FitmentBase", domain: "fitmentbase.example" }, { name: "Wheel-Size.com", domain: "wheel-size.com" }] };
      if (toolName === "read_prices") return { prices: [] };
      prompt = user;
      return {
        band: "promising",
        scores: { problem_clarity: 7, market_demand: 7, execution_difficulty: 5, differentiation: 6 },
        one_liner: "One-time pricing is a real angle (C1).",
        top_risks: ["FitmentBase is close.", "Wheel-Size.com is known.", "Data goes stale."],
        rivals_in_risks: [{ name: "FitmentBase", source_id: "", difference: "x" }],
        killer_question: "Who buys twice?",
        competitors: [
          { name: "FitmentBase", source_id: "C1", pricing: "", difference: "Same data.", fit: "same_job" },
          { name: "Wheel-Size.com", source_id: "C2", pricing: "", difference: "Yearly API.", fit: "same_job" },
          { name: "Presswell", source_id: "C3", pricing: "", difference: "A PR firm, not a direct rival.", fit: "other_job" },
        ],
        confidence: "high",
      };
    },
    webSearch: async (q: string) => (q.includes(" pricing plans ") || q.endsWith("official website") ? [] : pages),
    webExtract: async (urls: string[]) => {
      extracts.push(urls);
      return urls.filter((url) => url === "https://fitmentbase.example").map((url) => ({ url, content: "23,417 Verified Records. $39 / $79 One-Time Ownership" }));
    },
    clientIp: () => "test-ip",
    getUser: async () => null,
    hasAccess: async () => false,
    isAdmin: async () => false,
    randomToken: () => "test-token",
    salt: () => "test-salt",
    sha256: async () => "test-hash",
    serviceClient: () => ({ from: () => query }),
    RUN_LIMITS: {},
    runLimitPlan: () => null,
  };
  new Function(...Object.keys(dependencies), handlerSource)(...Object.values(dependencies));
  const response = await handler!(new Request("https://example.test/quick-verdict", {
    method: "POST",
    body: JSON.stringify({ idea: "A wheel fitment database of 23,417 vehicles, sold once for $39 or $79.", stage, visitorId: "test-visitor" }),
  }));
  const last = (await response.text()).trim().split("\n\n").at(-1) ?? "";
  expect(last).toStartWith("event: result");
  const { result } = JSON.parse(last.match(/^data: (.+)$/m)![1]);
  expect(quickVerdictSchema.safeParse(result).error).toBeUndefined();
  return { result, prompt, names: result.competitors.map((c: { name: string }) => c.name), homes: extracts.flat().filter((url) => !url.endsWith("/pricing")) };
}

describe("quick-verdict own product and weak matches", () => {
  test("a live product is taken out of its own search, and a non-rival is dropped", async () => {
    const { result, prompt, names } = await ownProductRun("live");
    expect(names).toEqual(["Wheel-Size.com"]);
    expect(prompt).not.toContain("FitmentBase");
    expect(result.sources.map((s: { url: string }) => new URL(s.url).hostname)).not.toContain("fitmentbase.example");
    expect(result.one_liner).toBe("One-time pricing is a real angle.");
  });
  test("an idea that isn't live is not checked, and costs no extra page reads", async () => {
    const { names, homes } = await ownProductRun("idea");
    expect(names).toEqual(["FitmentBase", "Wheel-Size.com"]);
    expect(homes).toEqual([]);
  });
});

describe("how a verdict was made is saved with it", () => {
  test("the stage, version and model are in the result, and the site accepts them", async () => {
    for (const stage of ["live", "idea"]) {
      const { result } = await ownProductRun(stage);
      expect(result.stage).toBe(stage);
      expect(result.prompt_version).toMatch(/^v\d+$/);
      expect(result.models).toEqual(["test/board-model"]);
      expect(quickVerdictSchema.parse(result).stage).toBe(stage);
    }
  });
  test("an unexpected stage never makes a verdict unreadable", async () => {
    const { result } = await ownProductRun("live");
    expect(quickVerdictSchema.parse({ ...result, stage: "paused" }).stage).toBeUndefined();
    const { stage: _stage, prompt_version: _version, ...older } = result;
    expect(quickVerdictSchema.safeParse(older).success).toBe(true);
  });
});
