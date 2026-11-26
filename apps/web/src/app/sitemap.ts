import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://rea-screener.vercel.app';
  const routes = ['', '/screens', '/companies', '/company/TCS', '/company/ABB', '/markets', '/learn', '/methodology', '/status', '/design'];
  return routes.map((r) => ({
    url: `${base}${r}`,
    lastModified: new Date(),
    changeFrequency: 'daily',
    priority: r === '' ? 1 : 0.8,
  }));
}
