# Vex: build and growth log

One place for everything we've done on Vex: what was built, how we market it, what the numbers say, and what we decided and why. **Add to it whenever something ships or changes** (see [How to keep this up to date](#how-to-keep-this-up-to-date)).

Last updated: 2027-01-01

---

## 1. Where Vex stands today

- **Product:** a founder types a startup idea. Five AI advisors (CEO, Execution Officer, Risk Analyst, Psychologist, Industry Expert) search the web for real competitors, score the idea on four sub-scores and give a verdict: **PROCEED, PIVOT or KILL**. Live at https://vexai.win (also https://vex-ai.lovable.app)
- **Access:** open to everyone. The free verdict needs no signup (3 runs a day per visitor, 10 when signed in). From 2026-12-06 the full report also opens with no signup; signing in is only offered afterwards, to save the report.
- **Pricing:** free during beta. A $9 full report is planned. **Current focus is usage, not payment.**
- **Stack:** Vite + React + Tailwind/shadcn front end on Lovable; Supabase (Postgres, auth, edge functions) for the backend; OpenRouter for model calls since 20 Dec, with the Lovable AI gateway as the fallback. Live at **https://vexai.win** (Cloudflare Pages, auto-deploys every push to `main`). Lovable also syncs from `main`; its copy (`vex-ai.lovable.app`) and the backend functions update from Lovable, where **Publish** still applies.

### Funnel, last 7 days (from /admin on 2027-01-01)

| Step | Visitors |
|---|---|
| Visitors | 109 |
| Ran an idea | 12 |
| Saw a verdict | not checked |
| Opened a full report | not checked |

Our own runs are included, so real use is lower. Since 21 Dec, runs of the homepage examples are counted separately (`example_submitted`).

### Funnel on 2026-12-06, last 30 days (before the sign-in wall was removed)

| Step | Visitors |
|---|---|
| Page views | 669 (1,520 views) |
| Submitted an idea | 39 |
| Saw a verdict | 43 |
| Copied a share link | 8 |
| Gave an email / signed in | 0 |
| Requested the full report | 0 |
| Came back after 7 days | 5 |
| Waitlist sign-ups (all time) | 3 |

Idea submissions include our own outreach runs, so real organic usage is lower than 39. The visible break was the sign-in wall before the full report (0 of 43 got through), which was removed on 2026-12-06.

---

## 2. Product timeline

