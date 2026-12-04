import type { MetadataRoute } from "next";
import { SITE_URL, STATIC_LAST_MODIFIED } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${SITE_URL}/`,
      lastModified: new Date(STATIC_LAST_MODIFIED),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
