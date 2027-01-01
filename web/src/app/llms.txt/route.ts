import { getAllPosts } from "@/lib/blog";

export const dynamic = "force-static";

const BASE = "https://samitmohan.in";

// https://llmstxt.org - a plain-text map of the site for models that fetch it
// directly. Lists the same posts as RSS and the sitemap.
export function GET() {
  const posts = getAllPosts();

  const lines = posts.map(
    (post) => `- [${post.title}](${BASE}/blog/${post.slug}): ${post.description ?? ""}`.trimEnd()
  );

  const body = `# Samit Mohan

> AI scientist at beltech.ai, running inference on 300 cameras across 27 cities.

- Site: ${BASE}
- About: ${BASE}/about
- Blog: ${BASE}/blog
- Feed: ${BASE}/blog/rss.xml
- Everything on one page, in markdown: ${BASE}/samit.md
- Profile as JSON: ${BASE}/profile.json

## Posts

${lines.join("\n")}
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
