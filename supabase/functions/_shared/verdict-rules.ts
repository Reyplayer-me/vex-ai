// Pure rules for the free verdict, kept separate so they can be unit-tested:
// input pre-checks, the evidence rule (competitors and prices must come from search
// results) and keeping the founder's own prices in the founder's currency.
/* eslint-disable @typescript-eslint/no-explicit-any -- AI output is untyped JSON; every field is checked before use */
import { clampScore, cleanList, cleanText, friendly, type SearchResult, VexError } from "./vex.ts";

type Verdict = "PROCEED" | "PIVOT" | "KILL";
type Confidence = "low" | "medium" | "high";

// Cheap checks before spending anything on AI.
export function precheck(idea: string): string | null {
  const letters = (idea.match(/\p{L}/gu) ?? []).length;
  const words = idea.split(/\s+/).filter((w) => /\p{L}{2,}/u.test(w));
  if (idea.length < 15 || words.length < 3) {
    return "Give us a bit more: what you want to build and who it's for, in a sentence or two.";
  }
  if (letters / idea.length < 0.5 || /(.)\1{9,}/.test(idea)) {
    return friendly("rejected_input");
  }
  return null;
}

const lowerConfidence = (c: Confidence, cap: Confidence): Confidence => {
  const order: Confidence[] = ["low", "medium", "high"];
  return order[Math.min(order.indexOf(c), order.indexOf(cap))];
};

// The board picks a band (its judgement of how likely the idea is to work), and
// code places the score inside that band from the four sub-scores. Left to pick
// the number itself, the model wrote the same one almost every time (4.8 for
// needs_change, 3.2 for unlikely). Guard rails then hold it to its sub-scores
// and the verdict follows the number:
//   KILL     under 4    most likely won't work
//   PIVOT    4 to 6.4   could work, with a real change or an unproven assumption
//   PROCEED  6.5 or more  most likely could work as described
export const PROCEED_AT = 6.5;
export const KILL_BELOW = 4;
const FATAL_CAP = 3.9;
const WEAK = 2.5; // a sub-score this low is a serious hole
const NO_PROCEED_CAP = 6.4;

const BANDS: Record<string, [number, number]> = {
  cannot_work: [0, 1.9],
  unlikely: [2, 3.9],
  needs_change: [4, 5.4],
  promising: [5.5, 6.4],
  likely: [6.5, 8.4],
  exceptional: [8.5, 10],
};

type Scores = Record<"problem_clarity" | "market_demand" | "execution_difficulty" | "differentiation", number>;

// How strong the evidence is overall, 0-10.
export function strength(scores: Scores) {
  return (
    0.3 * scores.market_demand +
    0.25 * scores.problem_clarity +
    0.25 * scores.differentiation +
    0.2 * (10 - scores.execution_difficulty)
  );
}

// Strength 2 or less sits at the bottom of the band, 7 or more at the top.
// Set generously: a typical idea with real demand lands in the upper half.
const STRENGTH_LOW = 2;
const STRENGTH_HIGH = 7;

export function placeInBand(band: unknown, scores: Scores) {
  const s = strength(scores);
  const range = typeof band === "string" ? BANDS[band] : undefined;
  if (!range) return s; // no usable band: fall back to the sub-scores alone
  const t = Math.min(1, Math.max(0, (s - STRENGTH_LOW) / (STRENGTH_HIGH - STRENGTH_LOW)));
  return range[0] + t * (range[1] - range[0]);
}

export function scoreIdea(overall: number, scores: Scores, fatalFlaw: string | null) {
  let score = overall;
  // Can't be "most likely works" with no demand, no real problem, or a copy of what exists.
  if (Math.min(scores.market_demand, scores.problem_clarity, scores.differentiation) <= WEAK) {
    score = Math.min(score, NO_PROCEED_CAP);
  }
  // Can't be "most likely works" if the parts are mostly weak.
  const strong = [scores.market_demand >= 7, scores.problem_clarity >= 7, scores.differentiation >= 6, scores.execution_difficulty <= 7];
  if (strong.filter(Boolean).length < 3) score = Math.min(score, NO_PROCEED_CAP);
  if (fatalFlaw) score = Math.min(score, FATAL_CAP);
  score = Math.round(score * 10) / 10;
  return { overall: score, verdict: verdictFor(score) };
}

export interface Product {
  name: string;
  host: string;
}

const squash = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");

/** True when a result really names this product, as whole words: "Astro" doesn't match "AstroPrint". */
export function mentions(name: string, source: Pick<SearchResult, "url" | "content"> & { title?: string }) {
  const parts = name.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  if (parts.join("").length < 2) return false;
  const pattern = `(?<![\\p{L}\\p{N}])${parts.join("[^\\p{L}\\p{N}]*")}(?![\\p{L}\\p{N}])`;
  return new RegExp(pattern, "iu").test(`${source.title ?? ""} ${source.content} ${source.url}`);
}

