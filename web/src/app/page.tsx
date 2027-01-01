import type { Metadata } from "next";
import { HomeBlend } from "@/components/home/HomeBlend";
import { SOCIAL_LINKS } from "@/config/links";
import { alternates, openGraph } from "@/content/site";

export const metadata: Metadata = { alternates: alternates("/"), openGraph: openGraph("/", "/og/index.png") };

const person = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Samit Mohan",
  url: "https://samitmohan.in",
  jobTitle: "AI scientist",
  worksFor: { "@type": "Organization", name: "beltech.ai", url: "https://beltech.ai" },
  sameAs: SOCIAL_LINKS.filter((l) => l.external).map((l) => l.href),
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person) }} />
      <HomeBlend />
    </>
  );
}
