import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SignPractice } from "@/components/practice/sign-practice";
import bundled from "@/content/course.json";
import { modelUrl } from "@/lib/avatar/address";
import { clipUrl } from "@/lib/content/client";
import { getCourse } from "@/lib/content/course-server";
import { CHECKER_READY } from "@/lib/practice/ready";
import { practiceSign } from "@/lib/practice/signs";

export const revalidate = 3600;

export const generateStaticParams = () =>
    bundled.signs.filter(({ practice }) => practice).map(({ slug }) => ({ sign: slug }));

async function findSign(params: PageProps<"/practice/[sign]">["params"]) {
    const [{ sign: slug }, { content }] = await Promise.all([params, getCourse()]);
    const found = content.signs.find((item) => item.slug === slug);
    const sign = found && practiceSign(found);
    if (!sign) return null;
    const model = modelUrl("noor");
    const clip = found.clip && clipUrl(slug, found.clip.version);
    return { sign, avatar: model && clip ? { model, clip } : null };
}

export async function generateMetadata({
    params,
}: PageProps<"/practice/[sign]">): Promise<Metadata> {
    const found = await findSign(params);
    const word = found?.sign.word;
    return {
        title: `${word ? `Practise “${word}”` : "Practice"} | Sanket`,
        description: word
            ? `Practise the Indian Sign Language sign for “${word}” with your camera.`
            : "Practise Indian Sign Language signs with your camera.",
    };
}

export default async function PractiseSign({ params }: PageProps<"/practice/[sign]">) {
    const found = await findSign(params);
    if (!found) notFound();
    const { sign, avatar } = found;
    // The key gives each sign its own camera and result.
    return (
        <SignPractice key={sign.slug} sign={sign} checkerReady={CHECKER_READY} avatar={avatar} />
    );
}
