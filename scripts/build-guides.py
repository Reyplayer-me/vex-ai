"""Builds the static guide pages in public/guides. Run: python3 scripts/build-guides.py public/guides"""
import html, json, os, sys

OUT = sys.argv[1]
SITE = "https://vexai.win"
DATE = "2026-12-07"

CSS = """
*{box-sizing:border-box}html{background:#09090D}
body{margin:0;font-family:Inter,system-ui,-apple-system,sans-serif;color:#e4e4ea;background:#09090D;line-height:1.7;font-size:17px}
a{color:#b794f6}a:hover{color:#d6bcfa}
header,main,footer{max-width:760px;margin:0 auto;padding:0 20px}
header{display:flex;justify-content:space-between;align-items:center;padding-top:22px;padding-bottom:22px;border-bottom:1px solid #22222c}
.brand{font-family:Orbitron,Inter,sans-serif;font-weight:900;font-size:22px;letter-spacing:2px;color:#b794f6;text-decoration:none}
.cta{background:#c6f432;color:#09090D;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:999px;font-size:15px;display:inline-block}
.cta:hover{background:#d8ff5c;color:#09090D}
main{padding-top:36px;padding-bottom:40px}
.crumbs{font-size:14px;color:#8b8b9c;margin-bottom:12px}.crumbs a{color:#8b8b9c}
h1{font-family:Orbitron,Inter,sans-serif;font-size:34px;line-height:1.25;margin:0 0 12px;color:#fff}
h2{font-size:24px;margin:40px 0 8px;color:#fff}h3{font-size:19px;margin:26px 0 4px;color:#fff}
.meta{color:#8b8b9c;font-size:14px;margin-bottom:28px}
.lead{font-size:19px;color:#c9c9d6}
.box{background:#13131a;border:1px solid #2a2a36;border-radius:14px;padding:18px 22px;margin:28px 0}
.box strong{color:#fff}
ol li,ul li{margin:6px 0}
.card{display:block;background:#13131a;border:1px solid #2a2a36;border-radius:14px;padding:20px 22px;margin:16px 0;text-decoration:none;color:#e4e4ea}
.card:hover{border-color:#b794f6}.card h2{margin:0 0 6px;font-size:21px}
footer{border-top:1px solid #22222c;padding-top:22px;padding-bottom:40px;color:#8b8b9c;font-size:14px}
footer a{color:#8b8b9c;margin-right:14px}
@media(max-width:600px){h1{font-size:27px}body{font-size:16px}}
"""

def page(path, title, desc, h1, body_html, crumbs, jsonld, og_type="article"):
    url = SITE + path
    crumb_html = " / ".join(
        f'<a href="{u}">{html.escape(n)}</a>' if u else html.escape(n) for n, u in crumbs
    )
    ld = json.dumps(jsonld, ensure_ascii=False, indent=1)
    doc = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}" />
