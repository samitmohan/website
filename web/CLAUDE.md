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
    site/, served at samitmohan.github.io. Neither site links to the other.
    Old personal URLs here (/things, /blog/personal, /fun, the three post
    slugs, fun.samitmohan.in) redirect there from vercel.json. Do not add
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
  <constraint added="2026-11-06">
    /blog/minitorch is the minitorch paper, not a markdown post: src/app/blog/minitorch/page.tsx renders
    src/paper/minitorch (a port of minitorch's ui/src) inside PostShell, the frame every markdown post uses;
    content/posts/*-minitorch.md holds only its title, date, description and measured `minutes`. Samit decided
    (2026-11-06, superseding the same day's "keep the paper's own look"): the paper keeps its structure (abstract,
    numbered sections titled as questions, numbered figures and tables, references, appendix) and its prose as written
    ("I dont want u to rewrite it my blog style", so ASD-STE100 does not apply to it), and wears the site's type,
    colours, post header, contents rail and dark mode. Other posts keep their own form; they do not take the paper's
    structure. Chart data colours are paper.css's --c-* in both themes, checked with the dataviz validator. The
    figures that called a server replay responses recorded from it; refresh the data with minitorch's
    scripts/record_replays.py and scripts/export_paper.py, then check with `node scripts/paper.mjs http://localhost:3211`.
  </constraint>
  <constraint added="2026-11-12">
    The minitorch paper says its results once (amends the 2026-11-06 structure list). The "abstract" label, the intro's
    results list and the Conclusion are gone; the Tldr paragraph and Figure 1 carry the headline numbers. The appendix
    keeps the Glossary, Scaling laws, Other models (Tables A1-A2, Figures A1-A2), Reproducing, Acknowledgements,
    References and Citation. Measurements the main text states in one line link to their file in minitorch's
    bench/results through `Res` (post/frame.tsx) instead of an appendix table. Declined, do not re-suggest: renaming the
    "Can it ...?" headings, replacing § cross-references, cutting the Glossary, References, Citation or Acknowledgements,
    cutting the lazy-evaluation subsection, and changing its frontmatter description.
  </constraint>
</user-constraints>

Before calling a change done, build and run the checks against the export:
`npm run build`, `npx serve out -l 3211`, `node scripts/smoke.mjs
http://localhost:3211 shots`, `node scripts/interact.mjs`,
`node scripts/mobile.mjs http://localhost:3211` (must report 0 issues at 360
and 390px), `node scripts/svg-blocks.mjs` (no blank lines inside inline SVGs
in posts; a blank line silently cuts the rest of the figure out of the SVG),
`node scripts/math-blocks.mjs` (display math needs $$ on their own lines;
single-line $$...$$ silently renders as inline math), `node scripts/type-audit.mjs
http://localhost:3211` (readability of the rendered pages: judges size by measured
x-height, Source Sans 3's being 0.486em; a font variable that no longer exists makes the
whole font-family declaration fall back to the inherited face), `node scripts/paper.mjs
http://localhost:3211` (the minitorch paper and its replayed figures), and
`node scripts/perf.mjs http://localhost:3211` (load, scroll and prefetch per route; it
fails when a page prefetches a post nobody clicked).
