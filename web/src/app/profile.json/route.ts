import { SOCIAL_LINKS } from "@/config/links";
import { PROJECTS } from "@/config/projects";
import { EMAIL } from "@/content/site";
import { getAllPosts } from "@/lib/blog";

export const dynamic = "force-static";

const BASE = "https://samitmohan.in";

// samit.md as structured data: who, what he built (with the measured numbers), and what he wrote.
export function GET() {
  const profile = {
    name: "Samit Mohan",
    url: BASE,
    jobTitle: "AI scientist",
    worksFor: { name: "beltech.ai", url: "https://beltech.ai" },
    summary:
      "Builds models and optimises inference for security, surveillance, and traffic management across 27 cities, processing 300 cameras 24/7, serving models with latency <= 10ms.",
    email: EMAIL,
    links: Object.fromEntries(SOCIAL_LINKS.filter((l) => l.external).map((l) => [l.label, l.href])),
    projects: PROJECTS.map((p) => ({
      name: p.name,
      summary: p.what,
      stack: p.stack.split(" · "),
      source: p.repoUrl,
      results: p.numbers ?? [],
    })),
    posts: getAllPosts().map((p) => ({ title: p.title, url: `${BASE}/blog/${p.slug}`, date: p.date.slice(0, 10) })),
  };
  return Response.json(profile, { headers: { "Cache-Control": "public, max-age=3600" } });
}
