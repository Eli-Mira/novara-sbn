import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return ["/", "/discover", "/portfolio", "/transparency", "/privacy", "/terms", "/community", "/how-scoring-works"].map((path) => ({
    url: new URL(path, base).toString(),
    changeFrequency: path === "/" || path === "/discover" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/discover" ? 0.9 : 0.6,
  }));
}