/** True when a result is on the product's own site. Uses the shortlisted domain when there is one, so a lookalike domain doesn't count. */
function isOwnSite(name: string, url: string, products: Product[]) {
  const host = hostOf(url);
  const official = products.find((p) => p.host && squash(p.name) === squash(name))?.host;
  return official ? host === official || host.endsWith(`.${official}`) : squash(host).startsWith(squash(name));
}

/** Cleans the AI's shortlist: real-looking domains only, no duplicates. */
export function cleanProducts(value: unknown, max = 4): Product[] {
  const seen = new Set<string>();
  const out: Product[] = [];
  for (const p of Array.isArray(value) ? value : []) {
    const name = cleanText(p?.name, 60);
    const host = String(p?.domain ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];
    if (!name || seen.has(squash(name))) continue;
    seen.add(squash(name));
    out.push({ name, host: /^([a-z0-9-]+\.)+[a-z]{2,24}$/.test(host) ? host : "" });
    if (out.length === max) break;
  }
  return out;
}

const MONEY = /(?:[$£€₹¥]|\b(?:usd|gbp|eur|inr|aud|cad)\b)\s?\d|\d\s?(?:[€£₹]|(?:usd|gbp|eur|inr|aud|cad)\b)/i;
export const showsPrice = (text: string) => MONEY.test(text);

const numbers = (text: string) =>
  (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => String(Number(n.replace(/,/g, ""))));

/** A price counts only when the source is about this product and shows every figure in it. */
export function priceBacked(price: string, name: string, source: SearchResult) {
  if (!mentions(name, source)) return false;
  const figures = numbers(price);
  if (figures.length === 0) return /\bfree\b/i.test(price) && /\bfree\b/i.test(source.content);
  const shown = new Set(numbers(source.content));
  const symbols: string[] = price.match(/[$£€₹¥]/g) ?? [];
  return figures.every((n) => shown.has(n)) && symbols.every((s) => source.content.includes(s));
}

const CURRENCIES = [
  { symbol: "£", words: "pounds?(?: sterling)?|gbp|quid" },
  { symbol: "€", words: "euros?|eur" },
  { symbol: "₹", words: "rupees?|inr|rs\\.?" },
];
const AMOUNT = "(\\d[\\d,]*(?:\\.\\d+)?)";

/**
 * The model sometimes writes the founder's £9 as $9. Returns a function that puts the
 * founder's currency back, only for amounts the founder gave and no source shows in dollars.
 */
export function founderCurrency(idea: string, sources: Pick<SearchResult, "content">[]) {
  const dollars = (text: string) => new Set([...text.matchAll(new RegExp(`\\$\\s?${AMOUNT}`, "g"))].map((m) => numbers(m[1])[0]));
  const taken = dollars(`${idea} ${sources.map((s) => s.content).join(" ")}`);
  const own = new Map<string, string>();
  for (const { symbol, words } of CURRENCIES) {
    const patterns = [
      new RegExp(`(?:${symbol}|\\b(?:${words})\\s)\\s?${AMOUNT}`, "gi"),
      new RegExp(`${AMOUNT}\\s?(?:${symbol}|(?:${words})(?![\\p{L}]))`, "giu"),
    ];
    for (const re of patterns) {
      for (const m of idea.matchAll(re)) {
        const n = numbers(m[1])[0];
        if (!taken.has(n)) own.set(n, symbol);
      }
    }
  }
  if (own.size === 0) return (text: string) => text;
  return (text: string) =>
    text.replace(new RegExp(`\\$\\s?${AMOUNT}`, "g"), (all, amount) => {
      const symbol = own.get(numbers(amount)[0]);
      return symbol ? `${symbol}${amount}` : all;
    });
}

const NO_PRICE = "Pricing not found in search results";

