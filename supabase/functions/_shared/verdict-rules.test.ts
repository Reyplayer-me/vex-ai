// Run with: deno test supabase/functions/_shared/verdict-rules.test.ts
import { assert, assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { addPrices, buildResult, cleanPrice, cleanProducts, combineVotes, findOwnProduct, founderCurrency, isDated, isOwnProduct, isPartnerPage, listRiskRivals, mentions, notARival, ownFigures, ownSitePage, placeInBand, precheck, priceBacked, priceHolds, priceSources, refCleaner, rejectedRivals, scoreIdea, showsPrice, statedDomain, weaklyLinked } from "./verdict-rules.ts";

const sources = [
  { id: "C1", title: "MealPrep Pal - student meal planner", url: "https://mealpreppal.example/", content: "MealPrep Pal plans cheap weekly meals." },
  { id: "C2", title: "Budget Bites app", url: "https://www.budgetbites.example/about", content: "Budget Bites helps students cook." },
  { id: "P1", title: "Budget Bites pricing", url: "https://budgetbites.example/pricing", content: "Budget Bites costs $4.99 per month." },
];

const raw = (competitors: unknown[], extra: Record<string, unknown> = {}) => ({
  band: "needs_change",
  scores: { problem_clarity: 7, market_demand: 6, execution_difficulty: 12, differentiation: -1 },
  one_liner: "Crowded, but students are underserved.",
  top_risks: ["Risk one", "Risk two", "Risk three"],
  killer_question: "Will students pay?",
  fatal_flaw: "",
  competitors,
  regulatory_flags: [],
  how_to_make_it_stronger: "Ten pre-orders.",
  confidence: "high",
  ...extra,
});

Deno.test("keeps competitors backed by a search result and uses that result's URL", () => {
  const r = buildResult(raw([{ name: "MealPrep Pal", source_id: "C1", pricing: "Free", difference: "Not local deals." }]), sources, true);
  assertEquals(r.competitors.length, 1);
  assertEquals(r.competitors[0].url, "https://mealpreppal.example/");
  assertEquals(r.competitors_status, "verified");
});

Deno.test("shows the board's advice on making the idea stronger under the name saved verdicts use", () => {
  assertEquals(buildResult(raw([]), sources, true).what_would_change_my_mind, "Ten pre-orders.");
});

Deno.test("drops competitors with no source, an unknown source, or a name the source doesn't mention", () => {
  const r = buildResult(
    raw([
      { name: "Invented Co", source_id: "", pricing: "$10", difference: "x" },
      { name: "Ghost App", source_id: "C9", pricing: "$10", difference: "x" },
      { name: "Made Up Meals", source_id: "C1", pricing: "$10", difference: "x" },
    ]),
    sources,
    true,
  );
  assertEquals(r.competitors.length, 0);
  assertEquals(r.competitors_status, "none_found");
  assertEquals(r.confidence, "medium", "no verified competitors caps confidence at medium");
});

Deno.test("only shows a price when it is backed by a pricing source", () => {
  const r = buildResult(
    raw([
      { name: "Budget Bites", source_id: "C2", pricing: "$4.99/month", pricing_source_id: "P1", difference: "x" },
      { name: "MealPrep Pal", source_id: "C1", pricing: "$2/month", difference: "x" },
    ]),
    sources,
    true,
  );
  assertEquals(r.competitors[0].pricing, "$4.99/month");
  assertEquals(r.competitors[0].pricing_url, "https://budgetbites.example/pricing");
  assertEquals(r.competitors[1].pricing, "Pricing not found in search results");
  assertEquals(r.competitors[1].pricing_url, null);
});

Deno.test("search failure means unverified competitors and low confidence", () => {
  const r = buildResult(raw([{ name: "MealPrep Pal", source_id: "C1", pricing: "", difference: "" }]), [], false);
  assertEquals(r.competitors.length, 0);
  assertEquals(r.competitors_status, "unverified");
  assertEquals(r.confidence, "low");
});

Deno.test("clamps sub-scores to 0-10 and keeps the score in the chosen band", () => {
  const r = buildResult(raw([]), sources, true);
  assertEquals(r.scores.execution_difficulty, 10);
  assertEquals(r.scores.differentiation, 0);
  assertEquals(r.verdict, "PIVOT");
  assert(r.overall_score >= 4 && r.overall_score <= 5.4);
});

Deno.test("rejects output that is missing required fields", () => {
  assertThrows(() => buildResult(raw([], { scores: { problem_clarity: 7 } }), sources, true));
  assertThrows(() => buildResult(raw([], { top_risks: ["only one"] }), sources, true));
  assertThrows(() => buildResult(raw([], { killer_question: "" }), sources, true));
});

const strong = { problem_clarity: 8.5, market_demand: 8, execution_difficulty: 4, differentiation: 7 };

Deno.test("verdict bands: under 4 KILL, 4-6.4 PIVOT, 6.5+ PROCEED", () => {
  assertEquals(scoreIdea(2.8, strong, null).verdict, "KILL");
  assertEquals(scoreIdea(4, strong, null).verdict, "PIVOT");
  assertEquals(scoreIdea(6.4, strong, null).verdict, "PIVOT");
  assertEquals(scoreIdea(6.5, strong, null).verdict, "PROCEED");
  assertEquals(scoreIdea(9.1, strong, null).overall, 9.1);
});

Deno.test("the score inside a band comes from the sub-scores, not a stock number", () => {
  // Two real ideas the board put in needs_change; it wrote 4.8 for both.
  const accounting = { problem_clarity: 9.1, market_demand: 7.8, execution_difficulty: 5.8, differentiation: 3.2 };
  const weaker = { problem_clarity: 6, market_demand: 5, execution_difficulty: 7, differentiation: 3 };
  const a = placeInBand("needs_change", accounting);
  const b = placeInBand("needs_change", weaker);
  assert(a >= 4 && a <= 6.4 && b >= 4 && b <= 6.4, "both stay a PIVOT");
  assert(a - b >= 0.5, `stronger evidence scores clearly higher (${a.toFixed(2)} vs ${b.toFixed(2)})`);
  const r = buildResult(raw([], { band: "unlikely" }), sources, true);
  assertEquals(r.verdict, "KILL");
});

Deno.test("the board's band limits the verdict whatever the sub-scores say", () => {
  const best = { problem_clarity: 10, market_demand: 10, execution_difficulty: 0, differentiation: 10 };
  const worst = { problem_clarity: 0, market_demand: 0, execution_difficulty: 10, differentiation: 0 };
  assertEquals([placeInBand("unlikely", worst), placeInBand("unlikely", best)], [2, 3.9]);
  assertEquals([placeInBand("needs_change", worst), placeInBand("needs_change", best)], [4, 6.4]);
  assertEquals(placeInBand("promising", worst), 4);
  assertEquals(placeInBand("likely", worst), 6.5);
});

// JazzySend, 1 Jan 2027: the same text showed 6.4 on most runs and 7.7 on one.
Deno.test("one vote in the next band moves the score a little, not by a whole band", () => {
  const scores = { problem_clarity: 8.5, market_demand: 7.5, execution_difficulty: 6, differentiation: 7 };
  const vote = (band: string) => buildResult(raw([], { band, scores }), sources, true);
  const score = (...bands: string[]) => combineVotes(bands.map(vote)).overall_score;
  const outcomes = [
    score("promising", "promising", "promising"),
    score("promising", "promising", "likely"),
    score("promising", "likely", "likely"),
    score("likely", "likely", "likely"),
  ];
  assertEquals(outcomes, [6.7, 6.9, 7.2, 7.4]);
});

Deno.test("an unknown band falls back to the sub-scores", () => {
  const scores = { problem_clarity: 8, market_demand: 8, execution_difficulty: 4, differentiation: 7 };
  assert(Math.abs(placeInBand("made_up", scores) - 7.35) < 1e-9, "0.3*8 + 0.25*8 + 0.25*7 + 0.2*6");
});

// The accounting sample: strong problem and demand, but differentiation 2.5.
Deno.test("no PROCEED for a near-copy, no demand, or mostly weak parts", () => {
  const accounting = { problem_clarity: 9, market_demand: 8.5, execution_difficulty: 4.5, differentiation: 2.5 };
  assertEquals(scoreIdea(7.8, accounting, null), { overall: 6.4, verdict: "PIVOT" });
  assertEquals(scoreIdea(7.5, { ...strong, market_demand: 2 }, null).verdict, "PIVOT");
  const mostlyWeak = { problem_clarity: 6, market_demand: 6, execution_difficulty: 8, differentiation: 7 };
  assertEquals(scoreIdea(7.5, mostlyWeak, null).verdict, "PIVOT");
});

Deno.test("a fatal flaw is always a KILL", () => {
  assertEquals(scoreIdea(8, strong, "Selling this is illegal."), { overall: 3.9, verdict: "KILL" });
  const r = buildResult(raw([], { band: "likely", overall_score: 7.5, fatal_flaw: "Selling this is illegal." }), sources, true);
  assertEquals([r.verdict, r.fatal_flaw], ["KILL", "Selling this is illegal."]);
});

Deno.test("precheck rejects empty, too-short and gibberish input, accepts a real idea", () => {
  assert(precheck("hi") !== null);
  assert(precheck("!!!! ???? #### $$$$ %%%% ^^^^ &&&& ****") !== null);
  assert(precheck("aaaaaaaaaaaaaaaaaaaaaaaa bbb ccc") !== null);
  assertEquals(precheck("An app that plans cheap weekly meals for students."), null);
});

// FollowDesk, 22 Dec 2026: rivals named in one list page were dropped, and prices went missing.
const invoiceSources = [
  { id: "C1", title: "Best invoice reminder tools", url: "https://reviews.example/best", content: "Chaser, Xero and QuickBooks all send automatic invoice reminders." },
  { id: "P1", title: "Xero pricing page", url: "https://www.xero.com/pricing", content: "Xero Starter $29 per month. Standard $46 per month." },
];

Deno.test("keeps several competitors from one page and links to a product's own site", () => {
  const r = buildResult(
    raw([
      { name: "Xero", source_id: "C1", pricing: "$29 per month", pricing_source_id: "P1", difference: "Reminders built in." },
      { name: "QuickBooks", source_id: "C1", pricing: "Pricing not found", difference: "Reminders built in." },
      { name: "Chaser", source_id: "C1", pricing: "$50/month", pricing_source_id: "P1", difference: "x" },
      { name: "xero", source_id: "P1", pricing: "$46 per month", difference: "repeat" },
    ]),
    invoiceSources,
    true,
  );
  assertEquals(r.competitors.map((c: { name: string }) => c.name), ["Xero", "QuickBooks", "Chaser"]);
  assertEquals(r.competitors[0].url, "https://www.xero.com/pricing");
  assertEquals(r.competitors[0].pricing, "$29 per month");
  assertEquals(r.competitors[1].url, "https://reviews.example/best");
  assertEquals(r.competitors[2].pricing, "Pricing not found in search results", "another product's page can't back a price");
});

Deno.test("a price needs every figure and the currency in its source", () => {
  const xero = invoiceSources[1];
  assert(priceBacked("$29 - $46/month", "Xero", xero));
  assert(!priceBacked("$39/month", "Xero", xero), "wrong figure");
  assert(!priceBacked("£29/month", "Xero", xero), "wrong currency");
  assert(!priceBacked("Free", "Xero", xero), "no free plan on the page");
  assert(!priceBacked("Pricing not found", "Xero", xero));
  assert(showsPrice("from 9 EUR a month") && showsPrice("£9") && !showsPrice("Contact us for 24 hour support"));
});

Deno.test("finds the price in the competitor's own source when no pricing source is named", () => {
  const r = buildResult(raw([{ name: "Xero", source_id: "P1", pricing: "$29 per month", difference: "x" }]), invoiceSources, true);
  assertEquals([r.competitors[0].pricing, r.competitors[0].pricing_url], ["$29 per month", "https://www.xero.com/pricing"]);
});

// AI meeting stand-in, 22 Dec 2026: "9 pounds per meeting" came back as "$9/meeting".
Deno.test("keeps the founder's currency without touching competitor prices", () => {
  const seen = [{ content: "Meetsh costs $9.99 a month. Others charge $15 a month." }];
  const fix = founderCurrency("First meeting free, then 9 pounds per meeting.", seen);
  assertEquals(fix("The $9/meeting price is high next to $15/month or $9.99."), "The £9/meeting price is high next to $15/month or $9.99.");
  assertEquals(founderCurrency("It costs £1,200 or €30.", seen)("$1,200 and $30"), "£1,200 and €30");
  assertEquals(founderCurrency("A £15 plan", seen)("$15 a month"), "$15 a month", "a source shows $15, so leave it");
  assertEquals(founderCurrency("A $9 plan", seen)("$9 a month"), "$9 a month");
  const r = buildResult(raw([], { top_risks: ["$9 per meeting is high", "b", "c"] }), seen.map((s) => ({ ...s, id: "C1", title: "", url: "https://a.example" })), true, "then 9 pounds per meeting");
  assertEquals(r.top_risks[0], "£9 per meeting is high");
});

Deno.test("cleans the shortlist: bare domains, no repeats, at most six", () => {
  assertEquals(
    cleanProducts([
      { name: "Xero", domain: "https://www.xero.com/us/pricing" },
      { name: "XERO", domain: "xero.com" },
      { name: "Odd", domain: "localhost:8080" },
      { name: "IP", domain: "127.0.0.1" },
      { name: "", domain: "a.com" },
      { name: "B", domain: "b.io" },
      { name: "C", domain: "c.io" },
      { name: "D", domain: "d.io" },
      { name: "E", domain: "e.io" },
    ]),
    [
      { name: "Xero", host: "xero.com" }, { name: "Odd", host: "" }, { name: "IP", host: "" },
      { name: "B", host: "b.io" }, { name: "C", host: "c.io" }, { name: "D", host: "d.io" },
    ],
  );
  assertEquals(cleanProducts("nope"), []);
});

Deno.test("never returns more than 3 competitors, the most the site accepts", () => {
  const list = ["Chaser", "Xero", "QuickBooks", "Starter"].map((name) => ({ name, source_id: name === "Starter" ? "P1" : "C1", pricing: "", difference: "" }));
  assertEquals(buildResult(raw(list), invoiceSources, true).competitors.length, 3);
});

Deno.test("a real product cited to the wrong result is kept, an invented one is not", () => {
  const list = [
    { name: "Xero (accounting)", source_id: "C9", pricing: "$29 per month", pricing_source_id: "C1", difference: "" },
    { name: "Nowhere App", source_id: "C1", pricing: "", difference: "" },
  ];
  const r = buildResult(raw(list), invoiceSources, true);
  assertEquals(r.competitors.map((c: { name: string; pricing: string }) => [c.name, c.pricing]), [["Xero", "$29 per month"]]);
});

Deno.test("product names must match whole words", () => {
  const page = (content: string) => ({ url: "https://news.example", content });
  assert(!mentions("Ada", page("Based in Canada")));
  assert(mentions("Ada", page("Ada answers support chats")));
  assert(!mentions("Astro", page("AstroPrint pricing plans")));
  assert(mentions("Fireflies.ai", page("Try Fireflies AI today")));
  assert(mentions("Budget Bites", { url: "https://budgetbites.example", content: "" }));
});

// 22 Dec 2026: a Fireflies price linked to a lookalike domain instead of fireflies.ai.
Deno.test("uses the official site for the link and price, not a lookalike", () => {
  const pages = [
    { id: "P1", title: "Fee", url: "https://www.firefliesai.org/fee", content: "Fireflies.ai costs $10 a month" },
    { id: "P2", title: "Pricing", url: "https://fireflies.ai/pricing", content: "Fireflies.ai Pro $10 a month" },
  ];
  const r = buildResult(raw([{ name: "Fireflies.ai", source_id: "P1", pricing: "$10 a month", pricing_source_id: "P1", difference: "" }]), pages, true, "", [{ name: "Fireflies.ai", host: "fireflies.ai" }]);
  assertEquals([r.competitors[0].url, r.competitors[0].pricing_url], ["https://fireflies.ai/pricing", "https://fireflies.ai/pricing"]);
});

Deno.test("a split board averages, and KILL needs every vote", () => {
  const vote = (overall_score: number, competitors: unknown[] = []) => ({
    ...buildResult(raw(competitors, { one_liner: `said at ${overall_score}` }), invoiceSources, true),
    overall_score,
    verdict: (overall_score >= 6.5 ? "PROCEED" : overall_score < 4 ? "KILL" : "PIVOT") as "PROCEED" | "PIVOT" | "KILL",
  });
  const outcome = (...scores: number[]) => {
    const r = combineVotes(scores.map((n) => vote(n)));
    return [r.verdict, r.overall_score, r.one_liner];
  };
  // The meeting stand-in, 22 Dec 2026: 4.9, 3.0 and 3.2 on the same evidence.
  assertEquals(outcome(3, 4.9, 3.2), ["PIVOT", 4, "said at 4.9"], "words come from a vote with the same verdict");
  assertEquals(outcome(3, 2.8, 3.2), ["KILL", 3, "said at 3"]);
  assertEquals(outcome(6.2, 6.3, 6.6), ["PIVOT", 6.4, "said at 6.3"], "one keen vote only counts for its share");
  assertEquals(outcome(6.4, 6.4, 7.2), ["PROCEED", 6.7, "said at 7.2"], "no cliff at 6.4");
  assertEquals(outcome(7, 7.4, 6.2), ["PROCEED", 6.9, "said at 7"]);
  assertEquals(outcome(5.1), ["PIVOT", 5.1, "said at 5.1"], "works when only one vote came back");
  const xero = { name: "Xero", source_id: "P1", pricing: "$29 per month", difference: "" };
  const chaser = { name: "Chaser", source_id: "C1", pricing: "", difference: "" };
  const r = combineVotes([vote(5), vote(4.8, [chaser]), vote(5.2, [xero, chaser])]);
  assertEquals(r.competitors.map((c: { name: string }) => c.name), ["Xero", "Chaser"]);
  assertEquals(r.vote_scores, [5, 4.8, 5.2]);
});

// Bilingual news feed, 24 Dec 2026: the risks named Ground News, the competitor list didn't.
const newsSources = [
  { id: "C1", title: "Echosphere", url: "https://echosphere.example/", content: "Echosphere is a world news app." },
  { id: "C2", title: "The Brief", url: "https://thebrief.example/", content: "The Brief: Calm News is a quiet news app." },
  { id: "C3", title: "Google News", url: "https://news.google.com/", content: "Google News has local and world news. Free." },
];
const groundNews = { id: "C4", title: "Ground News", url: "https://ground.news/", content: "Ground News compares how outlets cover a story." };
const row = (name: string, source_id: string) => ({ name, source_id, pricing: "", difference: `not ${name}` });
const otherThree = [row("Echosphere", "C1"), row("The Brief: Calm News", "C2"), row("Google News", "C3")];
const newsRisks = ["Ground News already compares coverage.", "Google News is free.", "Translation costs."];
const names = (r: { competitors: { name: string }[] }) => r.competitors.map((c) => c.name);

Deno.test("a sourced rival named in the risks takes the place of one the risks don't name", () => {
  const all = [...newsSources, groundNews];
  const ground = row("Ground News", "C4");
  // Left out by the board (only noted as a risk), or cut because it was listed fourth.
  for (const competitors of [otherThree, [...otherThree, ground]]) {
    const before = buildResult(raw(competitors, { top_risks: newsRisks }), all, true);
    assert(!names(before).includes("Ground News"));
    const { result, unsourced } = listRiskRivals(before, [...competitors, ground], all);
    assertEquals(names(result), ["Echosphere", "Google News", "Ground News"]);
    assertEquals(result.competitors[2].url, "https://ground.news/");
    assertEquals(result.competitors[2].difference, "not Ground News");
    assertEquals(unsourced, []);
  }
});

Deno.test("a rival isn't lost when the risks and the list come from different votes", () => {
  const all = [...newsSources, groundNews];
  const words = buildResult(raw([row("Ground News", "C4")], { top_risks: newsRisks }), all, true);
  const longer = buildResult(raw(otherThree), all, true);
  const combined = combineVotes([words, longer]);
  assertEquals([combined.top_risks[0], names(combined).includes("Ground News")], [newsRisks[0], false]);
  assert(names(listRiskRivals(combined, [row("Ground News", "C4")], all).result).includes("Ground News"));
});

Deno.test("a rival no result names is reported for lookup, never listed without a source", () => {
  const phrase = { id: "R1", title: "Reporting", url: "https://press.example/a", content: "They do on-the-ground news reporting." };
  const before = buildResult(raw(otherThree, { top_risks: newsRisks }), [...newsSources, phrase], true);
  const missed = listRiskRivals(before, [{ name: "Ground News" }], [...newsSources, phrase]);
  assertEquals([missed.unsourced, names(missed.result)], [["Ground News"], names(before)]);
  const found = listRiskRivals(before, [{ name: "Ground News" }], [...newsSources, phrase, { ...groundNews, id: "N1" }]);
  assertEquals([found.unsourced, found.result.competitors[2].url], [[], "https://ground.news/"]);
});

Deno.test("only rivals the risks really name are added, once each, and never more than 3", () => {
  const all = [...newsSources, groundNews];
  const before = buildResult(raw(otherThree, { top_risks: ["The Brief is calm.", "Getting on-the-ground news is slow.", "Google News is free."] }), all, true);
  const { result, unsourced } = listRiskRivals(before, [{ name: "Ground News" }, { name: "The Brief" }, { name: "Google" }], all);
  assertEquals([names(result), unsourced], [names(before), []], "a phrase, a shorter name and a parent company add nothing");
  const busy = buildResult(raw(otherThree, { top_risks: ["Ground News, Echosphere and Google News exist.", "The Brief: Calm News too.", "c"] }), all, true);
  assertEquals(names(listRiskRivals(busy, [{ name: "Ground News" }], all).result), ["Echosphere", "Google News", "Ground News"]);
});

Deno.test("nothing is listed when the search failed", () => {
  const before = buildResult(raw([], { top_risks: newsRisks }), [], false);
  assertEquals(listRiskRivals(before, [{ name: "Ground News" }], []), { result: before, unsourced: [] });
});

Deno.test("only links to pages about a product count as weak", () => {
  const link = (name: string, url: string) => ({ name, url, pricing: "", pricing_url: null, difference: "" });
  const store = "https://apps.apple.com/app/the-balanced-news/id1";
  const list = [
    link("Ground News", "https://www.facebook.com/fb-answers/news-apps"),
    link("AllSides", "https://www.allsides.com/blog/yahoo"),
    link("The Balanced News", store),
    link("Google News", "https://news.google.com/"),
    link("Tidy", "https://gettidy.example/"),
    link("Google", "https://apps.apple.com/app/other/id2"),
  ];
  const titles = [{ id: "C1", title: "The Balanced News App - App Store", url: store, content: "" }];
  assertEquals(weaklyLinked(list, titles, [{ name: "Tidy", host: "gettidy.example" }]), ["Ground News", "Google"]);
});

Deno.test("a product's own site must match its name and the idea's subject", () => {
  const page = (title: string, url: string, content = "") => ({ title, url, content });
  const find = (name: string, pages: ReturnType<typeof page>[], products: { name: string; host: string }[] = []) =>
    ownSitePage(name, pages, "news app for immigrants", products)?.url ?? null;
  const home = page("Ground News", "https://ground.news/");
  assertEquals(find("Ground News", [page("Ground News blog", "https://ground.news/blog/a"), home]), home.url);
  assertEquals(find("Google News", [page("Google News", "https://news.google.com/")]), "https://news.google.com/");
  assertEquals(find("Metro", [page("Metro", "https://metro.co.uk/", "UK news.")]), "https://metro.co.uk/");
  // Someone else's site: a review, a longer name, a hosted blog, or a company that only shares the name.
  assertEquals(find("Ground News", [page("Ground News review", "https://reviews.example/ground-news")]), null);
  assertEquals(find("Arrived", [page("Arrived Homes", "https://arrivedhomes.com/", "News on homes.")]), null);
  assertEquals(find("Arrived", [page("Arrived", "https://arrived.wordpress.com/", "News.")]), null);
  assertEquals(find("Arrived", [page("Arrived", "https://arrived.com/", "Invest in rental homes with our app.")]), null);
  // The shortlisted domain is the only one accepted when there is one.
  const arrived = [{ name: "Arrived", host: "arrived.example" }];
  assertEquals(find("Arrived", [page("Arrived", "https://arrived.com/", "News."), page("Arrived", "https://arrived.example/")], arrived), "https://arrived.example/");
});

Deno.test("finds the address a page states for a product, only when it is exactly the name", () => {
  const page = (content: string) => [{ title: "Ground News", url: "https://wiki.example/", content }];
  assertEquals(statedDomain("Ground News", page("Parent: Snapwise. Website: www.ground.news Launched: 2018")), "ground.news");
  assertEquals(statedDomain("Ground News", page("See https://ground.news/about.")), "ground.news");
  assertEquals(statedDomain("Ground News", page("Mail hi@ground.news or visit groundnewsreviews.com")), null);
  assertEquals(statedDomain("Morgen", page("Website: www.ground.news")), null);
});

// FlowSavvy, 28 Dec 2026: its own page said $14, a directory said $5, and the verdict showed $5.
const flow = [
  { id: "C1", title: "FlowSavvy Pricing 2026", url: "https://directory.example/flowsavvy", content: "FlowSavvy Pro is $5 per month billed yearly." },
  { id: "P1", title: "FlowSavvy pricing page", url: "https://flowsavvy.app/pricing", content: "FlowSavvy Free: 5 task lists. Pro $14 USD per month, $10 USD per month billed yearly." },
];

Deno.test("a product's own pricing page beats a directory", () => {
  const products = [{ name: "FlowSavvy", host: "flowsavvy.app" }];
  assertEquals(priceSources("FlowSavvy", flow, products).map((r) => r.id), ["P1"]);
  const price = (pricing: string, id: string) =>
    buildResult(raw([{ name: "FlowSavvy", source_id: "C1", pricing, pricing_source_id: id, difference: "" }]), flow, true, "", products).competitors[0];
  assertEquals(price("$5/month billed yearly", "C1").pricing_url, null); // "5 task lists" isn't a price
  assertEquals([price("$14/month", "P1").pricing, price("$14/month", "P1").pricing_url], ["$14/month", "https://flowsavvy.app/pricing"]);
  const [filled] = addPrices([price("$5/month billed yearly", "C1")], [{ name: "FlowSavvy", pricing: "$5/month", source_id: "C1" }], flow, products);
  assertEquals(filled.pricing_url, null);
});

Deno.test("only an old year in the title or address makes a page dated", () => {
  const page = (url: string, title = "") => isDated({ url: `https://a.example${url}`, title }, 2026);
  assertEquals([page("/2009/10/01/bno-news"), page("/best", "Best apps (2020)")], [true, true]);
  assertEquals([page("/2025/03/x"), page("/2020/x", "Updated for 2026"), page("/pricing"), page("/p/120091")], [false, false, false, false]);
});

Deno.test("without the product's own price, another site's price needs a second site that agrees", () => {
  const site = (id: string, host: string, content: string) => ({ id, title: "FlowSavvy pricing", url: `https://${host}/flowsavvy`, content: `FlowSavvy ${content}` });
  const [wrong, right, same] = [site("C1", "a.example", "Pro is $5"), site("C2", "b.example", "Pro is $14"), site("C3", "c.example", "Pro costs $14")];
  const list = { id: "C4", title: "Best calendar apps", url: "https://d.example/best", content: "FlowSavvy is good. Motion is $29." };
  assertEquals(priceHolds("$5/month", "FlowSavvy", wrong, [wrong, right, same]), false);
  assertEquals(priceHolds("$14/month", "FlowSavvy", right, [wrong, right, same]), true);
  assertEquals(priceHolds("$14/month", "FlowSavvy", right, [right, list]), true); // a list with other prices doesn't count as a second opinion
});

// Brand24, 29 Dec 2026: "$199 per month, billed annually" was shown as "$199/year".
Deno.test("a price must keep the period its source gives", () => {
  const page = (content: string) => ({ id: "P1", title: "Brand24 pricing", url: "https://brand24.com/prices/", content });
  const brand24 = page("Individual $ 249 per month $ 199 per month, billed annually 3 keywords. Business $ 699 per month $ 599 per month, billed annually. Compare: Individual $249 $199");
  const backed = (price: string, source = brand24) => priceBacked(price, "Brand24", source);
  assert(!backed("$199/year - $599/year (annual billing)"));
  assert(!backed("$199 - $599/year"), "a range shares its period");
  assert(!backed("$199 annually"));
  assert(backed("$199/month - $599/month (annual billing)"));
  assert(backed("$199 - $599/mo billed yearly") && backed("$199"));
  assert(backed("$20/user/month", page("Pro $20 per user, per month")) && !backed("$20/user/year", page("Pro $20/user/month")));
  assert(backed("€90/year", page("Pro 90 € / year")) && !backed("€90/month", page("Pro 90 € / year")));
  assert(backed("$99/month", page("Team $99/year. Pro $99/month")), "one matching plan is enough");
  assert(backed("$199/year", page("Pro $199 billed annually")), "billing words alone don't rule a period out");
});

// Live data product, 1 Jan 2027: Vex listed the founder's own live product as a rival.
const wheelIdea = "Wheel sizes for 23,417 cars built from 1990 to 2025, as a one-time file for $39 or $79.";
const wheelHome = { title: "Wheel Fitment Tools & Verified 1990–2025 Database | FitmentBase", url: "https://fitmentbase.example/", content: "23,417 Verified YMM Records. $39 / $79 One-Time Ownership." };

Deno.test("recognises the founder's own product by its exact figures", () => {
  assertEquals(ownFigures(wheelIdea), { counts: ["23417"], prices: ["39", "79"] });
  const own = findOwnProduct(wheelIdea, [wheelHome, { url: "https://www.wheel-size.com/", content: "60,000+ modifications. $450 /year" }]);
  assertEquals(own.hosts, ["fitmentbase.example"]);
  assert(isOwnProduct({ url: "https://www.fitmentbase.example/pricing" }, own));
  assert(isOwnProduct({ name: "Fitment Base", host: "" }, own));
  assert(!isOwnProduct({ name: "Wheel-Size.com", host: "wheel-size.com" }, own));
  // The count and the price may come from two pages of the site.
  const split = [{ url: "https://fitmentbase.example/", content: "23,417 vehicles" }, { url: "https://fitmentbase.example/buy", content: "Only $39" }];
  assertEquals(findOwnProduct(wheelIdea, split).hosts, ["fitmentbase.example"]);
});

Deno.test("a close rival is never taken for the founder's own product", () => {
  const hosts = (idea: string, content: string, title = "", url = "https://rival.example/") => findOwnProduct(idea, [{ title, url, content }]).hosts;
  assertEquals(hosts(wheelIdea, "Wheel fitment database of cars 1990 to 2025, $39"), [], "same words and price, other count");
  assertEquals(hosts(wheelIdea, "23,417 vehicles for $450 a year"), [], "same count, other price");
  assertEquals(hosts(wheelIdea, wheelHome.content, "Rival vs FitmentBase"), [], "a comparison page quotes the founder");
  assertEquals(hosts("An app with 10,000 recipes for $9", "10,000 recipes, $9 a month"), [], "round figures are common");
  assertEquals(hosts("An app with 10,000 recipes for $9 or $49", "10,000 recipes, $9 or $49"), ["rival.example"]);
  assertEquals(hosts("An invoicing app for $9 a month, live since 2024", "Invoicing for $9 a month since 2024"), [], "no count, no match");
});

Deno.test("a match on a shared site takes out that page and name, not the site", () => {
  const own = findOwnProduct(wheelIdea, [{ ...wheelHome, title: "FitmentBase: wheel data | Product Hunt", url: "https://www.producthunt.com/products/fitmentbase" }]);
  assertEquals([own.hosts, own.names], [[], ["FitmentBase"]]);
  assert(!isOwnProduct({ url: "https://www.producthunt.com/products/other" }, own));
});

Deno.test("excluded products are not listed, from the list or from the risks", () => {
  const all = [...newsSources, groundNews];
  const before = buildResult(raw([...otherThree, row("Ground News", "C4")], { top_risks: newsRisks }), all, true, "", [], ["ground news", "Echosphere"]);
  assertEquals(names(before), ["The Brief: Calm News", "Google News"]);
  const { result, unsourced } = listRiskRivals(before, [row("Ground News", "C4")], all, "", [], ["Ground News"]);
  assertEquals([names(result), unsourced], [names(before), []], "not looked up either");
});

// Wheel-Size, 1 Jan 2027: ad packages from its partnership page were shown as the product's price.
Deno.test("what partners and advertisers pay is not the product's price", () => {
  const products = [{ name: "Wheel-Size.com", host: "wheel-size.com" }];
  const partner = { id: "P1", title: "Partnership with Wheel Size - Wheel-Size.com", url: "https://www.wheel-size.com/partnership/", content: "Wheel-Size.com Business $ 2000 / Month The partner's logo on the splash screen. Platinum $ 5000 / Month" };
  const api = { id: "P2", title: "Wheel-Size.com API", url: "https://developer.wheel-size.com/", content: "Wheel-Size.com Basic $450 /year. Business $750 /year. All paid plans are billed annually." };
  const wrong = "Business plan: $2000 / Month; Platinum: $5000 / Month";
  assert(priceBacked(wrong, "Wheel-Size.com", partner), "the page does show these figures and period, so only the kind of page can rule it out");
  assertEquals(priceSources("Wheel-Size.com", [partner, api], products).map((r) => r.id), ["P2"]);
  const price = (pricing: string, id: string) =>
    buildResult(raw([{ name: "Wheel-Size.com", source_id: "P2", pricing, pricing_source_id: id, difference: "" }]), [partner, api], true, "", products).competitors[0];
  assertEquals(price(wrong, "P1").pricing_url, null);
  assertEquals(price("$450/year; Business $750/year", "P2").pricing_url, api.url);
  assertEquals(price("$450/month", "P2").pricing_url, null);
  // The real page puts two amounts before one period.
  const pair = { ...api, content: "Wheel-Size.com Business $750 $1,090 /year. Add-on $750 + $340 per year" };
  assert(!priceBacked("$750/month", "Wheel-Size.com", pair) && priceBacked("$750/year", "Wheel-Size.com", pair));
  const page = (url: string, title = "") => isPartnerPage({ url: `https://a.example${url}`, title });
  assertEquals([page("/partners"), page("/advertise-with-us"), page("/x", "Become a reseller")], [true, true, true]);
  assertEquals([page("/pricing"), page("/partnerstack-review"), page("/x", "Affiliate software pricing")], [false, false, false]);
});

// Jobber, 1 Jan 2027: "Starting at $29/mo (Pricing not found for specific plan tiers, see P1)".
Deno.test("a price holds the price alone, without the model's notes", () => {
  assertEquals(cleanPrice("Starting at $29/mo (Pricing not found for specific plan tiers, see P1)"), "Starting at $29/mo");
  assertEquals(cleanPrice("$29/mo [P1]"), "$29/mo");
  assertEquals(cleanPrice("$29/mo, see P1 and C2"), "$29/mo");
  assertEquals(cleanPrice("Core $29/mo; other tiers not listed"), "Core $29/mo");
  assertEquals(cleanPrice("Pricing not found"), "");
  assertEquals(cleanPrice("Free plan; Pro $20/user/month (billed yearly)"), "Free plan; Pro $20/user/month (billed yearly)");
  assertEquals(cleanPrice("$1,570.50 - $2,000 / year"), "$1,570.50 - $2,000 / year");
  const jobber = [{ id: "P1", title: "Jobber pricing", url: "https://getjobber.com/pricing", content: "Jobber plans start at $29/mo for 1 user." }];
  const note = "Starting at $29/mo (Pricing not found for specific plan tiers, see P1)";
  const r = buildResult(raw([{ name: "Jobber", source_id: "P1", pricing: note, difference: "Broader (P1)." }]), jobber, true).competitors[0];
  assertEquals([r.pricing, r.pricing_url, r.difference], ["Starting at $29/mo", jobber[0].url, "Broader."]);
  const [added] = addPrices([{ ...r, pricing_url: null }], [{ name: "Jobber", pricing: "$29/mo (see E1)", source_id: "P1" }], jobber);
  assertEquals(added.pricing, "$29/mo");
});

Deno.test("long runs of spaces and brackets don't slow the cleaning down", () => {
  const from = [{ id: "P1", url: "https://a.example" }];
  const started = performance.now();
  for (const filler of [" ", "( ", ", ", "see ", "C1,", "$1 ", "9", "9,"]) {
    const long = `${filler.repeat(20_000)}x P1 not found`;
    refCleaner(from)(long);
    cleanPrice(long);
    ownFigures(long);
  }
  assert(performance.now() - started < 2_000, "linear, so far under this");
});

Deno.test("no text the founder reads holds a result id", () => {
  const from = [{ id: "C2", title: "", url: "https://www.getjobber.com/x", content: "" }, { id: "R1", title: "", url: "https://ftc.gov/a", content: "" }];
  const clean = refCleaner(from);
  assertEquals(clean("Jobber already does this (C2, R1), and it is cheap [C2]."), "Jobber already does this, and it is cheap.");
  assertEquals(clean("Jobber (scheduling, see C2) is close."), "Jobber (scheduling) is close.");
  assertEquals(clean("C2 shows demand; result R1 sets the rules."), "getjobber.com shows demand; ftc.gov sets the rules.");
  assertEquals(clean("Plans for  B2B and P100 pumps (EU)."), "Plans for  B2B and P100 pumps (EU).", "other text is untouched");
  assertEquals(refCleaner(from, "Lessons for C2 English learners")("Reaching C2 (see R1) is hard."), "Reaching C2 is hard.");
  assertEquals(refCleaner([{ id: "R2", url: "https://a.example", content: "Cloudflare R2 storage" }])("Cloudflare R2 is cheap."), "Cloudflare R2 is cheap.");
  const r = buildResult(raw([], {
    one_liner: "Good demand (C1).", top_risks: ["Rules (R1)", "Risk [C1]", "Risk, see P1"], killer_question: "Why you (P1)?",
    case_for: "Paid today (C1).", case_against: "Crowded (C2).", what_would_change_my_mind: "A niche (C1).", regulatory_flags: ["Data law (R1)"],
  }), sources, true);
  const { sources: _ids, ...shown } = r;
  assert(!/\b[CPRNE]\d{1,2}\b/.test(JSON.stringify(shown)), JSON.stringify(shown));
});

// Ad exchange, 1 Jan 2027: a PR firm was listed with a note that it isn't a direct rival.
Deno.test("drops a product the board itself says doesn't compete", () => {
  const no = ["Presswell is a PR firm, not a direct rival.", "It isn't a direct competitor.", "They don't directly compete.", "Not really a competitor."];
  for (const difference of no) assert(notARival({ difference }), difference);
  const yes = ["Not free.", "Doesn't compete on price.", "Direct rival with no free plan.", "It is not the only competitor.", ""];
  for (const difference of yes) assert(!notARival({ difference }), difference);
  assert(notARival({ fit: "other_job" }) && notARival({ fit: "other_market" }) && !notARival({ fit: "part_of_job" }) && !notARival({}));
  const list = [{ ...row("Echosphere", "C1"), difference: no[0] }, row("Google News", "C3")];
  assertEquals(names(buildResult(raw(list), newsSources, true)), ["Google News"]);
});

Deno.test("a product is rejected when at least half of the votes that list it say so", () => {
  const ok = { name: "Presswell", difference: "Paid service." };
  const no = { name: "presswell", fit: "other_job", difference: "PR firm." };
  const vote = (...competitors: unknown[]) => ({ competitors });
  assertEquals(rejectedRivals([vote(no), vote(), vote()]), ["presswell"]);
  assertEquals(rejectedRivals([vote(ok), vote(no), vote()]).length, 1);
  assertEquals(rejectedRivals([vote(ok), vote(ok), vote(no)]), []);
  assertEquals(rejectedRivals([null, {}, vote(ok)]), []);
});
