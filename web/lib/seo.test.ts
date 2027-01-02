// What search engines and link previews get from the site.
import { expect, test } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { SITE_URL } from "@/lib/site";

const paths = sitemap().map(({ url }) => url.slice(SITE_URL.length));

test("the sitemap lists the public pages", () => {
    expect(paths).toContain("/");
    expect(paths).toContain("/learn");
    expect(paths).toContain("/practice/hello");
    expect(new Set(paths).size).toBe(paths.length);
});

test("the team and test pages are left out", () => {
    const hidden = ["/maintainer", "/dev", "/spike"];
    expect(paths.filter((path) => hidden.some((start) => path.startsWith(start)))).toEqual([]);
    expect(robots().rules).toMatchObject({ disallow: hidden });
});
