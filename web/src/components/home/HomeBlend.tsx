import Link from "next/link";
import { CopyEmail } from "@/components/CopyEmail";
import { LossSurfaceLazy as LossSurface } from "@/components/LossSurfaceLazy";
import { Page } from "@/components/Page";
import { LabCards } from "@/components/LabCards";
import { EMAIL, FEATURED, HANDLE, LAB } from "@/content/site";
import { deferScripts } from "@/lib/defer-scripts";
import { getPost } from "@/lib/blog";

/** Direction A: calm grey column (shwn), warm paper and red ink (stympaul). */
export function HomeBlend() {
  const featured = FEATURED.flatMap((slug) => {
    const p = getPost(slug);
    return p ? [p] : [];
  });
  return (
    <Page>
      {/* The one bold thing on the page: the loss surface, wider than the column, with the intro beside it.
          Phones get the intro first and the surface under it. */}
      <section className="md:relative md:left-1/2 md:grid md:w-[min(1040px,calc(100vw-48px))] md:-translate-x-1/2 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-center md:gap-12">
        <div>
          <h1 data-hero className="text-[30px] leading-[1.15] font-bold tracking-[-0.02em] text-ink md:text-[34px]">
            Hey, I&apos;m Samit, an AI scientist at <a className="link" href="https://beltech.ai">beltech.ai</a>.
          </h1>
          {/* Copy from /about, trimmed to sit under the h1. */}
          <p className="mt-5 text-[16px] leading-[1.6] text-[color:var(--prose)]">
            I build models and optimise inference for security, surveillance, and traffic management across 27 cities,
            processing 300 cameras 24/7, serving models with latency &lt;= 10ms.
          </p>
          <div className="mt-5 text-[15px]">
            Say hi at <CopyEmail className="chip" email={EMAIL} /> or find me as{" "}
            <a className="chip" href={`https://github.com/${HANDLE}`}>@{HANDLE}</a>.
          </div>
        </div>
        <div className="mt-10 md:mt-0">
          <LossSurface />
        </div>
      </section>

      <section className="mt-20">
        <SectionHead title="Blog" href="/blog" more="all posts" />
        <ul className="mt-4">
          {featured.map((p) => (
            <li key={p.slug}>
              <Link href={`/blog/${p.slug}`} prefetch={false} className="group flex items-baseline justify-between gap-4 border-b border-hairline py-3">
                <span className="text-ink transition-colors group-hover:text-accent">{p.title}</span>
                <span className="meta shrink-0">{p.readingTime} min</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-20">
        <SectionHead title="Widgets" />
        <div className="mt-4">
          <LabCards
            widgets={LAB.map((w) => ({
              ...w,
              html: deferScripts(`<link rel="stylesheet" href="/widgets/${w.id}.css"><div id="${w.id}"></div><script src="/widgets/${w.id}.js"></script>`),
            }))}
          />
        </div>
      </section>
    </Page>
  );
}

function SectionHead({ title, href, more }: { title: string; href?: string; more?: string }) {
  return (
    <div className="flex items-baseline justify-between">
      <h2 className="text-[15px]">{title}</h2>
      {href && (
        <Link href={href} className="meta -my-1 inline-block py-1 hover:text-accent">
          {more}
        </Link>
      )}
    </div>
  );
}
