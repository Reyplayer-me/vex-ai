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

// The board picks a band (its judgement of how likely the idea is to work) and four
// sub-scores, and code works out the score. Left to pick the number itself, the model
// wrote the same one almost every time (4.8 for needs_change, 3.2 for unlikely).
// For an idea that could work, the band and the sub-scores each set half the score, so
// one vote in a neighbouring band moves the result a little, not by a whole band.
// Guard rails then hold it to its sub-scores and the verdict follows the number:
//   KILL     under 4    most likely won't work
//   PIVOT    4 to 6.4   could work, with a real change or an unproven assumption
//   PROCEED  6.5 or more  most likely could work as described
export const PROCEED_AT = 6.5;
export const KILL_BELOW = 4;
const FATAL_CAP = 3.9;
const WEAK = 2.5; // a sub-score this low is a serious hole
const NO_PROCEED_CAP = 6.4;

// Bands for ideas that won't work: the score stays inside the range, so it is always a KILL.
const KILL_BANDS: Record<string, [number, number]> = {
  cannot_work: [0, 1.9],
  unlikely: [2, 3.9],
};
// The other bands: where the score is centred, and the limits the board's judgement sets on it.
const BANDS: Record<string, { centre: number; min: number; max: number }> = {
  needs_change: { centre: 4.7, min: KILL_BELOW, max: NO_PROCEED_CAP },
  promising: { centre: 5.95, min: KILL_BELOW, max: 10 },
  likely: { centre: 7.45, min: PROCEED_AT, max: 10 },
  exceptional: { centre: 9.25, min: PROCEED_AT, max: 10 },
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

// In a KILL band, strength 2 or less sits at the bottom of the range, 7 or more at the top.
const STRENGTH_LOW = 2;
const STRENGTH_HIGH = 7;
// Real ideas mostly land between 5 and 7.5, so differences from a typical one are stretched.
const TYPICAL_STRENGTH = 5.9;
const STRETCH = 1.5;

const between = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function placeInBand(band: unknown, scores: Scores) {
  const s = strength(scores);
  const kill = typeof band === "string" ? KILL_BANDS[band] : undefined;
  if (kill) return kill[0] + between((s - STRENGTH_LOW) / (STRENGTH_HIGH - STRENGTH_LOW), 0, 1) * (kill[1] - kill[0]);
  const range = typeof band === "string" ? BANDS[band] : undefined;
  if (!range) return s; // no usable band: fall back to the sub-scores alone
  const evidence = between(TYPICAL_STRENGTH + (s - TYPICAL_STRENGTH) * STRETCH, 0, 10);
  return between((range.centre + evidence) / 2, range.min, range.max);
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

const wordsOf = (name: string) => name.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Every place a text names this product, as whole words: "Astro" doesn't match "AstroPrint". */
function namings(name: string, text: string) {
  const parts = wordsOf(name);
  if (parts.join("").length < 2) return [];
  const pattern = `(?<![\\p{L}\\p{N}])${parts.join("[^\\p{L}\\p{N}]*")}(?![\\p{L}\\p{N}])`;
  return [...text.matchAll(new RegExp(pattern, "giu"))].map((m) => ({ start: m.index, end: m.index + m[0].length, text: m[0] }));
}

/** True when a result really names this product. */
export function mentions(name: string, source: Pick<SearchResult, "url" | "content"> & { title?: string }) {
  return namings(name, `${source.title ?? ""} ${source.content} ${source.url}`).length > 0;
}

/** Like namings, but skips ordinary words: "on-the-ground news" doesn't name Ground News. */
const properNamings = (name: string, text: string) =>
  namings(name, text).filter((m) => !/^\p{Lu}/u.test(name) || /^\p{Lu}/u.test(m.text));

/** True when a result is on the product's own site. Uses the shortlisted domain when there is one, so a lookalike domain doesn't count. */
export function isOwnSite(name: string, url: string, products: Product[]) {
  const host = hostOf(url);
  const official = products.find((p) => p.host && squash(p.name) === squash(name))?.host;
  return official ? host === official || host.endsWith(`.${official}`) : squash(host).startsWith(squash(name));
}

export const MAX_SHORTLIST = 6; // more than the 3 the site shows, so a close rival isn't cut before the board sees it

/** Cleans the AI's shortlist: real-looking domains only, no duplicates. */
export function cleanProducts(value: unknown, max = MAX_SHORTLIST): Product[] {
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

// Lengths are capped because this also reads the founder's text: a long run of digits mustn't slow it down.
const MONEY_AMOUNT = /[$£€₹¥]\s{0,3}(\d[\d,]{0,15}(?:\.\d{1,6})?)|(\d[\d,]{0,15}(?:\.\d{1,6})?)\s?[€£₹]/g;

/** Amounts written with a currency sign: "$14" but not the 5 in "5 task lists". */
const amounts = (text: string) =>
  [...text.matchAll(MONEY_AMOUNT)].flatMap((m) => numbers(m[1] ?? m[2]));

const PER = /(?:\/|\b(?:per|an?|each|every)\s)\s*(mo|month|yr|year|annum|wk|week)\b|^\s*(monthly|yearly|annually|weekly)\b/i;

/**
 * The period stated for each amount: "$199 per month, billed annually" is a month, not a year.
 * Billing words alone ("$199 billed annually") don't say which, so they give nothing.
 */
function amountPeriods(text: string) {
  const found = [...text.matchAll(MONEY_AMOUNT)];
  const out: { amount: string; period: string }[] = [];
  let next: { period: string; start: number } | null = null;
  for (const m of found.reverse()) {
    const end = m.index + m[0].length;
    const after: string = text.slice(end, Math.min(next?.start ?? text.length, end + 50)).split(/[.;|\n]\s/)[0];
    const word: RegExpMatchArray | null = after.match(PER);
    let period: string = (word?.[1] ?? word?.[2] ?? "")[0]?.toLowerCase().replace("a", "y") ?? "";
    // "$29 - $46/month", "$750 $1,090 /year": the first amount shares the second one's period.
    if (!period && next && /^(?:-|–|—|to|\+)?$/.test(text.slice(end, next.start).trim())) period = next.period;
    out.push({ amount: numbers(m[1] ?? m[2])[0], period });
    next = { period, start: m.index };
  }
  return out;
}

/** False when the source states a period for an amount and the price gives a different one. */
function periodsAgree(price: string, content: string) {
  const shown = amountPeriods(content).filter((a) => a.period);
  return amountPeriods(price).every(({ amount, period }) => {
    const same = shown.filter((a) => a.amount === amount);
    return !period || same.length === 0 || same.some((a) => a.period === period);
  });
}

// Pages that sell something other than the product: ad space, sponsorships, reseller deals.
const PARTNER_PATH = /(?:^|[/_-])(?:partner(?:s|ship|ships)?|advertis(?:e|ing|ers?)|sponsor(?:s|ship|ships)?|affiliates?|resellers?|media-?kit)(?=$|[/_.-])/i;
const PARTNER_TITLE = /^\s*(?:partnerships?\b|(?:partner|advertise) with\b|become an? (?:\w+ )?(?:partner|sponsor|reseller|affiliate)\b|sponsorships?\b)/i;

/** True for a page about advertising with, sponsoring or reselling a company: its prices aren't what customers pay. */
export const isPartnerPage = (source: Pick<SearchResult, "url"> & { title?: string }) =>
  PARTNER_PATH.test(new URL(source.url).pathname) || PARTNER_TITLE.test(source.title ?? "");

/** A price counts only when the source is about this product and shows every figure in it, as money where the price does and for the same period. */
export function priceBacked(price: string, name: string, source: SearchResult) {
  if (!mentions(name, source)) return false;
  const figures = numbers(price);
  if (figures.length === 0) return /\bfree\b/i.test(price) && /\bfree\b/i.test(source.content);
  const shown = new Set(numbers(source.content));
  const symbols: string[] = price.match(/[$£€₹¥]/g) ?? [];
  const money = new Set(amounts(source.content));
  return figures.every((n) => shown.has(n)) && amounts(price).every((n) => money.has(n)) && symbols.every((s) => source.content.includes(s)) &&
    periodsAgree(price, source.content);
}

/** True when the newest year in a page's title or address is at least two years back: its prices are likely out of date. */
export function isDated(source: Pick<SearchResult, "url"> & { title?: string }, year = new Date().getFullYear()) {
  const years = `${source.title ?? ""} ${new URL(source.url).pathname}`.match(/(?<!\d)20[0-4]\d(?!\d)/g);
  return !!years && Math.max(...years.map(Number)) < year - 1;
}

/**
 * The sources a product's price may come from. When its own pricing page shows prices, only
 * that page: directories are often wrong. Otherwise any page naming it that isn't dated.
 * Never a partner page, even on the product's own site.
 */
export function priceSources<R extends Pick<SearchResult, "url" | "content"> & { title?: string }>(name: string, sources: R[], products: Product[] = []): R[] {
  const about = sources.filter((r) => mentions(name, r) && !isPartnerPage(r));
  const own = about.filter((r) =>
    /\/(pricing|prices|plans|subscribe|subscription)\/?$/i.test(new URL(r.url).pathname) && isOwnSite(name, r.url, products) && showsPrice(r.content));
  return own.length ? own : about.filter((r) => !isDated(r));
}

/**
 * True when `source` may vouch for this price. The product's own site is enough. Another site
 * needs a second one that agrees, unless it's the only other site with a page on this product's price.
 */
export function priceHolds(price: string, name: string, source: SearchResult, sources: SearchResult[], products: Product[] = []) {
  const allowed = priceSources(name, sources, products);
  if (!allowed.includes(source) || !priceBacked(price, name, source)) return false;
  if (isOwnSite(name, source.url, products)) return true;
  const others = allowed.filter((r) => hostOf(r.url) !== hostOf(source.url) && showsPrice(r.content) && mentions(name, { ...r, content: "" }));
  return others.length === 0 || others.some((r) => priceBacked(price, name, r));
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

// Ids the prompts give each result (C2, P1...). They mean nothing to the founder.
const REF = "[CPRNE]\\d{1,2}(?![\\p{L}\\p{N}])";
// Spaces are counted, not open-ended, so a long run of them can't slow these patterns down.
const REFS = `(?<![\\p{L}\\p{N}])${REF}(?:\\s{0,3}(?:,|and|&|-|–)\\s{0,3}${REF})*`;

/** One space between words, none before punctuation, and no stray separators at either end. */
function tidySpaces(text: string) {
  const out = text.split(/\s/).filter(Boolean).join(" ").replace(/ ([,.;:!?])/g, "$1");
  let [start, end] = [0, out.length];
  while (start < end && " ,;".includes(out[start])) start++;
  while (end > start && " ,;".includes(out[end - 1])) end--;
  return out.slice(start, end);
}

/**
 * Returns a function that takes result ids out of text the founder reads. "(C2, C3)" and "see P1"
 * go; an id used as a word ("C2 shows...") becomes that result's site. Real codes stay: ones the
 * founder wrote (a C2 English level) and, as words, ones a page uses (Cloudflare R2).
 */
export function refCleaner(sources: (Pick<SearchResult, "id" | "url"> & { title?: string; content?: string })[], idea = "") {
  const ids = (text: string) => text.match(new RegExp(`(?<![\\p{L}\\p{N}])${REF}`, "gu")) ?? [];
  const theirs = new Set(ids(idea));
  const codes = new Set(sources.flatMap((r) => ids(`${r.title ?? ""} ${r.content ?? ""}`)));
  const internal = (text: string) => ids(text).length > 0 && ids(text).every((id) => !theirs.has(id));
  const onlyRefs = new RegExp(`^(?:(?:see|sources?|results?|refs?|per|from|via|in|and|&)[\\s:]{0,3})*${REFS}$`, "iu");
  return (text: string) => {
    if (ids(text).every((id) => theirs.has(id))) return text;
    const out = text
      .replace(/\s{0,3}[([]([^()[\]]*)[)\]]/g, (all, inner: string) => {
        const parts = inner.split(/[,;]/);
        const kept = parts.filter((part) => !(onlyRefs.test(part.trim()) && internal(part)));
        return kept.length === parts.length ? all : kept.length ? ` (${kept.join(",").trim()})` : "";
      })
      .replace(new RegExp(`[,;]?\\s{0,3}(?<![\\p{L}])(?:see|sources?:)\\s{1,3}(?:results?\\s{1,3})?${REFS}`, "giu"), (all) => (internal(all) ? "" : all))
      .replace(new RegExp(`(?:(?<![\\p{L}])(?:results?|sources?)\\s{1,3})?(?<![\\p{L}\\p{N}])(${REF})`, "gu"), (all, id: string) => {
        const source = theirs.has(id) || codes.has(id) ? undefined : sources.find((r) => r.id === id);
        return source ? hostOf(source.url) : all;
      });
    return tidySpaces(out);
  };
}

const NOT_STATED = /\b(?:not (?:found|listed|shown|stated|given|available|disclosed|specified|provided)|unknown|unclear|unspecified)\b/i;

/** The price alone: the model's notes about its search ("Pricing not found for specific tiers, see P1") are not for the founder. */
export function cleanPrice(value: unknown) {
  if (typeof value !== "string") return "";
  let price = refCleaner([])(value)
    .replace(new RegExp(`\\s{0,3}(?:\\b(?:per|from|in|via|on)\\s{1,3})?(?<![\\p{L}\\p{N}])[CPR]\\d{1,2}(?![\\p{L}\\p{N}])`, "gu"), "")
    .replace(/\s{0,3}[([]([^()[\]]*)[)\]]/g, (all, inner: string) => (NOT_STATED.test(inner) ? "" : all));
  if (NOT_STATED.test(price)) price = price.split(/(?:[;,|.]|\s[-–—])\s/).filter((part) => !NOT_STATED.test(part)).join("; ");
  return cleanText(tidySpaces(price), 120) ?? "";
}

// Sites that host pages for many products, so a match there never makes the whole site the founder's.
const SHARED_HOSTS = /(?:^|\.)(?:producthunt|reddit|github|gitlab|gumroad|indiehackers|medium|substack|youtube|facebook|linkedin|instagram|threads|twitter|x|apple|google|kaggle|huggingface|ycombinator|alternativeto|saashub|g2|capterra|betalist|peerlist|uneed|etsy|amazon|shopify|stackshare|rapidapi|dev|wikipedia)\.(?:com|net|org|co|io|to|best|news)$/;
const COMPARES = /(?<![\p{L}])(?:vs|versus|compared?|comparisons?|alternatives?|best|top|reviews?)(?![\p{L}])/iu;

/** The figures that identify a product in its description: counts such as 23,417 and prices. Null when there aren't both. */
export function ownFigures(idea: string) {
  const prices = [...new Set(amounts(idea))];
  const counts = [...new Set(numbers(idea))].filter((n) => {
    const v = Number(n);
    return Number.isInteger(v) && v >= 1000 && !(v >= 1900 && v <= 2100) && !prices.includes(n);
  });
  return prices.length && counts.length ? { counts, prices } : null;
}

export interface OwnProduct {
  hosts: string[];
  urls: string[];
  names: string[];
}

/**
 * The founder's own live product among these pages, recognised by its figures: an exact count
 * such as 23,417 records with one of its prices, or a round count with all of two or more prices.
 * Similar wording is never enough, since that is what a close rival looks like.
 */
export function findOwnProduct(idea: string, pages: (Pick<SearchResult, "url" | "content"> & { title?: string })[]): OwnProduct {
  const own: OwnProduct = { hosts: [], urls: [], names: [] };
  const figures = ownFigures(idea);
  if (!figures) return own;
  const groups = new Map<string, typeof pages>();
  for (const page of pages) {
    const host = hostOf(page.url);
    // A rival's "us vs them" page may quote the founder's figures.
    if (COMPARES.test(`${page.title ?? ""} ${new URL(page.url).pathname}`)) continue;
    const key = SHARED_HOSTS.test(host) ? page.url : host;
    groups.set(key, [...(groups.get(key) ?? []), page]);
  }
  for (const [key, group] of groups) {
    const text = group.map((p) => `${p.title ?? ""} ${p.content}`).join("\n");
    const [shown, money] = [new Set(numbers(text)), new Set(amounts(text))];
    const counts = figures.counts.filter((n) => shown.has(n));
    const prices = figures.prices.filter((n) => money.has(n));
    const exact = counts.some((n) => Number(n) % 100 !== 0) && prices.length > 0;
    const round = counts.length > 0 && prices.length >= 2 && prices.length === figures.prices.length;
    if (!exact && !round) continue;
    if (key === group[0].url) {
      own.urls.push(key);
      const lead = (group[0].title ?? "").replace(/^show hn:\s*/i, "").split(/\s[-–—|]\s|[|:]/)[0].trim();
      if (lead && wordsOf(lead).length <= 4) own.names.push(lead);
    } else {
      own.hosts.push(key);
      own.names.push(key, key.split(".").slice(0, -1).join(""));
    }
  }
  return own;
}

/** True when a product or page is the founder's own. */
export function isOwnProduct(item: { name?: string; host?: string; url?: string }, own: OwnProduct) {
  const host = item.url ? hostOf(item.url) : item.host ?? "";
  return own.hosts.some((h) => host === h || host.endsWith(`.${h}`)) ||
    (!!item.url && own.urls.includes(item.url)) ||
    (!!item.name && own.names.some((n) => squash(n) === squash(item.name!)));
}

const NOT_A_RIVAL = /(?:\bnot|n['’]t|\bnever) (?:(?:really|actually|necessarily) )?(?:(?:an?|the) )?(?:(?:(?:direct|true|real|actual) )?(?:rival|competitor|competing product)s?\b|direct alternative\b|directly compet|compete directly\b)/i;

/** True when the board's own words or its "fit" answer say this product doesn't compete with the idea. */
export const notARival = (row: any) =>
  row?.fit === "other_job" || row?.fit === "other_market" || (typeof row?.difference === "string" && NOT_A_RIVAL.test(row.difference));

/** Products at least half of the votes that listed them said don't compete with the idea. */
export function rejectedRivals(votes: any[]): string[] {
  const tally = new Map<string, { name: string; listed: number; rejected: number }>();
  for (const vote of votes) {
    const rows = [vote?.competitors, vote?.rivals_in_risks].flatMap((r) => (Array.isArray(r) ? r : []));
    const perVote = new Map<string, { name: string; rejected: boolean }>();
    for (const row of rows) {
      const name = productName(row?.name);
      if (!name) continue;
      perVote.set(squash(name), { name, rejected: notARival(row) || !!perVote.get(squash(name))?.rejected });
    }
    for (const [key, { name, rejected }] of perVote) {
      const t = tally.get(key) ?? { name, listed: 0, rejected: 0 };
      tally.set(key, { name, listed: t.listed + 1, rejected: t.rejected + (rejected ? 1 : 0) });
    }
  }
  return [...tally.values()].filter((t) => t.rejected * 2 >= t.listed && t.rejected > 0).map((t) => t.name);
}

export const NO_PRICE = "Pricing not found in search results";

const MAX_COMPETITORS = 3; // the site refuses a verdict with more

export interface Competitor {
  name: string;
  url: string;
  pricing: string;
  pricing_url: string | null;
  difference: string;
}

const productName = (v: unknown) => cleanText(v, 80)?.replace(/\s*\(.*?\)/g, "").trim() || null;

/** Text as the founder should read it: their own currency, no internal result ids. */
function readable(idea: string, sources: SearchResult[]) {
  const [money, refs] = [founderCurrency(idea, sources), refCleaner(sources, idea)];
  return (text: string) => refs(money(text));
}

/** The evidence rule: a competitor is kept only when a search result names it, and its link and price come from results. */
function checkCompetitor(c: any, sources: SearchResult[], products: Product[], tidy: (text: string) => string): Competitor | null {
  const name = productName(c?.name);
  if (!name || notARival(c)) return null;
  const byId = (id: unknown) => sources.find((r) => r.id === String(id ?? "").trim());
  // The product must really appear in a search result: the one it cites, or, when the
  // board cites the wrong one, any other result that names it.
  const src = [byId(c?.source_id), ...sources].find((r) => r && mentions(name, r));
  if (!src) return null;
  // Link to the product's own site when we have it, not to a list that names it.
  const ownPages = [src, ...sources].filter((r) => mentions(name, r) && isOwnSite(name, r.url, products));
  const price = cleanPrice(c?.pricing);
  // The product's own pages come first as proof of its price.
  const priceSrc = [...ownPages, byId(c?.pricing_source_id), src, ...sources.filter((r) => r.id.startsWith("P"))].find((r) => r && priceHolds(price, name, r, sources, products));
  return {
    name,
    url: (ownPages[0] ?? src).url,
    pricing: priceSrc ? price : NO_PRICE,
    pricing_url: priceSrc?.url ?? null,
    difference: cleanText(tidy(String(c?.difference ?? "")), 200) ?? "",
  };
}

export function buildResult(raw: any, sources: SearchResult[], searchOk: boolean, idea = "", products: Product[] = [], excluded: string[] = []) {
  const s = raw?.scores ?? {};
  const scores = {
    problem_clarity: clampScore(s.problem_clarity),
    market_demand: clampScore(s.market_demand),
    execution_difficulty: clampScore(s.execution_difficulty),
    differentiation: clampScore(s.differentiation),
  };
  const tidy = readable(idea, sources);
  const text = (v: unknown, max: number) => (typeof v === "string" ? cleanText(tidy(v), max) : null);
  const list = (v: unknown, items: number, max: number) => cleanList(Array.isArray(v) ? v.map((t) => text(t, max)) : [], items, max);
  const oneLiner = text(raw?.one_liner, 200);
  const risks = list(raw?.top_risks, 3, 300);
  const killer = text(raw?.killer_question, 300);
  if (Object.values(scores).some((v) => v === null) || !oneLiner || risks.length < 3 || !killer) {
    throw new VexError("internal", "verdict failed validation");
  }
  const fatalFlaw = text(raw?.fatal_flaw, 300);
  const { overall, verdict } = scoreIdea(placeInBand(raw?.band, scores as Scores), scores as Scores, fatalFlaw);

  const seenNames = new Set<string>(excluded.map(squash)); // excluded products count as already listed
  const competitors = (Array.isArray(raw?.competitors) ? raw.competitors : [])
    .map((c: any) => checkCompetitor(c, sources, products, tidy))
    // Several products can share one source (a "best tools" page), so repeats are judged by name.
    .filter((c: Competitor | null): c is Competitor => !!c && !seenNames.has(squash(c.name)) && !!seenNames.add(squash(c.name)))
    .slice(0, MAX_COMPETITORS);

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
    regulatory_flags: list(raw?.regulatory_flags, 4, 240),
    // The board is asked for "how to make it stronger", which is the heading this is shown under.
    // Asked what would change its mind, it sometimes listed what would lower the score instead.
    // The result keeps the old name so saved verdicts still load.
    what_would_change_my_mind: text(raw?.how_to_make_it_stronger, 400) ?? "",
    confidence,
    sources: sources.map(({ id, title, url }) => ({ id, title, url })),
  };
}

type Result = ReturnType<typeof buildResult>;

const verdictFor = (score: number): Verdict => (score >= PROCEED_AT ? "PROCEED" : score < KILL_BELOW ? "KILL" : "PIVOT");

/**
 * The board scores the same evidence several times because a borderline idea can land on
 * either side of a line. The score is the average, with one rule for a split board: KILL
 * needs every vote. There is no such rule for PROCEED: holding a split board at 6.4 made
 * the same idea show 6.4 or 7.7 depending on one vote. The words come from the vote closest
 * to that outcome, so they match it. The fullest competitor list (then the most
 * prices) is kept from any vote, since every list has been checked.
 */
export function combineVotes(votes: Result[]): Result & { vote_scores: number[] } {
  const scores = votes.map((v) => v.overall_score);
  let score = scores.reduce((sum, n) => sum + n, 0) / scores.length;
  if (votes.some((v) => v.verdict !== "KILL")) score = Math.max(score, KILL_BELOW);
  score = Math.round(score * 10) / 10;
  const verdict = verdictFor(score);

  const agreeing = votes.filter((v) => v.verdict === verdict);
  const voice = (agreeing.length ? agreeing : votes).reduce((best, v) =>
    Math.abs(v.overall_score - score) < Math.abs(best.overall_score - score) ? v : best);
  const priced = (r: Result) => r.competitors.filter((c: Competitor) => c.pricing_url).length;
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

/**
 * The rivals the risks name, in the order they appear. Risks are free text, so names are only
 * recognised from candidates: products the board or the research step called a rival. The first
 * entry for a name wins, so pass the most detailed first.
 */
function rivalsInRisks(risks: string[], candidates: unknown[]) {
  const text = risks.join("\n");
  const found = new Map<string, { candidate: any; name: string; at: { start: number; end: number }[] }>();
  for (const candidate of candidates as any[]) {
    const name = productName(candidate?.name);
    if (!name || found.has(squash(name))) continue;
    const at = properNamings(name, text);
    if (at.length) found.set(squash(name), { candidate, name, at });
  }
  const all = [...found.values()];
  // "Google News" in a risk names Google News, not Google.
  const inside = (m: { start: number; end: number }) =>
    all.some((o) => o.at.some((x) => x.start <= m.start && x.end >= m.end && x.end - x.start > m.end - m.start));
  return all
    .map((r) => ({ ...r, at: r.at.filter((m) => !inside(m)) }))
    .filter((r) => r.at.length)
    .sort((a, b) => a.at[0].start - b.at[0].start);
}

/**
 * Makes the competitor list agree with the risks. They can disagree because the risks are free
 * text, while the list holds at most 3 products, drops any that no search result names, and may
 * come from a different vote. Every rival named in the risks that a search result backs gets a
 * place, ahead of products the risks don't name. `unsourced` holds the ones no result names:
 * look those up and call again with the new results. They are never listed without a source.
 * `excluded` products (the founder's own, or ones the board says don't compete) are left out.
 */
export function listRiskRivals<R extends Pick<Result, "top_risks" | "competitors" | "competitors_status">>(
  result: R, candidates: unknown[], sources: SearchResult[], idea = "", products: Product[] = [], excluded: string[] = [],
): { result: R; unsourced: string[] } {
  if (result.competitors_status === "unverified") return { result, unsourced: [] };
  const tidy = readable(idea, sources);
  const out = new Set(excluded.map(squash));
  const rivals = (candidates as any[]).filter((c) => !notARival(c) && !out.has(squash(productName(c?.name) ?? "")));
  const list: Competitor[] = [...result.competitors];
  const named = new Set<Competitor>();
  const unsourced: string[] = [];
  const prefix = (a: string[], b: string[]) => a.every((w, i) => w === b[i]);
  // "The Brief" and "The Brief: Calm News" on one site are the same product.
  const same = (a: Competitor, b: Competitor) => {
    const [x, y] = [wordsOf(a.name), wordsOf(b.name)];
    return squash(a.name) === squash(b.name) || (hostOf(a.url) === hostOf(b.url) && (prefix(x, y) || prefix(y, x)));
  };
  for (const { candidate, name } of rivalsInRisks(result.top_risks, [...list, ...rivals])) {
    const listed = list.find((c) => squash(c.name) === squash(name));
    if (listed) {
      named.add(listed);
      continue;
    }
    const backing = sources.filter((r) =>
      properNamings(name, `${r.title}\n${r.content}`).length > 0 || (mentions(name, r) && isOwnSite(name, r.url, products)));
    const rival = checkCompetitor(candidate, backing, products, tidy);
    if (!rival) {
      unsourced.push(name);
      continue;
    }
    const twin = list.find((c) => same(c, rival));
    if (!twin) list.push(rival);
    named.add(twin ?? rival);
  }
  // Over the limit, products the risks don't name give up their place, last first.
  const keep = new Set([...named, ...list.filter((c) => !named.has(c))].slice(0, MAX_COMPETITORS));
  const competitors = list.filter((c) => keep.has(c));
  return { result: { ...result, competitors, competitors_status: competitors.length ? "verified" : result.competitors_status }, unsourced };
}

// A product's own store listing is as good a link as its site.
const STORES = new Set(["apps.apple.com", "play.google.com", "chromewebstore.google.com"]);

/** Stricter than isOwnSite: the domain must be exactly the name, so "Arrived" isn't linked to arrivedhomes.com. */
function domainIsName(name: string, host: string) {
  const labels = host.split(".");
  const suffix = labels.at(-1)!.length === 2 && ["co", "com", "net", "org"].includes(labels.at(-2)!) ? 2 : 1;
  const base = labels.slice(0, -suffix).reverse(); // news.google.com reads "google news"
  return [host, base.join("")].some((form) => squash(form) === squash(name));
}

const onOwnDomain = (name: string, url: string, products: Product[]) =>
  products.some((p) => p.host && squash(p.name) === squash(name)) ? isOwnSite(name, url, products) : domainIsName(name, hostOf(url));

/** Names of competitors whose link is only a page about them, not their own site or store listing. */
export function weaklyLinked(competitors: Competitor[], sources: SearchResult[], products: Product[] = []) {
  return competitors.filter((c) => {
    if (isOwnSite(c.name, c.url, products) || onOwnDomain(c.name, c.url, products)) return false;
    const title = sources.find((r) => r.url === c.url)?.title ?? "";
    return !(STORES.has(hostOf(c.url)) && namings(c.name, title).length > 0);
  }).map((c) => c.name);
}

const GENERIC = new Set(["app", "apps", "tool", "tools", "platform", "software", "service", "online", "website", "with", "that", "from", "your"]);

/**
 * The page on the product's own site among these results, or null. It's always a page the search
 * returned, never a guessed address. Unless the shortlist already gave the product's domain, the
 * page must also share a subject word with the idea: another company can have the same name.
 */
export function ownSitePage<R extends Pick<SearchResult, "title" | "url" | "content">>(
  name: string, found: R[], topic: string, products: Product[] = [],
): R | null {
  const confirmed = products.some((p) => p.host && squash(p.name) === squash(name));
  const subjects = wordsOf(topic).filter((w) => w.length > 3 && !GENERIC.has(w));
  const own = found.filter((r) => mentions(name, r) && onOwnDomain(name, r.url, products) &&
    (confirmed || subjects.some((w) => namings(w, `${r.title} ${r.content}`).length > 0)));
  const depth = (r: R) => new URL(r.url).pathname.split("/").filter(Boolean).length;
  return own.sort((a, b) => depth(a) - depth(b))[0] ?? null; // nearest the home page
}

/**
 * The product's own domain when a result about it states it ("Website: ground.news"), or null.
 * Only a lead: the page still has to be read and pass ownSitePage before anyone links to it.
 */
export function statedDomain(name: string, found: Pick<SearchResult, "title" | "url" | "content">[]) {
  for (const r of found) {
    if (!mentions(name, r)) continue;
    for (const [, domain] of r.content.matchAll(/(?<![\w@.-])(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,24})(?![\w-])/gi)) {
      const host = domain.toLowerCase().replace(/^www\./, "");
      if (domainIsName(name, host)) return host;
    }
  }
  return null;
}

/** Adds prices read from `sources` to competitors that have none. A price its source doesn't back is ignored. */
export function addPrices(competitors: Competitor[], read: unknown, sources: SearchResult[], products: Product[] = []): Competitor[] {
  const rows = (Array.isArray(read) ? read : []) as any[];
  return competitors.map((c) => {
    if (c.pricing_url) return c;
    const row = rows.find((p) => squash(String(p?.name ?? "")) === squash(c.name));
    const price = cleanPrice(row?.pricing);
    const source = sources.find((r) => r.id === String(row?.source_id ?? "").trim());
    return price && source && priceHolds(price, c.name, source, sources, products) ? { ...c, pricing: price, pricing_url: source.url } : c;
  });
}
