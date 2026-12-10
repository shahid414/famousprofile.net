import { MetadataRoute } from "next";
import { getAllCategories, getAllProfiles, getAllCountries } from "@/lib/data";
import { SITE_URL } from "@/lib/site";


export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = SITE_URL;

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/people`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/countries`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/about`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/contact`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/editorial-policy`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/attribution-policy`,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/privacy-policy`,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    {
      url: `${baseUrl}/disclaimer`,
      changeFrequency: "yearly",
      priority: 0.4,
    },
  ];

  // Category routes
  const categories = getAllCategories();
  const categoryRoutes: MetadataRoute.Sitemap = categories.map((cat) => ({
    url: `${baseUrl}/category/${cat.slug}`,
    changeFrequency: "weekly",
    priority: 0.9,
  }));

  // Canonical Person Profile routes
  const profiles = Array.from(
    new Map(getAllProfiles().map((p) => [p.slug, p])).values()
  );
  const profileRoutes: MetadataRoute.Sitemap = profiles.map((p) => ({
    url: `${baseUrl}/people/${p.slug}`,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  // Country routes
  const countries = getAllCountries();
  const countryRoutes: MetadataRoute.Sitemap = countries.map((c) => ({
    url: `${baseUrl}/countries/${c.slug}`,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticRoutes, ...categoryRoutes, ...profileRoutes, ...countryRoutes];
}
