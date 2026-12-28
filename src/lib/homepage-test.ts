// Experiment #6: does a finished sample verdict on the homepage get more visitors to run
// their own? It shows on alternating whole UTC days, so every visitor on a day sees the same
// page and no arm has to be stored. 14 days gives each arm every weekday once.
export const HOMEPAGE_TEST = { from: "2026-12-30", to: "2027-01-13" }; // UTC days; `to` is not included

const DAY = 24 * 3600_000;

/** True on the days the sample verdict shows: the 1st, 3rd, 5th... day of the test. */
export function showsSampleVerdict(at: Date | number = Date.now()) {
  const t = Number(at);
  const from = Date.parse(HOMEPAGE_TEST.from);
  if (t < from || t >= Date.parse(HOMEPAGE_TEST.to)) return false;
  return Math.floor((t - from) / DAY) % 2 === 0;
}
