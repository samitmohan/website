import type { Metadata } from "next";
import { Page } from "@/components/Page";
import { ProjectBoard, type BoardProject } from "@/components/ProjectBoard";
import { PROJECTS } from "@/config/projects";
import { getPost } from "@/lib/blog";
import { inlineSvg } from "@/lib/inline-svg";
import { alternates } from "@/content/site";

export const metadata: Metadata = {
  title: "Projects",
  description: "Things I built to understand them: a small GPT, an autograd engine, YOLO, a coding agent, and more.",
  alternates: alternates("/projects"),
  openGraph: { images: ["/og/projects.png"] },
};

export default function Projects() {
  const projects: BoardProject[] = PROJECTS.map((p) => ({
    slug: p.slug,
    name: p.name,
    stack: p.stack,
    blurb: p.blurb,
    repoUrl: p.repoUrl,
    liveUrl: p.liveUrl,
    figure: p.figure ? inlineSvg(p.figure) : "",
    what: p.what,
    how: p.how,
    numbers: p.numbers ?? [],
    posts: (p.posts ?? []).flatMap((slug) => {
      const post = getPost(slug);
      return post ? [{ slug, title: post.title }] : [];
    }),
  }));
  return (
    <Page wide>
      <header className="mx-auto max-w-[620px]">
        <h1 className="page-title">Projects</h1>
      </header>
      <div className="mt-10">
        <ProjectBoard projects={projects} />
      </div>
    </Page>
  );
}