<link rel="canonical" href="{url}" />
<meta name="robots" content="index, follow, max-image-preview:large" />
<meta name="theme-color" content="#09090D" />
<link rel="icon" href="/favicon.ico" sizes="32x32" />
<link rel="icon" type="image/png" href="/icon-512.png" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<meta property="og:type" content="{og_type}" />
<meta property="og:site_name" content="Vex" />
<meta property="og:title" content="{html.escape(title)}" />
<meta property="og:description" content="{html.escape(desc)}" />
<meta property="og:url" content="{url}" />
<meta property="og:image" content="{SITE}/og.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="{html.escape(title)}" />
<meta name="twitter:description" content="{html.escape(desc)}" />
<meta name="twitter:image" content="{SITE}/og.png" />
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Orbitron:wght@800;900&display=swap" rel="stylesheet">
<style>{CSS}</style>
<script type="application/ld+json">
{ld}
</script>
</head>
<body>
<header><a class="brand" href="/">VEX</a><a class="cta" href="/?utm_source=guides&amp;utm_medium=content&amp;utm_campaign=seo">Test your idea free</a></header>
<main>
<div class="crumbs">{crumb_html}</div>
<h1>{html.escape(h1)}</h1>
{body_html}
</main>
<footer>
<p><a href="/">Vex</a><a href="/guides/">Guides</a><a href="/sample">Sample report</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></p>
<p>Vex is a free AI startup idea validator. Structured opinions, not financial or legal advice.</p>
</footer>
</body>
</html>
"""
    d = os.path.join(OUT, path.strip("/").removeprefix("guides").strip("/"))
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, "index.html"), "w") as f:
        f.write(doc)


def faq_ld(qas):
    return {
        "@type": "FAQPage",
        "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
            for q, a in qas
        ],
    }


def faq_html(qas):
    return "\n".join(f"<h3>{html.escape(q)}</h3>\n<p>{html.escape(a)}</p>" for q, a in qas)


def article_ld(path, headline, desc, crumbs, qas):
    url = SITE + path
    graph = [
        {
            "@type": "Article",
            "@id": url + "#article",
            "headline": headline,
            "description": desc,
            "url": url,
            "mainEntityOfPage": url,
            "datePublished": DATE,
            "dateModified": DATE,
            "image": SITE + "/og.png",
            "author": {"@type": "Organization", "name": "Vex", "url": SITE + "/"},
            "publisher": {"@type": "Organization", "name": "Vex", "url": SITE + "/", "logo": {"@type": "ImageObject", "url": SITE + "/icon-512.png"}},
        },
        {
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + (u or path)}
                for i, (n, u) in enumerate(crumbs)
            ],
        },
    ]
    if qas:
        graph.append(faq_ld(qas))
    return {"@context": "https://schema.org", "@graph": graph}


CTA_BOX = (
    '<div class="box"><strong>Want a fast first check?</strong> Type your idea into '
    '<a href="/?utm_source=guides&amp;utm_medium=content&amp;utm_campaign=seo">Vex</a>. '
    "It searches the web for real competitors, then five AI advisors score the idea and say "
    "PROCEED, PIVOT or KILL, with the top risks and the one question to answer first. "
    "It's free and needs no signup. Use it as a starting point, not a substitute for talking to customers.</div>"
)

# ---------------------------------------------------------------- guide 1
G1 = "/guides/how-to-validate-a-startup-idea/"
G1_TITLE = "How to validate a startup idea before you build it (7 steps)"
G1_DESC = "A practical, step-by-step way to validate a startup idea in days, not months: write the problem down, check competitors, find real pain, talk to customers, run a smoke test and decide."
G1_QAS = [
    ("How long does it take to validate a startup idea?",
     "A first pass takes a few days: an hour to write the problem down and check competitors, a few days to talk to 10 to 15 potential customers, and a week or two if you run a landing page or pre-sale test. You are not trying to prove the idea will succeed, only to find out early whether it's worth more of your time."),
    ("Can I validate a startup idea without building anything?",
     "Yes, and you should start that way. Competitor research, customer conversations, a landing page with a clear offer and a pre-sale or waitlist all test demand before you write code. Build only the smallest thing that answers the question you still can't answer."),
    ("What counts as real validation?",
     "Something that costs the customer: money (a pre-order or deposit), time (a scheduled call, using a manual version every week) or reputation (introducing you to their boss). Compliments, likes and 'I would use that' are not validation."),
    ("Is it bad if my idea already has competitors?",
     "Usually not. Competitors prove people pay to solve the problem. What matters is whether you can serve a specific group better, cheaper or more simply, and whether you can reach those customers. No competitors at all can mean nobody wants it."),
    ("Can an AI tool validate my startup idea?",
     "An AI tool can do the desk research fast: find competitors, point out risks and pressure-test your assumptions. It can't tell you whether real people will pay. Use it to sharpen the idea, then validate demand with customers."),
]
G1_BODY = f"""
<div class="meta">Updated 7 December 2026 · 8 minute read</div>
<p class="lead">Most startup ideas don't fail because the code was bad. They fail because nobody needed the thing, someone already did it better, or the founder couldn't reach the people who'd pay. Validation is how you find that out in days instead of after six months of building.</p>
<p>Here's a simple process you can run this week. It works for apps, SaaS, marketplaces and side projects.</p>

<h2>1. Write the problem in one sentence</h2>
<p>Before anything else, finish this sentence: <em>"[Specific people] struggle with [specific problem] when [situation], and today they [current workaround]."</em></p>
<p>If you can't name the people, the moment the problem shows up and what they do about it now, you don't have an idea yet, you have a theme. "An app for fitness" is a theme. "Night-shift nurses can't find a gym open at 7 a.m. near the hospital, so they skip workouts" is a problem you can test.</p>

<h2>2. Check who already does it</h2>
<p>Spend an hour searching like a customer would. Search the problem, not your solution. Look at:</p>
<ul>
<li>Google results for the problem and for "[problem] app" or "[problem] software"</li>
<li>App stores, Product Hunt and software directories</li>
<li>Reddit and forums where your customers complain</li>
</ul>
<p>Write down each competitor, what they charge and what their reviews complain about. Competitors are good news if people pay them. The complaints in their reviews are often your opening.</p>
{CTA_BOX}

