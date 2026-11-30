// Daily idea-run caps, in one place so they're easy to change.
// Open beta: anyone can run a few ideas without approval.
// Anonymous visitors are counted by visitor id (with an IP backstop);
// signed-in users by user id. Approved (invited) users get more runs,
// and admins skip the cap entirely.

export const RUN_LIMITS = { anon: 3, user: 10, approved: 30 };
export const ANON_IP_DAILY = 6; // stops resetting the browser id; shared networks still get room

export interface RunLimitPlan {
  keys: string[];
  limits: number[];
}

/**
 * Returns the rate-limit keys and limits for a run, or null when the run
 * should not be capped (admins).
 */
export function runLimitPlan(
  userId: string | null,
  admin: boolean,
  approved: boolean,
  visitorKey: string,
  ipKey: string,
): RunLimitPlan | null {
  if (userId && admin) return null;
  if (userId) return { keys: [`u:${userId}`], limits: [approved ? RUN_LIMITS.approved : RUN_LIMITS.user] };
  return { keys: [`v:${visitorKey}`, `ip:${ipKey}`], limits: [RUN_LIMITS.anon, ANON_IP_DAILY] };
}
