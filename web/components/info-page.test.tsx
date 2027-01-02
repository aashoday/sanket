// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import About, { metadata as aboutMetadata } from "@/app/(site)/about/page";
import Credits, { metadata as creditsMetadata } from "@/app/(site)/credits/page";
import SiteLayout from "@/app/(site)/layout";
import Learn from "@/app/(site)/learn/page";
import Limits, { metadata as limitsMetadata } from "@/app/(site)/limits/page";
import Maintainer from "@/app/(site)/maintainer/page";
import Home from "@/app/(site)/page";
import Practice from "@/app/(site)/practice/page";
import Privacy, { metadata as privacyMetadata } from "@/app/(site)/privacy/page";
import Progress from "@/app/(site)/progress/page";
import Settings from "@/app/(site)/settings/page";
import { HELP_EMAIL } from "@/lib/contact";
import { COURSE_UNITS } from "@/lib/course-outline";

vi.mock("next/navigation", () => ({
    usePathname: () => "/",
    useSearchParams: () => new URLSearchParams(),
}));

afterEach(cleanup);

// These pages read the course on the server, so they are async components.
const home = await Home();
const learn = await Learn();
const practice = await Practice();
const progress = await Progress();

const webFile = (path: string) => resolve(import.meta.dirname, "..", path);

const INFO_PAGES = [
    { href: "/about", Page: About, metadata: aboutMetadata },
    { href: "/privacy", Page: Privacy, metadata: privacyMetadata },
    { href: "/limits", Page: Limits, metadata: limitsMetadata },
    { href: "/credits", Page: Credits, metadata: creditsMetadata },
];

const SITE_PAGES = [
    ...INFO_PAGES,
    { href: "/", Page: () => home },
    { href: "/learn", Page: () => learn },
    { href: "/practice", Page: () => practice },
    { href: "/progress", Page: () => progress },
    { href: "/maintainer", Page: Maintainer },
    { href: "/settings", Page: Settings },
];

describe("every page of the site", () => {
    it.each(SITE_PAGES)('$href has one h1 and no "translate"', ({ Page }) => {
        const { container } = render(
            <SiteLayout>
                <Page />
            </SiteLayout>,
        );
        expect(container.querySelectorAll("h1")).toHaveLength(1);
        expect(container.textContent).not.toMatch(/translat/i);
    });

    it.each(SITE_PAGES)("$href links only to real pages, https or our email", ({ Page }) => {
        const { container } = render(
            <SiteLayout>
                <Page />
            </SiteLayout>,
        );
        const links = Array.from(container.querySelectorAll("a"), (a) => a.getAttribute("href"));
        expect(links.length).toBeGreaterThan(0);
        const broken = links.filter((href) => {
            if (href?.startsWith("https://") || href === `mailto:${HELP_EMAIL}`) return false;
            if (href?.startsWith("#")) return container.querySelector(href) === null;
            // A lesson has one page for all lessons, and its id is in the course.
            const lesson = COURSE_UNITS.some(({ lessons }) =>
                lessons.some(({ id }) => href === `/learn/${id}`),
            );
            const sign = COURSE_UNITS.some(({ signs }) =>
                signs.some(({ slug }) => href === `/practice/${slug}`),
            );
            const page = lesson ? "/learn/[lesson]" : sign ? "/practice/[sign]" : href;
            return !page?.startsWith("/") || !existsSync(webFile(`app/(site)${page}/page.tsx`));
        });
        expect(broken).toEqual([]);
    });
});

describe("info pages", () => {
    it.each(INFO_PAGES)("$href has its own title and is marked in the menu", (page) => {
        render(<page.Page />);
        const menu = within(screen.getByRole("navigation", { name: "About Sanket" }));
        const current = menu
            .getAllByRole("link")
            .filter((link) => link.getAttribute("aria-current") === "page");
        expect(current.map((link) => link.getAttribute("href"))).toEqual([page.href]);
        expect(page.metadata.title).toBe(`${current[0]?.textContent} | Sanket`);
    });

    // Remove this test together with the note in info-page.tsx (#219 and #208).
    it.each(INFO_PAGES)("$href says that some lessons and Practice are not ready", ({ Page }) => {
        const text = render(<Page />).container.textContent;
        expect(text).toContain("Some lessons and Practice are not ready yet.");
    });

    it("/ says what is ready, from the course", () => {
        // The course that comes with the site has no clips, and the tests have no checker.
        const text = render(home).container.textContent;
        expect(text).toContain("The lessons are not ready yet. Practice is not ready yet.");
    });

    it("gives the numbers of docs/web/curriculum.md", () => {
        const table = readFileSync(webFile("../docs/web/curriculum.md"), "utf8")
            .split("\n")
            .filter((line) => /^\| \d+ \|( [^|]+ \|){9}$/.test(line))
            .map((line) => line.split("|").map((cell) => cell.trim()));
        const signs = table.length;
        const units = new Set(table.map((row) => row[6])).size;
        const lessons = new Set(table.map((row) => `${row[6]}-${row[7]}`)).size;
        const practice = table.filter((row) => row[9] === "yes").length;

        const about = render(<About />).container.textContent;
        expect(about).toContain(`${units} units, ${lessons} lessons and ${signs} signs`);
        expect(about).toContain(`practise ${practice} of the ${signs} signs`);

        const limits = render(<Limits />).container.textContent;
        expect(limits).toContain(`have ${signs} signs. You can practise ${practice} of them`);
        expect(limits).toContain(`the other ${signs - practice} in our checks`);
    });

    it.each([
        { href: "/about", Page: About },
        { href: "/privacy", Page: Privacy },
    ])("$href shows the help address", ({ Page }) => {
        render(<Page />);
        const link = screen.getByRole("link", { name: HELP_EMAIL });
        expect(link.getAttribute("href")).toBe(`mailto:${HELP_EMAIL}`);
    });

    it("says what the learner must know", () => {
        const limits = render(<Limits />).container.textContent;
        expect(limits).toContain("Sanket can be wrong");
        expect(limits).toContain("It is not a test");
        expect(limits).toContain("Only a fluent signer can tell you for sure");
        const privacy = render(<Privacy />).container.textContent;
        expect(privacy).toContain("Google gets no data from Practice");
        expect(privacy).toContain(
            "On the Progress page you can save a copy of your progress, load it in another browser or on another device, and delete everything.",
        );
        expect(privacy).toContain("A copy is a file on your device. We do not get it.");
    });
});
