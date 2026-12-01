import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/settings", "/builds", "/projects", "/support", "/notifications", "/onboarding", "/dashboard", "/api", "/dev"],
      },
    ],
    sitemap: base + "/sitemap.xml",
    host: base,
  };
}
