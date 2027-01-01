import type { Metadata } from "next";
import { PostList } from "@/components/PostList";
import { getAllPosts } from "@/lib/blog";
import { alternates, openGraph } from "@/content/site";

export const metadata: Metadata = {
  title: "Blog",
  description: "Notes on transformers, inference, training, and the math underneath.",
  alternates: alternates("/blog"),
  openGraph: openGraph("/blog", "/og/blog.png"),
};

export default function Blog() {
  return <PostList posts={getAllPosts()} />;
}
