import type { MetadataRoute } from 'next';
import { SITE_META } from '@/content/site-data';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${SITE_META.url}/`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${SITE_META.url}/mentions-legales`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ];
}
