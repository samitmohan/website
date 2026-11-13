import Link from "next/link";
import { LossSurfaceLazy as LossSurface } from "@/components/LossSurfaceLazy";
import { Page } from "@/components/Page";
import { LabCards } from "@/components/LabCards";
import { EMAIL, FEATURED, HANDLE, LAB } from "@/content/site";
import { deferScripts } from "@/lib/defer-scripts";
import { formatPostDate, getPost } from "@/lib/blog";

/** Direction A: calm grey column (shwn), warm paper and red ink (stympaul). */
export function HomeBlend() {
  const featured = FEATURED.flatMap((slug) => {
    const p = getPost(slug);
    return p ? [p] : [];
  });
  return (
    <Page>
      {/* Phones lead with the name and bio, then the surface; wider screens open on the surface. */}
      <div className="flex flex-col">
      <div className="order-last mt-10 md:order-first md:mt-0">
        <LossSurface />
      </div>

      <div className="md:mt-10">
        <p className="text-ink">Hey,</p>
      </div>
      <header className="mt-2">
        <h1 data-hero className="text-[22px] leading-snug">
          I&apos;m <span className="text-ink underline decoration-dotted decoration-muted underline-offset-4">Samit</span>, an AI
          scientist at <a className="link" href="https://beltech.ai">beltech.ai</a>.
        </h1>
      </header>
      {/* Copy from /about, trimmed to sit under the h1. */}
      <p className="mt-6 text-[16px] leading-[1.6] text-[color:var(--prose)]">
        I build models and optimise inference for security, surveillance, and traffic management across 27 cities,
        processing 300 cameras 24/7, serving models with latency &lt;= 10ms on an edge box.
      </p>
      <div className="mt-6 text-[15px]">
        Say hi at <a className="chip" href={`mailto:${EMAIL}`}>{EMAIL}</a> or find me as{" "}
        <a className="chip" href={`https://github.com/${HANDLE}`}>@{HANDLE}</a>.
      </div>
      </div>

      <section className="mt-20">
        <SectionHead title="Writing" href="/blog" more="all posts" />
        <ul className="crayon-list mt-4">
          {featured.map((p) => (
            <li key={p.slug}>
              <Link href={`/blog/${p.slug}`} prefetch={false} className="group flex items-baseline justify-between gap-4 border-b border-hairline py-3">
                <span className="text-ink transition-colors group-hover:text-accent">{p.title}</span>
                <span className="meta shrink-0">{formatPostDate(p.date)}</span>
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
          {more} →
        </Link>
      )}
    </div>
  );
}
