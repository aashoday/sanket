import type { MetadataRoute } from "next";
import course from "@/content/course.json";
import { SITE_URL } from "@/lib/site";

/** The public pages. `/maintainer`, `/dev` and `/spike` are not here on purpose. */
export default function sitemap(): MetadataRoute.Sitemap {
    const paths = [
        "/",
        "/learn",
        "/practice",
        "/progress",
        "/about",
        "/limits",
        "/privacy",
        "/credits",
        ...course.lessons.map(({ id }) => `/learn/${id}`),
        ...course.signs.filter(({ practice }) => practice).map(({ slug }) => `/practice/${slug}`),
    ];
    return paths.map((path) => ({ url: `${SITE_URL}${path}` }));
}