| When | What happened |
|---|---|
| Dec 2025 – Jan 2026 | First MVP UI: purple-glow look, VEX branding, onboarding saved to the database, idea validation engine, execution roadmap generator, AI Boardroom chat. |
| Feb – Mar 2026 | Dashboard editing, saved boardroom history, skill level + build plan + launch plan, privacy policy, terms, cookie consent, JWT auth on edge functions, security fixes. All prices set to free. |
| Oct 2026 | Dark mode, new pages, secret scanning and CI security checks (Gitleaks, Trivy, CodeQL), paid plans locked behind "Coming soon". |
| 15 Nov 2026 | **Verdict-first beta:** free run with evidence (real competitor links), sharing, full report, anonymous funnel events, waitlist page with admin stats. |
| 16–20 Nov | Backend deployed; rotating sample reports on /sample; verdict scores derived from the four sub-scores and spread across the full scale; PROCEED from 6.5. Briefly invite-only. |
| 24–25 Nov | Run limits split (anon vs signed-in vs admin), tighter insert policies on analytics, fairer and more encouraging verdict wording. |
| 30 Nov | **Opened Vex to everyone:** free runs without an invite. |
| 1–2 Dec | Verdict stream sends errors before refund/close; Google sign-in hardening; report return path fixed. |
| 2 Dec | **Search engines and AI assistants:** static crawlable content in `index.html`, JSON-LD (WebApplication, Organization, FAQ), `robots.txt` naming AI crawlers, `sitemap.xml`, `llms.txt`, per-route titles/canonicals (`RouteMeta`). |
| 5 Dec | Google Search Console verification tag. |
| 6 Dec | **Full report without signing in** (published and tested live on 7 Dec: a signed-out visitor got the full report in 13 s; a wrong token is refused): `full-report` accepts the anonymous claim token; reports are saved on the device; sign-in moved to an optional "Save this report" step. Limits: 3 a day per visitor, 10 per IP. |
| 7 Dec | **Own domain: https://vexai.win.** Bought at Cloudflare; the front end is hosted free on Cloudflare Pages and deploys automatically from `main` (no Publish button needed there). Canonical, sitemap, robots, `llms.txt` and share links point to it; the waitlist backend accepts it. `vex-ai.lovable.app` still works. |
| 7 Dec | **Launch listings:** Product Hunt launch scheduled for Wed 16 Dec (free); Indie Hackers product page live; submitted to FutureTools (reviewed by hand). Uneed and BetaList only offer paid listings; Peerlist, Microlaunch, Fazier, TinyLaunch and AlternativeTo need the founder's own account first. |
| 7 Dec | **Search and AI discoverability on vexai.win:** two static guides (how to validate a startup idea; 12-question checklist) plus a guides index, readable without JavaScript, with Article/FAQ/breadcrumb markup and linked from the footer, sitemap and `llms.txt`. New share image (`og.png`, replacing the waitlist one) and Vex favicon. Search Console domain property for vexai.win: sitemap submitted, indexing requested for the homepage and both guides. Cloudflare: www.vexai.win now 301-redirects to vexai.win; no AI crawlers blocked; Crawler Hints on (tells Bing and other IndexNow engines when pages change). Favicon on vexai.win is the Vex icon; lovable.app keeps Lovable's until the next Lovable Publish. Uneed: eligible for the free line now that Vex has its own domain, but the line is paused until 1 Jan. |
| 8 Dec | **Google sign-in on vexai.win:** the button went to Vex's own 404 page because Lovable's OAuth path `/~oauth/*` only exists on Lovable's hosting. `public/_redirects` now forwards it (both `~` and `%7E` forms) to vex-ai.lovable.app. Lovable's broker (oauth.lovable.app) answers 403 on both addresses, in a real browser too and to a plain request, before Google is reached; vexai.win's forward is not the cause. Auth page copy no longer says sign-in unlocks full reports. |
| 8 Dec | **Google sign-in fixed:** Vex now has its own Google OAuth client (set in Lovable Cloud → Users → Settings → Google) and `src/lib/google-auth.ts` calls `supabase.auth.signInWithOAuth` directly, returning to `/auth/callback` on the same site. Lovable's shared broker is no longer used. `https://vexai.win/**` is in the auth Redirect URLs. Legal: Cookie Policy page, cookie settings button, fuller Privacy and Terms, sign-up notice. |
| 8 Dec | **Contact address on our own domain** for support, forwarded to the founder's inbox. |
| 9 Dec | Footer: Fazier badge (needed for its free launch) and a link to AssetScope, by the same maker. |
| 10 Dec | **One-click example ideas on the homepage**, so visitors can see a verdict without typing. |
| 12 Dec | Clearer privacy note under the submit button. |
| 12–13 Dec | **The full report asks the founder's stage** (just an idea / building it / already live) and shapes its advice to it. The coding question became optional. |
| 16 Dec | **The free verdict asks the stage too.** A founder with a live app pointed out that it was scored as if it still had to be built. |
| 19–20 Dec | **Outage:** the AI provider refused requests (429/402), so visitors saw "the board is busy" and no idea could be run. Fixed on 20 Dec by moving AI calls to **OpenRouter**, with a backup model and data collection refused. |
| 20 Dec | **Sign-up fixed:** a rejected password now gets the real reason instead of a generic error, only its length is checked, email verification is required, and the check-your-email screen has a resend button and a working way back to login. |
| 21 Dec | **Analytics:** homepage example runs are counted as `example_submitted`, no longer as people running their own idea. |
| 22 Dec | **Competitor search rebuilt** (`quick-verdict`): searches direct rivals and, separately, the mainstream tools buyers already use; shortlists up to 4 real products and reads their own pricing pages (Tavily Extract); shows a price only when a source for that product contains every figure; keeps the founder's currency. Live check on 4 ideas: 12 competitors, 10 with prices (the 3 ideas run just before had 8 competitors, 2 with prices). Uses about 4 to 6 Tavily credits a run instead of 3. The site accepts at most 3 competitors per verdict. |
| 22 Dec | **Three-vote board and a buyer-worded search:** Vex also searches in the buyer's own words, and the board scores each idea three times. The score is the average; KILL needs all three votes and PROCEED needs most of them (`combineVotes`). Live check: a split board (4.9, 3, 4.9) gave 4.3 PIVOT, and the dog-walking marketplace is still a KILL (3.3). Rewording an idea can still change which rivals are found, and so the verdict (one of three rewordings got 3.1). About 5 to 7 Tavily credits and three board calls a run. |
| 22 Dec | **Security check green again:** react-router 7, vite 6, zod 4 and patched packages; the secret scan allows the exact new Supabase publishable key and nothing else. |
| 23 Dec | Google sign-in shows the real reason when the return page fails. |
| 26 Dec | **Rivals named in the risks are now listed as competitors** (`listRiskRivals`): a news-feed verdict named Ground News in its risks but not in its competitor list. The risks were free text, while the list keeps 3 products, drops any without a search result, and could come from a different vote. Rivals named in the risks now get a place first; one our searches missed is looked up by name (up to 3 extra Tavily searches, only when needed) and listed only if a result names it. Redeployed 26 Dec. Live check on 3 news ideas: every rival named in the risks was listed with a link; none of them needed the by-name lookup. |
| 26 Dec | **Competitors link to their own site** (`weaklyLinked`, `ownSitePage`): in that live check Ground News was listed, but linked to a Facebook page about news apps, because its own site wasn't in the results. Vex now searches for the site of any competitor linked only to a page about it (one Tavily search each, at most 3 a run). The link must be a page the search returned, on a domain that matches the name (or the shortlisted domain), and about the idea's subject, since another company can share a name. Otherwise the old link stays. Redeployed 26 Dec. Live check, one run of the bias-flagging news idea: Ground News now links to ground.news, found by the new search. BiasScanner kept its research-paper link because no matching site was found, and AllSides still links to a post on its own blog, which counts as its own site. |
| 27 Dec | Share cards end on whole words, and the difficulty label for live products says how hard they are to run and grow. |
| 28 Dec | **Wider search for close rivals and safer prices** (`quick-verdict`): also searches for alternatives to the closest known rival and shortlists up to six products instead of four; looks again for missing prices and official sites; refuses prices from weak or old sources. |
| 28 Dec | **Homepage leads with live products:** the form asks for the stage first and adapts its wording. Experiment #6 (a sample verdict above the form on alternating days) is built in, with its results on /admin. |
| 29 Dec | **Price period fix merged:** a competitor's "per month, billed annually" price had been shown as a yearly price. Live since the `quick-verdict` redeploy on 1 Jan. |
| 1 Jan 2027 | **"How to make it stronger" fixed** (prompt v18): it sometimes listed things that would lower the score. The board is now asked for advice the founder can act on. Checked on 3 live runs. |
| 1 Jan 2027 | **Blended scoring** (prompt v19): the board's category and the sub-scores now count half each, and the 6.4 cap on split boards is gone. Before, one changed vote could move the score by a whole category. In a replay of 41 saved verdicts, PROCEED went from 3 to 9. Whether those are deserved isn't known yet. |
| 1 Jan 2027 | **Cleaner competitor list** (`quick-verdict`, prompt v20), merged and redeployed the same evening, then checked on 3 live runs. A live product found in its own search is recognised by its exact figures (record count plus price) and left out (`findOwnProduct`). Prices from partner, advertising and reseller pages are refused (`isPartnerPage`): Wheel-Size's "$2000 / Month" was an ad package on its partnership page, copied with the right period. Result ids such as P1 and notes like "Pricing not found for..." are taken out of the text (`refCleaner`, `cleanPrice`). The board now says how each product fits, and ones that do another job or mainly serve another market are dropped (`rejectedRivals`), so a verdict may list fewer than 3. Live products with a count and a price in their description cost 1 more Tavily credit a run. |

