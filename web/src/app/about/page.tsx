import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/Page";
import { PlayInView } from "@/components/PlayInView";
import { SOCIAL_LINKS } from "@/config/links";
import { PROJECTS } from "@/config/projects";
import { alternates, openGraph } from "@/content/site";
import { inlineSvg } from "@/lib/inline-svg";

export const metadata: Metadata = {
  title: "About",
  description: "AI scientist at beltech.ai, running inference on 300 cameras across 27 cities.",
  alternates: alternates("/about"),
  openGraph: openGraph("/about", "/og/about.png"),
};

const stackgrad = PROJECTS.find((p) => p.name === "stackgrad")!;

export default function About() {
  return (
    <Page>
      <h1 className="page-title">About</h1>
      {/* Phones get the photo above the text: floated, it left the first paragraph a 176px strip at 360px. */}
      <div className="mt-8 mb-4 sm:float-right sm:ml-6">
        <figure className="w-28 rotate-3 bg-paper p-2 pb-6 shadow-[var(--shadow-card)] transition-transform duration-500 hover:rotate-0 sm:w-36">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/photo.jpeg" alt="Samit Mohan" width={460} height={460} className="aspect-square w-full object-cover" />
        </figure>
      </div>

      <div className="space-y-5 text-[16px] leading-[1.6] text-[color:var(--prose)] sm:mt-8">
        <p>
          I am an AI scientist at <a className="link" href="https://beltech.ai">beltech.ai</a>, building models and
          optimising inference for security, surveillance, and traffic management across 27 cities, processing 300 cameras 24/7,
          serving models with latency &lt;= 10ms.
        </p>
        <p>
          I graduated from New Horizon College of Engineering in 2024 with a degree in Computer Science and a 9.4 CGPA.
          Creating multiple programming competitions and mentoring juniors in algorithms led me to start a coding culture in
          my college and create a club around it. I interned at MakeMyTrip and Genpact where I worked on reinforcement
          learning algorithms and classical ML.
        </p>
        <p>
          I also love to teach and write. I TA&rsquo;d a 16-week AI Engineering cohort for 200+ senior engineers
          at <a className="link" href="https://aiengg.dev/">aiengg.dev</a>, designing their curriculum, taking classes, and
          solving doubts. I wrote a few hundred deep learning implementation and system design problems for{" "}
          <a className="link" href="https://www.tensortonic.com/">tensortonic.com</a>, which serves 50k+ users. Writing the
          backward pass is the only way I have found to learn anything, which is why the{" "}
          <a className="link" href="/blog">blog</a> exists.
        </p>
        <p>
          <a className="link" href="https://www.youtube.com/watch?v=JuYeHPFR3f0">I want to be the very best, like no one ever was.</a>
        </p>
      </div>

      <section id="projects" className="clear-both mt-16">
        <h2 className="text-[15px]">Projects</h2>
        <h3 className="mt-4 text-[16px] font-semibold text-ink">{stackgrad.name}</h3>
        <p className="text-[16px] leading-[1.6] text-[color:var(--prose)]">{stackgrad.blurb}</p>
        <p className="meta mt-1">{stackgrad.headline}.</p>
        <p className="mt-2 flex gap-4 text-[14px]">
          <Link prefetch={false} className="link" href="/blog/minitorch">post</Link>
          <a className="link" href={stackgrad.repoUrl}>source</a>
          <a className="link" href={stackgrad.docsUrl}>docs</a>
          <a className="link" href={stackgrad.pypiUrl}>pypi</a>
        </p>
        <PlayInView svg={inlineSvg(stackgrad.figure!)} className="mt-5 w-full max-w-[300px] text-ink [&>svg]:h-auto [&>svg]:w-full" />
      </section>

      <section className="mt-16">
        <h2 className="text-[15px]">Elsewhere</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {SOCIAL_LINKS.map((l) => (
            <a key={l.href} className="pill" href={l.href}>
              {l.label}
            </a>
          ))}
          {/* For agents and LLMs: the whole site as one markdown file (and /profile.json). */}
          <a className="pill" href="/samit.md">samit.md</a>
        </div>
      </section>
    </Page>
  );
}
