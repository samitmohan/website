import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostShell, postMetadata } from "@/components/PostShell";
import { RunScripts } from "@/components/RunScripts";
import { PostToy } from "@/components/toys/PostToy";
import { POST_TOY_NAMES, type PostToyName } from "@/components/toys/names";
import { SITE_NAME } from "@/content/site";
import { getAllSlugs, getPost } from "@/lib/blog";
import { deferScripts } from "@/lib/defer-scripts";
import { markdownToHtml, type Heading } from "@/lib/markdown";

export const dynamicParams = false;

// A line `> **Toy key:** caption` draws the home page's toy of that name inside the post, the way the minitorch
// post draws its figures. Posts without one render as a single block, as before.
const TOY = /^> \*\*Toy ([a-z0-9-]+):\*\* (.*)$/gm;

export function generateStaticParams() {
  // /blog/minitorch draws live figures and has its own route (src/app/blog/minitorch).
  return getAllSlugs().filter((slug) => slug !== "minitorch").map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) return {};
  const m = postMetadata(post);
  return { ...m, openGraph: { ...m.openGraph, siteName: SITE_NAME, url: `/blog/${post.slug}` } };
}

/** Drops a hand-written "## index" / "## table of contents" section; the rail and contents box replace it. */
function withoutOwnIndex(md: string): string {
  const lines = md.split("\n");
  const start = lines.findIndex((l) => /^##\s+(index|contents|table of contents)\s*$/i.test(l));
  if (start < 0) return md;
  const len = lines.slice(start + 1).findIndex((l) => /^(#{1,6}\s|---\s*$)/.test(l));
  lines.splice(start, len < 0 ? lines.length - start : len + 1);
  return lines.join("\n");
}

export default async function PostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const headings: Heading[] = [];
  const parts = withoutOwnIndex(post.content).split(TOY); // markdown, key, caption, markdown, ...
  const body: React.ReactNode[] = [];
  for (let i = 0; i < parts.length; i += 3) {
    const html = deferScripts(await markdownToHtml(parts[i], post.math, headings));
    body.push(<RunScripts key={i} html={html} className={i === 0 ? "prose mt-10" : "prose"} />);
    if (i + 1 >= parts.length) break;
    const key = parts[i + 1];
    if (!POST_TOY_NAMES.includes(key as PostToyName)) throw new Error(`${slug}: no toy "${key}"`);
    const caption = (await markdownToHtml(parts[i + 2], false)).trim().replace(/^<p>|<\/p>$/g, "");
    body.push(
      <figure key={`toy-${i}`} className="my-10 flex flex-col items-center rounded-[var(--radius)] bg-surface px-4 py-6">
        <PostToy name={key as PostToyName} />
        <figcaption className="caption mt-3 max-w-[46ch] text-center" dangerouslySetInnerHTML={{ __html: caption }} />
      </figure>,
    );
  }
  return (
    <PostShell post={post} toc={headings}>
      {body}
    </PostShell>
  );
}