Resolved 8 Dec: Google sign-in no longer goes through Lovable's broker (it answered 403).

---

## 3. Growth and marketing system

Marketing runs from a separate local workspace (not in this repo) with a playbook, a growth-rules file, a leads sheet, a content log and weekly reports. Scheduled Claude routines draft the work; **nothing is posted or sent without the owner's approval.**

### Daily and weekly routines

| Routine | When | What it does |
|---|---|---|
| Daily content | 12 PM | Makes one post for the day (see the rotation below), renders it with the Remotion `video-studio`, and posts after approval. |
| Daily outreach | 4 PM | Replies to comments, finds 20–30 founders who posted an idea in public, runs their idea through Vex, drafts helpful replies/emails, writes a report. Sends only on "send it". |
| Nightly report | 10 PM | End-of-day summary. |
| Weekly growth report | Mon 10 AM | Read-only funnel report: posts, engagement, clicks, leads, replies, sign-ups, the biggest bottleneck, and at most one new experiment. |

### Launches and listings

| Site | Status on 2027-01-01 |
|---|---|
| Indie Hackers product page | Live since 7 Dec |
| AlternativeTo | Live since 9 Dec |
| SaaSHub | Live since 9 Dec, 0 reviews |
| Peerlist | Launched 14 Dec, 4 upvotes on 30 Dec, no outside comments |
| Product Hunt | Launched 16 Dec: 2 followers, no reviews, no outside comments |
| FutureTools | Submitted 7 Dec, last known as waiting for review |
| Uneed (free line) | Joined 1 Jan 2027. Launches 30 Oct 2027, the first free date; needs an upvote score of 10 that day to stay published |
| Fazier | Planned for 12 Jan 2027 |
| TinyLaunch | Planned for 18 Jan 2027 |

