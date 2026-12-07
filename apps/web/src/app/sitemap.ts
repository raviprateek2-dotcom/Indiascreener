import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://indiscreener.vercel.app').replace(/\/$/, '');
  const routes = [
    '',
    '/screens',
    '/companies',
    '/sectors',
    '/compare',
    '/markets',
    '/news',
    '/blog',
    '/community',
    '/watchlist',
    '/company/SBIN',
    '/company/TCS',
    '/company/HDFCBANK',
    '/company/RELIANCE',
    '/learn',
    '/methodology',
    '/glossary',
    '/pricing',
    '/legal',
    '/status',
    '/design',
  ];
  return routes.map((r) => ({
    url: `${base}${r}`,
    lastModified: new Date(),
    changeFrequency: 'daily',
    priority: r === '' ? 1 : 0.8,
  }));
}
