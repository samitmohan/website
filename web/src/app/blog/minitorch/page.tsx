import type { Metadata } from "next";
import { postMetadata } from "@/components/PostShell";
import { SITE_NAME } from "@/content/site";
import { getPost } from "@/lib/blog";
import { PaperPost } from "@/paper/PaperPost";
import { FIGURES } from "@/paper/minitorch/Figures";

// [slug] skips this slug so the figures' CSS and chart code stay off other posts.
const post = getPost("minitorch")!;

const meta = postMetadata(post);
export const metadata: Metadata = { ...meta, openGraph: { ...meta.openGraph, siteName: SITE_NAME, url: "/blog/minitorch" } };

export default function MinitorchPage() {
  return <PaperPost post={post} figures={FIGURES} />;
}
