/** The posts the home page leads with, in this order. */
export const FEATURED = ["math", "paper", "microgpt", "attention-residuals"];

export const HANDLE = "samitmohan";

/**
 * Page metadata `alternates`. Next replaces the whole object per page, so every
 * page that sets a canonical must also restate the RSS link, or it drops out.
 */
export const alternates = (canonical: string) => ({ canonical, types: { "application/rss+xml": "/blog/rss.xml" } });
/** Page metadata `openGraph`, replaced per page the same way: type and site name ride along, og:url is the canonical. */
export const SITE_NAME = "Samit Mohan";
export const openGraph = (url: string, image: string) => ({ type: "website" as const, siteName: SITE_NAME, url, images: [image] });
export const EMAIL = "samitmohan@gmail.com";

/** The widgets from public/widgets shown on the home page, and the posts they were built for. */
export const LAB = [
  { id: "microgpt-stepper", name: "microGPT stepper", blurb: "Step a tiny GPT one token at a time.", post: "microgpt" },
];