Paid listings are skipped.

### Animated reel series (from 2026-12-22)

Short vertical 3D animations made in Blender and Remotion, starring our own blocky fox. They never mention Vex: they are there to entertain, teach one founder lesson and end unfinished, so people want the next one. Each series has its own look and its own schedule; only the fox is shared.

| Series | Idea | Days |
|---|---|---|
| Idea Court | The fox is a judge and founders put their ideas on trial | Mon, Thu |
| Night Shift | The fox takes late-night calls from founders with a monster problem | Tue, Fri |
| Launch Day | A founder is stuck in a time loop on launch day, still with 0 users, and each loop tries one way to get the first one | Wed, from 30 Dec |

Each series gets 6 episodes. Idea Court and Night Shift are compared on 19 Jan 2027; Launch Day ends on 3 Feb. The owner approves every script and every finished video.

| Episode | Status on 2027-01-01 |
|---|---|
| Idea Court 1 | Posted 23 Dec on Instagram and Threads (41 s) |
| Idea Court 2 | Posted 24 Dec on both (34 s) |
| Night Shift 1 | Posted 26 Dec on both (65 s) |
| Idea Court 3 | Posted 27 Dec on both (40 s) |
| Night Shift 2 | Posted 29 Dec on both (71 s) |
| Launch Day 1 | Posted 30 Dec on both (71 s) |
| Idea Court 4 | Posted 31 Dec on both (47 s), a few hours late because the computer went to sleep during the posting run |
| Idea Court 5 and 6 | Finished and approved. Planned for 4 and 7 Jan |
| Launch Day 2 | Finished and approved (66 s). Planned for 6 Jan |
| Launch Day 3 | Finished and approved (74 s). Planned for 13 Jan |
| Night Shift 3 | Posted 1 Jan on both (78 s) |
| Night Shift 4 | Finished and approved (80 s). Planned for 5 Jan |
| Night Shift 5 | Rough cut approved (77 s). Planned for 8 Jan if the final is approved |

### Content: from ads to audience (changed 2026-12-05)

The first three weeks were mostly product/ad videos ("[famous app] for X? Watch this first") and got almost no clicks. From 5 Dec the daily post rotates audience-building formats:

| Day | Format |
|---|---|
| Mon, Fri | **EDU**: educational carousel (e.g. "Test your startup idea in 48 hours") |
| Tue, Thu | **MEME**: original founder memes (no copyrighted templates, no real faces) |
| Wed | **REACT**: a real Vex run on a startup idea in the news, source credited, targets the idea not the people |
| Sat | MEME or REACT |
| Sun | **PROD**: one product/verdict video |

Memes and reactions carry no call to action. Formats are judged on follows, shares, saves and profile visits.

### Channels

