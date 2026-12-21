"use client";

import { Tabs as Primitive } from "@base-ui/react/tabs";
import { pill } from "@/components/ui/toggle";

export const Tabs = Primitive.Root;
export const TabsPanel = Primitive.Panel;

export function TabsList(props: Omit<Primitive.List.Props, "className">) {
    return <Primitive.List className="flex flex-wrap gap-2" {...props} />;
}

export function Tab(props: Omit<Primitive.Tab.Props, "className">) {
    return (
        <Primitive.Tab
            className={`${pill} aria-selected:border-primary aria-selected:bg-accent aria-selected:text-primary`}
            {...props}
        />
    );
}
