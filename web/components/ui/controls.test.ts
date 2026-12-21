import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Tab, Tabs, TabsList } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";

it("Toggle exposes aria-pressed", () => {
    const html = renderToStaticMarkup(createElement(Toggle, { defaultPressed: true }, "On"));
    expect(html).toContain('aria-pressed="true"');
});

it("Input keeps its label", () => {
    const html = renderToStaticMarkup(createElement(Input, { "aria-label": "Search signs" }));
    expect(html).toContain('aria-label="Search signs"');
});

it("Tabs render tab roles", () => {
    const tab = createElement(Tab, { value: "a" }, "About");
    const list = createElement(TabsList, null, tab);
    const html = renderToStaticMarkup(createElement(Tabs, { defaultValue: "a" }, list));
    expect(html).toContain('role="tab"');
});

it("AlertDialog renders its trigger", () => {
    const props = { trigger: "Delete", title: "T", description: "D", confirm: "Yes" };
    expect(renderToStaticMarkup(createElement(AlertDialog, props))).toContain("Delete");
});