<h2>3. Find evidence of pain</h2>
<p>Real problems leave traces. Look for people describing the problem in their own words, asking for recommendations, or building clumsy workarounds: spreadsheets, group chats, paying someone to do it by hand. A workaround that costs time or money is the strongest signal you'll find without talking to anyone.</p>

<h2>4. Talk to 10 to 15 potential customers</h2>
<p>This is the step people skip, and the one that matters most. Don't pitch. Ask about their life:</p>
<ul>
<li>"When did this last happen to you? Walk me through it."</li>
<li>"What did you do about it?"</li>
<li>"What have you tried? What did it cost?"</li>
<li>"What's annoying about how you handle it now?"</li>
</ul>
<p>Avoid "Would you use an app that…?" Almost everyone says yes to be polite. Past behaviour tells you far more than opinions about the future. The book <em>The Mom Test</em> by Rob Fitzpatrick covers this well.</p>

<h2>5. Run a smoke test</h2>
<p>Put up a one-page site that describes the outcome you promise, who it's for and the price. Add one clear action: join a waitlist, book a call or pre-order. Send it to the people you talked to and to the communities where they hang out. Count how many take the action, not how many visit.</p>

<h2>6. Ask for a commitment</h2>
<p>The strongest validation costs the customer something: a pre-payment, a deposit, a letter of intent, or regular use of a manual version you run by hand. Ten people who paid are worth more than a thousand who said "cool idea".</p>

<h2>7. Decide: build, change or drop it</h2>
<p>Set your criteria before you start, so you can't talk yourself into it afterwards. For example: "If fewer than 5 of 15 people describe this as a top-three problem, or nobody pre-orders, I change the idea or drop it."</p>
<p>Three outcomes are all fine:</p>
<ul>
<li><strong>Build it</strong>: the pain is real, people pay to solve it, and you can reach them.</li>
<li><strong>Change it</strong>: the pain is real but your angle isn't. Narrow the audience, change the price or solve a nearby problem.</li>
<li><strong>Drop it</strong>: nobody cares enough. You just saved months. Take what you learned to the next idea.</li>
</ul>

<h2>Common mistakes</h2>
<ul>
<li>Asking friends and family. They love you, so they're the worst judges of your idea.</li>
<li>Counting likes, followers or compliments as demand.</li>
<li>Building the full product "to see if people want it".</li>
<li>Targeting "everyone". Start with one group you can actually reach.</li>
<li>Ignoring how you'll find customers. A great product nobody hears about fails too.</li>
</ul>

<p>Next: run your idea through the <a href="/guides/startup-idea-checklist/">startup idea checklist</a>, 12 questions to answer before you build.</p>

