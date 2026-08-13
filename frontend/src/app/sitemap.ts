import type { MetadataRoute } from "next";
import { fetchHeatmap } from "@/lib/api";
import { createStockSlug } from "@/lib/slugify";

export const revalidate = 3600; // Re-generate sitemap every hour

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://indiscreener.com";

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
      url: `${baseUrl}/portfolio`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/watchlist`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];

  // Dynamic stock routes
  try {
    const heatmap = await fetchHeatmap();
    
    for (const tile of heatmap.tiles) {
      routes.push({
        url: `${baseUrl}/stocks/${createStockSlug(tile.symbol, tile.name)}`,
        lastModified: new Date(),
        changeFrequency: "daily",
        priority: 0.8,
      });
    }
  } catch (error) {
    console.error("Failed to generate stock URLs for sitemap:", error);
  }

  return routes;
}
