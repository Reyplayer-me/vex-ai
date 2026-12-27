// Asks the live site about ideas whose close rival it once missed, and reports what it finds.
// Run after deploying a search change: node scripts/check-known-rivals.mjs
// Uses the 3 free runs a day and saves 3 anonymous ideas. Needs VITE_SUPABASE_URL and
// VITE_SUPABASE_PUBLISHABLE_KEY (the public browser key) in the environment.
const CASES = [
  {
    rival: "FlowSavvy", stage: "live",
    idea: "A low-cost auto-scheduler that places tasks from a to-do list into real free time in Google and Outlook calendars, splits long tasks into chunks and reshuffles the day in one tap. Free plan, Pro at $4.99 a month.",
    audience: "Busy professionals who find Motion and Reclaim too expensive",
  },
  {
    rival: "Privyr", stage: "live",
    idea: "An app that sends Facebook and Instagram ad leads straight to the phone of the person who has to call them, and alerts the owner when nobody has called a lead in time. 29 euros a month.",
    audience: "Small roofing companies and local businesses that run Facebook lead ads",
  },
  {
    rival: "Ground News", stage: "live",
    idea: "A local and global news feed for bilingual US readers that shows how the same story is reported in different countries.",
    audience: "Bilingual families in the US",
  },
];

const { VITE_SUPABASE_URL: base, VITE_SUPABASE_PUBLISHABLE_KEY: key } = process.env;
if (!base || !key) throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY first");

let missed = 0;
for (const { rival, ...input } of CASES) {
  const res = await fetch(`${base}/functions/v1/quick-verdict`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
    body: JSON.stringify({ ...input, visitorId: "known-rivals-check" }),
    signal: AbortSignal.timeout(110_000),
  });
  const text = await res.text();
  const data = text.match(/^event: result\ndata: (.+)$/m)?.[1];
  if (!data) {
    missed++;
    console.log(`ERROR  ${rival}: ${res.status} ${text.slice(-200).trim()}`);
    continue;
  }
  const { result } = JSON.parse(data);
  const names = result.competitors.map((c) => c.name);
  const same = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "").includes(rival.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const listed = names.some(same);
  const seen = listed || result.sources.some((s) => same(`${s.title} ${s.url}`));
  if (!listed) missed++;
  console.log(`${listed ? "LISTED" : seen ? "SEEN  " : "MISSED"} ${rival}: listed ${names.join(", ") || "nobody"} (${result.verdict} ${result.overall_score}, ${result.sources.length} sources${text.includes('"cached"') ? ", cached" : ""})`);
}
process.exitCode = missed ? 1 : 0;