export function buildResult(raw: any, sources: SearchResult[], searchOk: boolean, idea = "", products: Product[] = []) {
  const s = raw?.scores ?? {};
  const scores = {
    problem_clarity: clampScore(s.problem_clarity),
    market_demand: clampScore(s.market_demand),
    execution_difficulty: clampScore(s.execution_difficulty),
    differentiation: clampScore(s.differentiation),
  };
  const money = founderCurrency(idea, sources);
  const text = (v: unknown, max: number) => {
    const t = cleanText(v, max);
    return t && money(t);
  };
  const oneLiner = text(raw?.one_liner, 200);
  const risks = cleanList(raw?.top_risks, 3, 300).map(money);
  const killer = text(raw?.killer_question, 300);
  if (Object.values(scores).some((v) => v === null) || !oneLiner || risks.length < 3 || !killer) {
    throw new VexError("internal", "verdict failed validation");
  }
  const fatalFlaw = text(raw?.fatal_flaw, 300);
  const { overall, verdict } = scoreIdea(placeInBand(raw?.band, scores as Scores), scores as Scores, fatalFlaw);

  const byId = new Map(sources.map((r) => [r.id, r]));
  const seenNames = new Set<string>();
  const competitors = (Array.isArray(raw?.competitors) ? raw.competitors : [])
    .map((c: any) => {
      const name = cleanText(c?.name, 80)?.replace(/\s*\(.*?\)/g, "").trim();
      if (!name) return null;
      // The product must really appear in a search result: the one it cites, or, when the
      // board cites the wrong one, any other result that names it.
      const src = [byId.get(String(c?.source_id ?? "").trim()), ...sources].find((r) => r && mentions(name, r));
      if (!src) return null;
      // Several products can share one source (a "best tools" page), so repeats are judged by name.
      if (seenNames.has(squash(name))) return null;
      seenNames.add(squash(name));
      // Link to the product's own site when we have it, not to a list that names it.
      const ownPages = [src, ...sources].filter((r) => mentions(name, r) && isOwnSite(name, r.url, products));
      const price = cleanText(c?.pricing, 120) ?? "";
      // The product's own pages come first as proof of its price.
      const priceSrc = [...ownPages, byId.get(String(c?.pricing_source_id ?? "").trim()), src, ...sources.filter((r) => r.id.startsWith("P"))].find((r) => r && priceBacked(price, name, r));
      return {
        name,
        url: (ownPages[0] ?? src).url,
        pricing: priceSrc ? price : NO_PRICE,
        pricing_url: priceSrc?.url ?? null,
        difference: text(c?.difference, 200) ?? "",
      };
    })
    .filter(Boolean)
    .slice(0, 3); // the site refuses a verdict with more than 3

  let confidence: Confidence = ["low", "medium", "high"].includes(raw?.confidence) ? raw.confidence : "low";
  if (!searchOk) confidence = "low";
  else if (competitors.length === 0) confidence = lowerConfidence(confidence, "medium");

  return {
    verdict,
    overall_score: overall,
    scores,
    one_liner: oneLiner,
    top_risks: risks,
    killer_question: killer,
    fatal_flaw: fatalFlaw,
    case_for: text(raw?.case_for, 400) ?? "",
    case_against: text(raw?.case_against, 400) ?? "",
    competitors,
    competitors_status: !searchOk ? "unverified" : competitors.length ? "verified" : "none_found",
    regulatory_flags: cleanList(raw?.regulatory_flags, 4, 240),
    what_would_change_my_mind: text(raw?.what_would_change_my_mind, 400) ?? "",
    confidence,
    sources: sources.map(({ id, title, url }) => ({ id, title, url })),
  };
}

type Result = ReturnType<typeof buildResult>;

const verdictFor = (score: number): Verdict => (score >= PROCEED_AT ? "PROCEED" : score < KILL_BELOW ? "KILL" : "PIVOT");

/**
 * The board scores the same evidence several times because a borderline idea can land on
 * either side of a line. The score is the average, with two rules for a split board:
 * KILL needs every vote, and PROCEED needs most of them. The words come from the vote
 * closest to that outcome, so they match it. The fullest competitor list (then the most
 * prices) is kept from any vote, since every list has been checked.
 */
export function combineVotes(votes: Result[]): Result & { vote_scores: number[] } {
  const scores = votes.map((v) => v.overall_score);
  let score = scores.reduce((sum, n) => sum + n, 0) / scores.length;
  if (votes.some((v) => v.verdict !== "KILL")) score = Math.max(score, KILL_BELOW);
  if (votes.filter((v) => v.verdict === "PROCEED").length <= votes.length / 2) score = Math.min(score, NO_PROCEED_CAP);
  score = Math.round(score * 10) / 10;
  const verdict = verdictFor(score);

  const agreeing = votes.filter((v) => v.verdict === verdict);
  const voice = (agreeing.length ? agreeing : votes).reduce((best, v) =>
    Math.abs(v.overall_score - score) < Math.abs(best.overall_score - score) ? v : best);
  const priced = (r: Result) => r.competitors.filter((c: { pricing_url: string | null }) => c.pricing_url).length;
  const fullest = [voice, ...votes].reduce((best, r) =>
    r.competitors.length > best.competitors.length || (r.competitors.length === best.competitors.length && priced(r) > priced(best)) ? r : best);
  return {
    ...voice,
    overall_score: score,
    verdict,
    competitors: fullest.competitors,
    competitors_status: fullest.competitors_status,
    vote_scores: scores,
  };
}
