import type { Metadata } from "next";
import { PostList } from "@/components/PostList";
import { getPersonalPosts } from "@/lib/blog";
import { alternates } from "@/content/site";

export const metadata: Metadata = {
  title: "Personal",
  description: "Trips, lists, and things that are not about machine learning.",
  alternates: alternates("/blog/personal"),
  openGraph: { images: ["/og/personal.png"] },
};

export default function Personal() {
  return <PostList tab="personal" posts={getPersonalPosts()} />;
}
