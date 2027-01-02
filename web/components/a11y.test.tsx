// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import About from "@/app/(site)/about/page";
import Credits from "@/app/(site)/credits/page";
import ErrorPage from "@/app/(site)/error";
import SiteLayout from "@/app/(site)/layout";
import Lesson from "@/app/(site)/learn/[lesson]/page";
import Learn from "@/app/(site)/learn/page";
import Limits from "@/app/(site)/limits/page";
import Maintainer from "@/app/(site)/maintainer/page";
import Home from "@/app/(site)/page";
import Practice from "@/app/(site)/practice/page";
import Privacy from "@/app/(site)/privacy/page";
import Progress from "@/app/(site)/progress/page";
import Settings from "@/app/(site)/settings/page";
import NotFound from "@/app/not-found";

vi.mock("next/navigation", () => ({
    usePathname: () => "/",
    useSearchParams: () => new URLSearchParams(),
}));

afterEach(cleanup);

const inLayout = (page: React.ReactNode) => <SiteLayout>{page}</SiteLayout>;

it.each([
    ["/", inLayout(await Home())],
    ["/learn", inLayout(await Learn())],
    ["/practice", inLayout(await Practice())],
    ["/progress", inLayout(await Progress())],
    ["/about", inLayout(<About />)],
    ["/privacy", inLayout(<Privacy />)],
    ["/limits", inLayout(<Limits />)],
    ["/credits", inLayout(<Credits />)],
    ["/maintainer", inLayout(<Maintainer />)],
    ["/settings", inLayout(<Settings />)],
    ["error", inLayout(<ErrorPage error={new Error()} reset={() => {}} />)],
    ["404", <NotFound key="404" />],
])("has no accessibility errors: %s", async (_route, page) => {
    render(page);
    expect((await axe(document.body)).violations).toEqual([]);
});

it("has no accessibility errors: /learn/[lesson]", async () => {
    const page = await Lesson({
        params: Promise.resolve({ lesson: "greetings-1" }),
        searchParams: Promise.resolve({}),
    });
    render(inLayout(page));
    expect((await axe(document.body)).violations).toEqual([]);
});
