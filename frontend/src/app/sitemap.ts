import type { MetadataRoute } from "next";
import { fetchArticleList, fetchHeatmap } from "@/lib/api";
import { createStockSlug } from "@/lib/slugify";

export const revalidate = 3600; // Re-generate sitemap every hour

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://www.thescreener.in";

  // Static core routes
  const routes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "hourly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/screener`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/discover`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/compare`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/funds`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/commodities`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/learn`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.85,
    },
    {
      url: `${baseUrl}/calculator`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.75,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/portfolio`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/watchlist`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  // Curated Public Screen Presets
  const curatedScreens = [
    "debt-free-compounders",
    "piotroski-9-gems",
    "magic-formula-india",
    "fii-accumulating-midcaps",
    "dividend-aristocrats-india",
  ];

  for (const screenSlug of curatedScreens) {
    routes.push({
      url: `${baseUrl}/screens/${screenSlug}`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.85,
    });
  }

  // Dynamic stock routes & programmatic SEO sub-routes
  try {
    const heatmap = await fetchHeatmap();
    for (const tile of heatmap.tiles) {
      const slug = createStockSlug(tile.symbol, tile.name);
      
      // Main Stock Dossier
      routes.push({
        url: `${baseUrl}/stocks/${slug}`,
        lastModified: new Date(),
        changeFrequency: "daily",
        priority: 0.8,
      });

      // Programmatic Sub-Routes
      routes.push({
        url: `${baseUrl}/stocks/${slug}/pe-ratio`,
        lastModified: new Date(),
        changeFrequency: "daily",
        priority: 0.75,
      });

      routes.push({
        url: `${baseUrl}/stocks/${slug}/dupont-analysis`,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 0.75,
      });

      routes.push({
        url: `${baseUrl}/stocks/${slug}/shareholding-pattern`,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 0.75,
      });

      routes.push({
        url: `${baseUrl}/stocks/${slug}/balance-sheet`,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 0.75,
      });
    }
  } catch (error) {
    console.error("Failed to generate stock URLs for sitemap:", error);
  }

  // Dynamic educational articles
  try {
    const articlesRes = await fetchArticleList();
    for (const article of articlesRes.articles) {
      routes.push({
        url: `${baseUrl}/learn/${article.slug}`,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
  } catch (error) {
    console.error("Failed to generate article URLs for sitemap:", error);
  }

  return routes;
}
