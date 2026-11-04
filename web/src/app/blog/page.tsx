import type { Metadata } from "next";
import { PostList } from "@/components/PostList";
import { getAllPosts } from "@/lib/blog";
import { alternates } from "@/content/site";

export const metadata: Metadata = {
  title: "Blog",
  description: "Notes on transformers, inference, training, and the maths underneath.",
  alternates: alternates("/blog"),
  openGraph: { images: ["/og/blog.png"] },
};

export default function Blog() {
  return <PostList tab="technical" posts={getAllPosts()} />;
}