<h2>Questions</h2>
{faq_html(G1_QAS)}
"""
G1_CRUMBS = [("Vex", "/"), ("Guides", "/guides/"), ("How to validate a startup idea", None)]

# ---------------------------------------------------------------- guide 2
G2 = "/guides/startup-idea-checklist/"
G2_TITLE = "Startup idea checklist: 12 questions to answer before you build"
G2_DESC = "A short checklist to pressure-test a startup idea: the problem, the customer, competitors, money, reach and risks. Answer these 12 questions before you write code."
G2_QAS = [
    ("How do I know if my startup idea is good?",
     "A good idea solves a painful, frequent problem for a specific group you can reach, people already spend money or time on it, and you have a clear reason they'd switch to you. If you can't answer those plainly, test more before building."),
    ("How many questions do I need to answer yes to?",
     "There's no passing score. A clear no on the problem, the customer or the money questions is usually serious. A no on the others often just means you need to change the plan."),
    ("What should I do if my idea fails the checklist?",
     "Look at which question failed. A weak problem usually means dropping the idea or finding a nearby, more painful problem. A crowded market can mean picking a narrower audience. A reach problem can mean choosing customers you can actually get to."),
]
CHECK = [
    ("The problem", [
        ("Can you describe the problem in one sentence, without mentioning your solution?", "If the sentence needs your product in it, you're describing a solution looking for a problem."),
        ("How often does it happen, and how painful is it?", "Frequent and painful beats rare and mildly annoying. Daily headaches make better businesses than yearly ones."),
        ("What do people do about it today?", "A costly or clumsy workaround is a strong sign of real pain. \"Nothing\" often means it doesn't hurt enough."),
    ]),
    ("The customer", [
        ("Who exactly has this problem?", "Name a group narrow enough that you could list ten real people in it."),
        ("Have you talked to at least ten of them?", "Not friends, not family, not people being polite. Ask about past behaviour, not hypotheticals."),
        ("Where do they gather?", "Communities, forums, events, newsletters. If you can't name where they are, you can't reach them."),
    ]),
    ("The market", [
        ("Who already solves this, and what do they charge?", "Search the problem the way a customer would. List competitors, prices and what their reviews complain about."),
        ("Why would someone switch to you?", "Cheaper, simpler, faster, or made for a specific group the big players ignore. \"Better design\" alone rarely is enough."),
        ("Is the timing right?", "What changed recently (technology, rules, habits) that makes this possible or needed now?"),
    ]),
    ("Money and risk", [
        ("Who pays, and how much?", "The user and the buyer aren't always the same person. Name who signs off and roughly what they'd pay."),
        ("Can you build a first version in weeks, not months?", "Find the smallest version that proves people want it. You can often run it by hand first."),
        ("What's the one thing that would kill it?", "Regulation, a platform that could shut you out, costs that grow with every user, or a giant that could copy it in a weekend. Know it before you start."),
    ]),
]
items = []
n = 0
for section, qs in CHECK:
    items.append(f"<h2>{html.escape(section)}</h2>\n<ol start=\"{n + 1}\">")
    for q, a in qs:
        n += 1
        items.append(f"<li><strong>{html.escape(q)}</strong><br>{html.escape(a)}</li>")
    items.append("</ol>")
G2_BODY = f"""
<div class="meta">Updated 7 December 2026 · 5 minute read</div>
<p class="lead">Before you spend months building, spend an hour with these twelve questions. They cover the reasons most new products fail: no real problem, the wrong customer, a crowded market, no way to make money, or a risk nobody looked at.</p>
<p>Be honest. A question you can't answer isn't a failure, it's your next thing to test.</p>
{''.join(items)}
{CTA_BOX}
<h2>Then what?</h2>
<p>If the problem and customer questions hold up, move on to testing demand with real people. The <a href="/guides/how-to-validate-a-startup-idea/">step-by-step validation guide</a> shows how: customer conversations, a smoke test and asking for a real commitment.</p>

<h2>Questions</h2>
{faq_html(G2_QAS)}
"""
G2_CRUMBS = [("Vex", "/"), ("Guides", "/guides/"), ("Startup idea checklist", None)]

# ---------------------------------------------------------------- index
GI = "/guides/"
GI_TITLE = "Startup idea validation guides | Vex"
GI_DESC = "Free guides on validating a startup idea before you build it: a step-by-step process and a 12-question checklist."
GI_BODY = f"""
<p class="lead">Short, practical guides for testing a startup idea before you spend months building it.</p>
<a class="card" href="{G1}"><h2>{html.escape(G1_TITLE)}</h2><p>{html.escape(G1_DESC)}</p></a>
<a class="card" href="{G2}"><h2>{html.escape(G2_TITLE)}</h2><p>{html.escape(G2_DESC)}</p></a>
{CTA_BOX}
"""
GI_LD = {
    "@context": "https://schema.org",
    "@graph": [
        {"@type": "CollectionPage", "@id": SITE + GI, "name": GI_TITLE, "description": GI_DESC, "url": SITE + GI,
         "hasPart": [{"@type": "Article", "headline": G1_TITLE, "url": SITE + G1},
                     {"@type": "Article", "headline": G2_TITLE, "url": SITE + G2}]},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Vex", "item": SITE + "/"},
            {"@type": "ListItem", "position": 2, "name": "Guides", "item": SITE + GI}]},
    ],
}

page(G1, G1_TITLE + " | Vex", G1_DESC, G1_TITLE, G1_BODY, G1_CRUMBS, article_ld(G1, G1_TITLE, G1_DESC, G1_CRUMBS, G1_QAS))
page(G2, G2_TITLE + " | Vex", G2_DESC, G2_TITLE, G2_BODY, G2_CRUMBS, article_ld(G2, G2_TITLE, G2_DESC, G2_CRUMBS, G2_QAS))
page(GI, GI_TITLE, GI_DESC, "Guides", GI_BODY, [("Vex", "/"), ("Guides", None)], GI_LD, og_type="website")
print("ok")
