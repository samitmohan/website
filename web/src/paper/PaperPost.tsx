import type { ReactNode } from "react";
import { PostShell } from "@/components/PostShell";
import type { Post } from "@/lib/blog";
import { markdownToHtml, type Heading } from "@/lib/markdown";
import "./minitorch/paper.css";

const FIGURE = /^> \*\*Figure ([a-z0-9-]+):\*\* (.*)$/gm;

/** A markdown post with live figures: a line `> **Figure key:** caption` draws figures[key] above that caption. */
export async function PaperPost({ post, figures }: { post: Post; figures: Record<string, ReactNode> }) {
  const parts = post.content.split(FIGURE);  // markdown, key, caption, markdown, key, caption, ..., markdown
  const headings: Heading[] = [];
  const body = [];
  for (let i = 0; i < parts.length; i += 3) {
    body.push(<div key={i} className="md" dangerouslySetInnerHTML={{ __html: await markdownToHtml(parts[i], true, headings) }} />);
    if (i + 1 >= parts.length) break;
    const key = parts[i + 1];
    if (!(key in figures)) throw new Error(`${post.slug} post: no figure "${key}"`);
    const caption = (await markdownToHtml(parts[i + 2], true)).trim().replace(/^<p>|<\/p>$/g, "");
    body.push(
      <figure key={key} id={`figure-${key}`}>
        {figures[key]}
        <figcaption dangerouslySetInnerHTML={{ __html: caption }} />
      </figure>,
    );
  }
  return (
    <PostShell post={post} toc={headings}>
      <div className="prose mt-10">
        <article className="paper">{body}</article>
      </div>
    </PostShell>
  );
}
