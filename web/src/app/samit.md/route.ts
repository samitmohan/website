import { SOCIAL_LINKS } from "@/config/links";
import { PROJECTS } from "@/config/projects";
import { getAllPosts } from "@/lib/blog";

export const dynamic = "force-static";

const BASE = "https://samitmohan.in";

// The site as one markdown file, for agents and LLMs that read a page rather than crawl it. Built from the same data
// as the pages, so it cannot drift from them.
export function GET() {
  const projects = PROJECTS.map((p) =>
    [
      `### ${p.name}`,
      "",
      p.what,
      "",
      `Stack: ${p.stack}. Source: ${p.repoUrl}`,
      ...(p.numbers?.length ? ["", ...p.numbers.map((n) => `- ${n}`)] : []),
    ].join("\n"),
  ).join("\n\n");
  const posts = getAllPosts()
    .map((p) => `- [${p.title}](${BASE}/blog/${p.slug}) (${p.date.slice(0, 10)})${p.description ? `: ${p.description}` : ""}`)
    .join("\n");
  const links = SOCIAL_LINKS.map((l) => `- ${l.label}: ${l.href.replace("mailto:", "")}`).join("\n");

  const body = `# Samit Mohan

AI scientist at beltech.ai. I build models and optimise inference for security, surveillance, and traffic management across 27 cities, processing 300 cameras 24/7, serving models with latency <= 10ms.

More about me: ${BASE}/about. The same facts as JSON: ${BASE}/profile.json.

## Links

${links}

## Projects

${projects}

## Writing

${posts}
`;
  return new Response(body, { headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