- **Instagram** (@vex74765): reels and image posts.
- **Threads** (@vex74765): daily text/image posts and replies to founders.
- **X** (@Vexdotai) and **Bluesky** (vex-ai.bsky.social): mirrored posts.
- **TikTok**: paused/hand-posted after videos got 0 views.
- **Indie Hackers**: helpful comments on founders' posts (best reply rate, ~32%).
- **Reddit**: by hand only, max 2 a day, no links (account was locked once for automation-like activity).
- **Email**: follow-ups to founders whose idea we ran (2 follow-ups max, each adding something new).
- **Hacker News**: stopped (new account's comments were auto-killed).

### Rules we follow

- Lead with what's promising and the one change that makes an idea stronger. Never "your idea got killed".
- Real numbers and real Vex runs only; no invented stats or urgency.
- Every own post needs approval; outreach is sent only on "send it".
- Links carry UTM tags (`utm_source`, `utm_medium`, `utm_content=date-id`).
- One experiment at a time, decided on clicks/visits/sign-ups, not likes.

---

## 4. Results so far (as of 2026-12-06)

- ~250 founders contacted through outreach; ~45 replied (Indie Hackers converts best; cold email got 0 replies).
- Instagram, week of 23–29 Nov: 206 views, 155 accounts reached, 1 profile visit, 0 website taps. Reels that named a famous incumbent app got the most plays.
- Site: see the funnel table in section 1. Nobody had used the full report or signed up before the sign-in wall was removed.

---

### Update, 7–26 December

- **Real people running their own idea:** on 21 Dec, /admin showed 33 visitors who ran an idea in the last 7 days, about 28–31 of them after taking out our own tests. Together with the week before, the target of 30+ by 21 Dec was probably met. The caveat: the count includes an unknown share of homepage example runs.
- **After the launch it dropped:** 302 visitors and 28 people running ideas on 17 Dec, the day after Product Hunt; about 20 visitors and 0–3 people a day on 22–26 Dec (19 visitors and nobody running an idea on 26 Dec).
- **Coming back:** about 2 return visits a day on 15–18 Dec. Weak evidence of repeat use.
- **Programs:** 34 emailed, 1 personal reply (a no), 0 interested. Paused until January because terms had ended.
- **Indie Hackers invites:** 114 founders invited to run their own idea (sprint finished 19 Dec). It is still the best channel: about 14% replied in the week of 14–20 Dec.
- **Biggest drop-off:** visit → idea. On 17–18 Dec, 593 visitors led to 54 people running one (9%), up from 4% the week before.
- **Founder feedback that changed the product:** the stage question (16 Dec) and listing rivals named in the risks (26 Dec).

### Update, 27–31 December

- **Usage is still small:** 3 visitors ran an idea in the 24 hours to the 29 Dec reading and 5 in the 24 hours to the 30 Dec one (out of 16 and 19 visitors; our own runs included). On 31 Dec, nobody out of 12 visitors.
- **Indie Hackers replies:** 20 of the 43 founders first contacted there in the week of 21–27 Dec replied (47%).
- **Most detailed criticism so far (30 Dec):** a founder who ran their live product said one listed rival had no connection to it, some advisors understood the business better than others, the verdict raised points the text had already answered, and 1,500 characters is too short.
- **Best reel in the week of 21–27 Dec:** Night Shift 1, with 302 views on Instagram.
- **Indie Hackers comments (30 Dec):** 6 of the 8 founders we commented to had answered by the next day, and 2 said they are changing their pages because of it. None said they had run Vex or would: the advice gets answers, the invite at the end mostly doesn't.
- **Experiment #6, first two days (31 Dec reading):** 1 of 7 homepage visitors ran an idea with the sample verdict shown, 0 of 3 without it. Far too few to read; one visit may be our own.

### Update, 1 January 2027

- **Our own test of 11 live products:** all 11 came back PIVOT, 9 of them between 4.9 and 5.1, and every one said "Confidence: High". That led to the scoring change the same day.
- **Known problems:** some rival prices were wrong or out of date in that batch, and the same live product scored 3.0 with a short description and 6.8 with a fuller one (one run each, so chance may play a part).

---

## 5. Key decisions and why

| Date | Decision | Why |
|---|---|---|
| 2026-11-26 | Keep every outreach channel; add own posts on lead sites | Reach founders where they already post ideas. |
| 2026-11-28 | Share public `/r/` report links instead of private `/idea/` links | Founders couldn't open private links. |
| 2026-11-29 | Add the growth system (categories, UTM, intent tiers, weekly report) | Measure traffic → sign-ups → analyses, not vanity metrics. |
| 2026-11-29 | Skip source attribution in the app for now | Too little traffic to justify it; revisit at ~50+ visits/week or a paid plan. |
| 2026-11-30 | Open Vex to everyone (no invite) | Invite-only blocked usage. |
| 2026-12-02 | Make Vex readable by search engines and AI assistants | Organic discovery without paid ads. |
| 2026-12-05 | Switch content to memes / EDU / reactions; product only on Sunday | Ad-style posts got ~0 clicks in three weeks. |
| 2026-12-05 | Post through Claude in Chrome, not vidIQ | vidIQ ran out of credits; Chrome works for free. |
| 2026-12-06 | Focus on usage, not payment; remove the sign-in wall before the full report | 0 of 43 verdict viewers signed in; we need people using Vex first. |
| 2026-12-07 | **Business bet:** programs (incubators, accelerators, universities) are the likeliest payers; individual founders get the free product. Long-term vision added: builder workspace, then builders ↔ investors (section 6a) | Vex on Vex said PIVOT 5.1: a $9 one-off report won't sustain; recurring workflow or program licensing would. |
| 2026-12-07 | **Change plans:** launch week on launch sites/directories (8–12 Dec), Product Hunt on 16 Dec, invite founders to run their own idea, reach university clubs and accelerators, cut posting to 2–3 a week on Threads and Instagram | 13 days of daily posts on new accounts brought ~0 engagement or visits; we had never actually launched. Target: 30+ real people running their own idea by 21 Dec, or rethink who Vex is for. |
| 2026-12-20 | Move AI calls to OpenRouter | The Lovable credits ran out right after the launch peak and stopped every run. |
| 2026-12-20 | Require email verification, but be lenient on passwords | Real addresses matter; strict password rules were blocking sign-ups. |
| 2026-12-21 | Count example runs separately | They were inflating the number of people running their own idea. |
| 2026-12-22 | Average three votes; KILL only when all three agree | One unlucky run shouldn't kill an idea. |
| 2026-12-22 | Make animated story series with our own mascot | Product videos brought almost no visits; stories with strong hooks and unfinished endings give people a reason to follow. |
| 2026-12-23 | Run all three series for 6 episodes each, then compare on 19 Jan | Enough episodes to compare before putting in more time. |
| 2026-12-28 | **Focus Vex on founders whose product is already live** ("what to fix next", not "should you build it"); ideas are still welcome | The 21 Dec checkpoint came out as "neither": little sign of repeat use and no program interest. Both founders confirmed to have run their own in the week of 21 Dec had a live product. |
| 2026-12-28 | Homepage test (experiment #6): a finished sample verdict above the form on alternating UTC days, 30 Dec to 12 Jan | About 8% of homepage visitors run anything (11 of 141 in a week, our own runs included). |
| 2026-12-29 | Make one short cinematic edit from real footage every two weeks, starting 5 Jan | The first one went out on 28 Dec; a fixed schedule keeps it occasional. |
| 2027-01-01 | Use the more generous of two blended scoring versions | The owner's preference. It gives more PROCEED verdicts than the stricter one (9 against 6 of 41 in a replay). |
| 2027-01-01 | Measure competitor accuracy with 15 to 20 founders, with targets set before asking anyone | The last search fix passed its own test, then missed rivals on a new product. |
| 2027-01-01 | Interview founders before building the next big feature | We don't know what they do after a verdict. |

---

## 6. Lessons learned

- **Measure the funnel before adding traffic.** More visitors wouldn't have helped while every one of them hit the sign-in wall.
- **Running ideas for people isn't the same as people using Vex.** Outreach reports got replies but no users; inviting founders to run their own idea is the next test.
- **Lovable AI credits run out monthly.** When they do, runs fail with "connection dropped" and new pushes don't build. Check the Lovable billing page first.
- **Platform limits:** Indie Hackers caps comments (40/hour, 60/day) and filters links; Threads replies max 500 characters; Reddit locks accounts that post in bursts; new HN accounts get auto-killed.
- **Check the AI provider's credits before a launch.** The 19–20 Dec outage came right after the best two days so far, and some invited founders hit it.
- **Listing sites alone brought little.** Product Hunt gave one spike and no comments.
- **Many metrics couldn't be read.** App visits have no source and Instagram insights weren't available, so three of the first four experiments closed as inconclusive and one never ran.
- **Quiet animated videos don't work.** They need loud sound, music that fits the mood, real emotion in voices and faces, and action in every scene.
- **Instagram Trial Reels** are rejected for our app connection (Meta code 10); regular reels work.

---

## 6a. Business direction and the bigger vision (2026-12-07)

**Honest read:** we can likely get users with a free "test your idea in a minute" tool, but individual first-time founders are unlikely to pay much for a one-off report. ChatGPT/Claude do a basic version for free, competitors exist (IdeaValidator with a free tier and $14.99/mo, IdeaProof with credits or €24.99/mo), and people only validate a few ideas a year.

**Vex on Vex** (live run, 2026-12-07): **PIVOT, 5.1/10, high confidence.** Problem clarity 7, demand 5.5, differentiation 4.5. What would change the board's mind: become an **ongoing workflow tool** or license to **incubators/enterprises**, with recurring revenue. The Psychologist voted KILL ("founders want validation, not truth"), which is why Vex's tone coaches instead of judging.

**The vision:** Vex grows from a verdict into everything a builder needs to start a business, cheaply, and eventually connects promising builders with investors. We build it in stages, and each stage has to earn the next:

| Stage | What | Who pays | Move on when |
|---|---|---|---|
| 1. Front door (now) | Free verdict + free full report | Nobody (marketing) | Real people run their own idea, and some come back with a second idea |
| 2. Programs | A cohort view for incubators, accelerators and university programs: screen and compare many ideas with sources | Programs, per cohort or per seat | 2+ programs say they'd pilot it |
| 3. Builder workspace | After the verdict: smoke-test landing page, customer interview scripts and tracker, assumptions checklist (exists), weekly check-ins (exists), build and launch plans (exist) | Builders, cheap monthly plan | Builders use it weekly for a month |
| 4. Builders ↔ investors | Builders with real progress (tested assumptions, interviews, traction) get introduced to angels, syndicates and programs; Vex's evidence becomes the trust signal | Investors/programs for vetted deal flow; builders cheap or free | Enough builders with real traction that investors want the list |

Notes for stage 4: start with programs and small angel groups, not a public marketplace (two-sided marketplaces need both sides at once). **In many countries, taking a success fee for connecting investors with companies needs a broker licence;** use flat listing or subscription fees and get legal advice before launching it.

**What decides stage 1 → 2 (checkpoint 2026-12-21):**
1. Did 30+ real people run their own idea?
2. Did any come back for a second idea (`return_visit_7d`, repeat runs)?
3. Did any program reply with interest?

Some users + no repeat use + programs interested → build stage 2 next. Repeat use without program interest → build stage 3 first. Neither → rethink who Vex is for.

---

## 7. Next steps (updated 2027-01-01)

1. **Lift visit → idea**, the biggest drop-off. Experiment #6 runs until 12 Jan; the homepage doesn't change until then.
2. **Verdict quality:** measure competitor accuracy (founders are asked from 4 Jan, runs planned for 16 to 19 Jan), fix wrong prices, and ask for missing details before judging a short description.
3. **Animated series:** post the finished episodes, finish Night Shift 5, compare Idea Court and Night Shift on 19 Jan.
4. **Programs:** start emailing again when terms begin in January, offering Vex as a ready-made class exercise instead of a tool.
5. **Launches:** Fazier 12 Jan, TinyLaunch 18 Jan, Uneed 30 Oct.
6. **Talking to founders:** invitations go out from 2 Jan.
7. **Saved verdicts:** the change that stores the founder's stage and the scoring version with each verdict, and runs the tests on every change, was merged on 1 Jan. Confirm the `quick-verdict` redeploy and check it on a live run.
8. Still open: no source attribution for homepage runs.

The 7 Dec plan (launch week, Product Hunt, invites instead of delivered reports, program emails) was carried out; results are in section 4.

---

## How to keep this up to date

When something ships or a decision is made:

1. Add a row to **Product timeline** (section 2) or **Key decisions** (section 5), with the date.
2. Refresh the funnel numbers in section 1 from `/admin` (30-day view) when they change meaningfully.
3. Add anything surprising to **Lessons learned** and adjust **Next steps**.
4. Change the "Last updated" date at the top.

Don't put private details here: this repo is public. No emails, lead names, account IDs, keys or tokens.
