@AGENTS.md

<user-constraints>
  <!-- Constraints defined by the user during conversation. Mandatory. -->
  <constraint added="2026-08-20">
    Never deploy to Vercel without explicit permission. No `vercel deploy`,
    no `vercel --prod`, no push to a branch that triggers a deploy. Verify
    changes locally (`npm run dev`, `npm run build`) and hand the result back
    for review instead.
  </constraint>
  <constraint added="2026-10-20">
    Preview deploys are allowed: `vercel deploy` without `--prod`, which gives
    a *.vercel.app URL. Production and the samitmohan.in domain stay off-limits
    until Samit says to publish there. Never `vercel --prod`, never `vercel
    promote`, never alias a deployment to samitmohan.in.
  </constraint>
  <constraint added="2026-10-19">
    The site follows design direction A: shwn.design's calm 620px column and
    blur-in reveals, stympaul.com's warm paper and red ink, colehardik.in's
    dark mode and double-click theme switch. Borrow patterns from those
    sites, never their copy, assets or code.
  </constraint>
  <constraint added="2026-11-12">
    samitmohan.in is a work portfolio only (supersedes the 2026-10-19 two-tab
    blog). Personal content (Things, the trip gallery, #Top4, things-i-like,
    week-in-bombay, week-in-goa) lives in the samitmohan.github.io repo under
    site/, served at samitmohan.in/fun: the rewrites in vercel.json pass that path through to GitHub Pages (Samit, 2027-01-01). This site does not link to it; its nav links
    back here (Samit, 2027-01-01).
    Old personal URLs here (/things, /blog/personal, /fun, the three post
    slugs, fun.samitmohan.in) redirect to /fun from vercel.json. Do not add
    personal pages, posts or photos back to this repo.
  </constraint>
  <constraint added="2026-10-19">
    Never invent personal content (likes, captions, lists, facts about Samit).
    Text shown as his must come from his own sources: posts, the about copy,
    or what he says in conversation. Stand-ins are allowed only when marked
    `placeholder: true` in the data.
  </constraint>
  <constraint added="2026-10-20">
    Technical post prose (content/posts) follows ASD-STE100 Simplified
    Technical English: short sentences, active voice, simple approved words,
    one idea per sentence. No AI slop (see ~/.claude/skills/stop-slop). Keep
    Samit's voice and facts; never invent content. Leave his slang,
    profanity, rhetorical setups ("How? Calculus."), contractions, and
    deliberate double periods or double spaces as they are.
  </constraint>
  <constraint added="2026-10-21">
    Blog check rules for technical posts. Every review of a post checks all of:
    1. ASD-STE100 language and no AI slop (constraint above).
    2. Facts: verify claims, numbers and arithmetic; fix wrong ones, flag the
       ones that cannot be verified.
    3. Flow of the data: the post explains a term, model or step before any
       text, table or figure uses it. Overview figures, summary tables and
       comparisons that depend on later sections go after those sections,
       never at the top (e.g. the YOLO pipeline figure and metrics table sit
       after post-processing, not before "before YOLO"). A term explained in
       another post links there on first use, e.g. "CNN" in the YOLO post
       links to /blog/nn#mnist-from-minitorch-custom-implementation-of-pytorch.
    4. Navigation: a post with a hand-written index gets the side contents
       rail (page.tsx strips the index at render time); every in-page link
       resolves to a real heading id in the build.
    Fixes under rules 1-4 are applied directly. Removing sections, moving
    content around, or adding new voice/style material (e.g. George Hotz
    style openings) is suggested first and applied only after Samit approves.
  </constraint>
  <constraint added="2026-10-22">
    Declined content moves; do not do or re-suggest them: cutting the Python
    tricks post, merging nn into math, shrinking interview Q5 to a link,
    reordering FEATURED in src/content/site.ts.
  </constraint>
  <constraint added="2026-10-19">
    Facts: beltech.ai runs inference on 300 cameras for 24/7 surveillance and
    monitoring. Not 60k.
  </constraint>
  <constraint added="2026-10-19">
    No explanatory intro lines under page titles; headings speak for
    themselves. No sign-off text in the footer.
  </constraint>
  <constraint added="2026-10-19">
    Buttons and link-chips are soft grey filled chips (accent-filled when
    selected, as of 2026-11-04). No outlined oval buttons.
  </constraint>
  <constraint added="2026-11-04">
    Light paper is the default theme; dark stays one double-click away.
    Amends direction A: no blur-in reveals or entrance animations on text
    blocks. Retired as AI-template chrome, do not bring back: fixed grid
    lines, goo nav hover, typed-text bio, ticking footer clock, frosted
    backdrop-blur modals, 22-28px radii with soft two-layer shadows, the
    blue/purple glow on the PS2 gallery. Colour and hand-made marks (crayon,
    riso, doodles) live in the chrome; post body typography stays calm.
  </constraint>
  <constraint added="2026-11-04">
    The crayon box is the chosen hand-made look; wax, riso and doodle looks were
    previewed and rejected. Section heads, the nav chip and .chip tints use the
    theme accent (vader's heads are its black accent, not the tomato crayon: Samit, 2026-11-06); list rows carry eight fixed crayon marks through the #wax
    filter in layout.tsx. `node scripts/contrast.mjs` must pass after any token
    or accent change. "From scratch" stays out of the site's own copy; the home bio line that carried it
    was removed (Samit, 2026-11-06). The home header is the intro line plus one sentence from the /about copy
    (27 cities, 300 cameras, &lt;= 10ms); the teaching sentence stays on /about only (Samit, 2026-11-13).
  </constraint>
  <constraint added="2026-11-06">
    Type, site-wide (Samit: "keep the font that was originally there in my minitorch research blog across my website";
    supersedes the 2026-11-04 Schibsted/Gloock/Spline/Newsreader set): Source Sans 3 for text, titles and UI, and
    JetBrains Mono for code and meta, both through next/font in layout.tsx. --font-sans, --font-serif and
    --font-reading all point at Source Sans 3; post body text is 17px/1.6; titles are bold. The OG cards use the
    same face from scripts/fonts. Inter Tight, Instrument Serif and Geist Mono stay retired as template defaults.
  </constraint>
  <constraint added="2026-11-04">
    Page and post titles use `.page-title` (40px bold, no underline or accent stroke under it; removed 2026-11-04).
    Links to posts never prefetch (prefetch={false}): a post's payload is 0.1-1 MB, and Next's default prefetch pulled
    every linked post into the page. `node scripts/perf.mjs` fails on any post fetched without a click.
  </constraint>
  <constraint added="2026-11-06">
    No reading-progress bar on posts (Samit: "i dont like that; remove"). Retired like the chrome in the 2026-11-04
    constraint above; do not bring it back.
  </constraint>
  <constraint added="2026-11-20">
    /blog/minitorch is the stackgrad post, rewritten in Karpathy's voice and approved by Samit on 2026-11-20 (it
    supersedes the paper constraints of 2026-11-06, 2026-11-12 and 2026-11-17 and their declined lists). It is a
    markdown post, content/posts/*-minitorch.md, with live figures: a line `> **Figure key:** caption` draws
    FIGURES[key] from src/paper/minitorch/Figures.tsx, and src/app/blog/minitorch/page.tsx renders the two. Plain
    headings, inline links, no reference list or glossary; Samit's voice and asides stay, so ASD-STE100 rewriting does
    not apply. Each topic gives an intuition or analogy before its formula, with an illustration where words struggle.
    Every number comes from stackgrad's result files: refresh the figures' data with stackgrad's
    scripts/record_replays.py and scripts/export_paper.py, then check with `node scripts/paper.mjs http://localhost:3211`.
    Chart data colours are paper.css's --c-* in both themes.
  </constraint>
  <constraint added="2026-11-20">
    From the 2026-11-20 site audit (Samit: "We'll do everything else"): /interviews is off the work site (the route, its
    filter and loader were deleted; content/interviews.json stays as the source, and git history has the page), and the
    old public/samit-resume.pdf is gone (it said 60k cameras). The cv link returns only with a refreshed PDF. Declined from
    that audit, do not re-suggest: a projects block on the home page, a CV link in the home intro, expanding the beltech
    write-up, a result for the YOLOv1 card, retitling Inference Engineering / How to read a paper / C Internals, and moving
    600LC and the Spotify MCP post off this site.
  </constraint>
  <constraint added="2026-11-27">
    From the 2026-11-26 audit (Samit's answers): the no-cross-link rule covers personal pages and demos, not project
    docs. Links to samitmohan.github.io/stackgrad (the stackgrad docs, from posts and the projects board) stay; the
    /ask demo and /interviews are not linked from this site. public/study/minitorch-plan.html stays public. The aiengg.dev
    line on /about keeps "16-week" and "200+": those are Samit's cohort's numbers, not what aiengg.dev lists today. The
    beltech sentence ends at "latency &lt;= 10ms" with no hardware phrase. Post frontmatter descriptions are Samit's to
    write; audits report them, fixes leave them alone. Measured and rejected: content-visibility on post bodies (it
    raised blocked time, minitorch 334 -> 387 ms, math 11 -> 131 ms).
  </constraint>
  <constraint added="2026-11-30">
    Declined, do not re-suggest: rewriting the home LossSurface off three.js (135 KB, loads after idle) and replacing
    motion on /projects with View Transitions (48 KB). The home widget row stays inside the text column with whole
    cards only: one per view on phones, two from md up; no bleed to the window edge and no fade mask (Samit: "the
    widgets are continuous towards end of page which doesnt look nice").
  </constraint>
  <constraint added="2026-12-07">
    Project write-ups on /projects are one line each: the problem, then what Samit did (Samit: "my project
    descriptions are too long, they can be one liners"). No "how it works" paragraph; the numbers list stays. The
    home email chip copies the address on click and says "copied" (CopyEmail.tsx), with mailto as the fallback.
    The Inference Engineering post is written in Samit's own blog voice, taken from compression-is-intelligence and
    minitorch (Samit: "make sure it writes in the same style as my other blogs"); ASD-STE100 does not apply to it.
    Extended 2026-12-07 to every post (Samit approved the microgpt and attention-residuals passes: "yes"): all
    blog prose is in his own voice, taken from compression-is-intelligence, minitorch and inference, and each post
    opens with its payoff. This supersedes the 2026-10-20 ASD-STE100 rule for post prose; the no-slop rules, the
    facts rules and the 2026-10-21 blog check rules 2-4 still apply. A new opening states only what the post
    itself shows; a claim that needs checking outside the post (e.g. "none of these names are in the data") gets
    checked or left out.
    Post figures share one colour language (Samit approved, 2026-12-07): six roles in globals.css, each with
    --fig-<role> (stroke/fill), --fig-<role>-ink (text) and --fig-<role>-soft (tint), for both themes: input
    (cerulean), weight (violet), output (fern), grad (tomato: gradients, errors, costs), focus (marigold/ochre:
    what the caption is about now), target (bubblegum: ground truth, labels). In any good/bad comparison, good is
    output and bad is grad. New or edited figures use these roles instead of per-post palettes; contrast.mjs
    checks every role pair.
    One exception to "neither site links to the other", approved by Samit: typing "fun" anywhere outside a text
    field goes to /fun (FunKeys.tsx), which is the personal site's Things page; on phones, three quick taps
    on the footer garden's "samit mohan" sticker do the same (Garden.tsx). No <a> for it, visible or hidden.
    The footer carries no links, only the garden and its palette controls (Samit: "it looks cleaner without");
    contact links live on /about and the home intro. The footer garden is 150/180px tall (phone/desktop).
    Declined after trying it: a view-transition title morph from post lists into the post (Samit: "i dont like the
    animation title glide"). motion is gone from /projects (supersedes the 2026-11-30 decline: Samit chose it after
    the projects click measured 941 ms on slow 4G, 47.5 KB of it motion); the write-up opens with the same CSS
    fade/sheet-in as the widget sheets. Nav items prefetch their page on hover, touch or focus (pages, never
    posts). Chips, pills, nav items and project cards scale to 0.97-0.98 while pressed.
  </constraint>
  <constraint added="2026-12-07">
    Award pass (Samit: "it has to look like it can win the wwdc awards"; he set CLAUDE.md rules aside for it). The home
    page opens on one bold thing: the loss surface, wider than the column, with "Hey, I'm Samit, an AI scientist at
    beltech.ai." as a bold h1 beside it, the
    bio sentence and contact chips. No credential pills under the h1 (tried and removed, Samit 2026-12-07). Hovering the surface previews SGD's path, dashed in the accent; a click drops balls.
    Tried and dropped: a typed-name first screen, a stack marquee, a wall of the post loops (loops stay in their posts).
    Kept from the WWDC-winner survey: /samit.md and /profile.json (no link on /about: Samit, 2027-01-01), "fig. N" numbers on widgets.
    Project case-study pages (/projects/<slug>) were built and removed (Samit 2026-12-07); do not re-suggest.
    Also tried and declined (Samit: "i actually like the current one more"): a 62px headline overlapping the
    surface, and a draw-in sweep of the wireframe on first load. The hero stays side by side at 34px. Link labels carry no trailing arrows; .meta text is Source Sans 3 with
    tabular numbers, and JetBrains Mono is for code and figure data only. The personal site stays separate behind the
    "fun" door; the footer sticker wiggles once on first hover as the hint.
  </constraint>
  <constraint added="2026-12-08">
    The /about photo stays the static polaroid (public/photo.jpeg). Tried and rejected on 2026-12-08, do not
    re-suggest: a depth-tilt cut-out of Samit (Samit: "keep the old one (static photo) looked professional"), and a
    full 3D model generated from one photo (Pixal3D; "the face looks bad"). His two existing videos cannot give a
    turnable 3D model (one only shows his front, the other has him moving); that needs a new walk-around capture.
  </constraint>
  <constraint added="2027-01-01">
    Chrome redesign (Samit approved; supersedes the crayon parts of 2026-11-04, the projects parts of 2026-11-30 and
    2026-12-07, and the pill nav). The nav is a flat 48px bar on solid paper: "samit mohan" (home), blog, about, and the
    disco-ball light switch at the right end (DiscoBall.tsx), the same on phones. One accent, ubuntu purple, in :root.
    Removed, do not bring back: the crayon colour picker, the crayon marks on post lists and widget cards, the pill nav,
    the phone colour knob, and the /projects page (vercel.json sends it to /about with a 307). /about shows stackgrad as
    the only project; no project line on the home page. /samit.md and /profile.json still list every project.
    The WebGPU post (/blog/webgpu) is off the site (Samit: "i dont like it anymore"); its files are in
    ~/personal/portfolio-archive/webgpu-post.
    Home widgets are four (softmax, attention, iou + nms, microGPT stepper): a 2x2 grid from md up, a swipe row on
    phones (supersedes the 2026-11-30 two-per-view row); the other toys live in their posts. stackgrad on /about is
    plain and small: name, one line, one number, text links, a 300px diagram that plays when scrolled to. Motion only
    follows something the visitor did. No confetti, cursor trails, sounds, blurred nav or product-style hero blocks.
    The mirror ball is the mark: the favicons are a simplified one (npm run icons), and the home link-preview card is
    the loss surface lit pink and blue (scripts/art/og-surface.png, then npm run og). The home surface itself
    stays plain: no disco light on it (Samit, 2027-01-01). The theme switch is one soft fade of the whole page, no circle wipe.
    The footer garden and its palette picker stay (Samit: "i like it its whimsy and joy").
    A first visit follows the device's light or dark setting; the visitor's own flip then wins (Samit approved; supersedes
    "light paper is the default theme" of 2026-11-04). Below xl, long posts have a contents strip in the nav (TocRail.tsx).
  </constraint>
</user-constraints>

Before calling a change done, build and run the checks against the export:
`npm run build`, `npx serve out -l 3211`, `node scripts/smoke.mjs
http://localhost:3211 shots`, `node scripts/interact.mjs`,
`node scripts/mobile.mjs http://localhost:3211` (must report 0 issues at 360
and 390px), `node scripts/svg-blocks.mjs` (no blank lines inside inline SVGs
in posts; a blank line silently cuts the rest of the figure out of the SVG),
`node scripts/anchors.mjs` (every in-page link lands on a real id), `node scripts/math-blocks.mjs` (display math needs $$ on their own lines;
single-line $$...$$ silently renders as inline math), `node scripts/type-audit.mjs
http://localhost:3211` (readability of the rendered pages: judges size by measured
x-height, Source Sans 3's being 0.486em; a font variable that no longer exists makes the
whole font-family declaration fall back to the inherited face), `node scripts/paper.mjs
http://localhost:3211` (the minitorch post and its replayed figures), and
`node scripts/perf.mjs http://localhost:3211` (load, scroll and prefetch per route; it
fails when a page prefetches a post nobody clicked).
