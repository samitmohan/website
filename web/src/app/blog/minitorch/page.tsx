import type { Metadata } from "next";
import { PostShell, postMetadata } from "@/components/PostShell";
import { getPost } from "@/lib/blog";
import { Paper, TOC } from "@/paper/minitorch/post/Paper";

// Title, date, minutes and description come from content/posts/*-minitorch.md, so the post lists, RSS and the sitemap
// see it as any other post. [slug] skips this slug: the paper is React, not markdown. Its own route keeps its CSS and
// chart code off the other posts.
const post = getPost("minitorch")!;

export const metadata: Metadata = postMetadata(post);

export default function MinitorchPage() {
  return (
    <PostShell post={post} toc={TOC}>
      <div className="prose mt-10">
        <Paper />
      </div>
    </PostShell>
  );
}
