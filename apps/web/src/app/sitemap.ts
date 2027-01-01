import type { MetadataRoute } from "next";
import { RESEARCH_ARTICLES } from "@/content/articles";

const SECTOR_SLUGS = [
  "financial-services",
  "energy-and-power",
  "infrastructure-and-capital-goods",
  "information-technology",
  "consumer-and-retail",
  "healthcare-and-pharma",
  "automobile",
  "media-and-telecom",
  "metals-and-mining",
  "chemicals-and-materials",
  "diversified-and-services",
  "textiles-and-apparel",
  "logistics-and-shipping",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://indiscreener.vercel.app"
  ).replace(/\/$/, "");
  const staticRoutes = [
    "",
    "/screens",
    "/companies",
    "/sectors",
    "/compare",
    "/markets",
    "/news",
    "/blog",
    "/community",
    "/watchlist",
    "/company/SBIN",
    "/company/TCS",
    "/company/HDFCBANK",
    "/company/RELIANCE",
    "/company/INFY",
    "/company/LT",
    "/company/ITC",
    "/company/SUNPHARMA",
    "/learn",
    "/methodology",
    "/glossary",
    "/pricing",
    "/legal",
    "/status",
    "/design",
  ];

  const allRoutes = [
    ...staticRoutes,
    ...SECTOR_SLUGS.map((s) => `/sectors/${s}`),
    ...RESEARCH_ARTICLES.map((a) => `/blog/${a.slug}`),
  ];

  return allRoutes.map((r) => ({
    url: `${base}${r}`,
    lastModified: new Date(),
    changeFrequency: "daily",
    priority:
      r === ""
        ? 1
        : r.startsWith("/sectors/") || r.startsWith("/blog/")
          ? 0.75
          : 0.8,
  }));
}
