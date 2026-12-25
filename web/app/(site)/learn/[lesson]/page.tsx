import { PageHeading } from "@/components/page-heading";

export default async function Lesson({ params }: PageProps<"/learn/[lesson]">) {
    const { lesson } = await params;
    return <PageHeading>Lesson {lesson}</PageHeading>;
}
