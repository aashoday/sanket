import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SignPractice } from "@/components/practice/sign-practice";
import bundled from "@/content/course.json";
import { getCourse } from "@/lib/content/course-server";
import { CHECKER_READY } from "@/lib/practice/ready";
import { practiceSign } from "@/lib/practice/signs";

export const revalidate = 3600;

export const generateStaticParams = () =>
    bundled.signs.filter(({ practice }) => practice).map(({ slug }) => ({ sign: slug }));

async function findSign(params: PageProps<"/practice/[sign]">["params"]) {
    const [{ sign: slug }, { content }] = await Promise.all([params, getCourse()]);
    const sign = content.signs.find((item) => item.slug === slug);
    return sign ? practiceSign(sign) : null;
}

export async function generateMetadata({
    params,
}: PageProps<"/practice/[sign]">): Promise<Metadata> {
    const sign = await findSign(params);
    return { title: `${sign ? `Practise “${sign.word}”` : "Practice"} | Sanket` };
}

export default async function PractiseSign({ params }: PageProps<"/practice/[sign]">) {
    const sign = await findSign(params);
    if (!sign) notFound();
    // The key gives each sign its own camera and result.
    return <SignPractice key={sign.slug} sign={sign} checkerReady={CHECKER_READY} />;
}
