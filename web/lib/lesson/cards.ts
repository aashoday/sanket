import type { OutlineLesson } from "@/lib/course-outline";

type Card = {
    /** What the learner can do after the lesson. */
    goal: string;
    /** A picture in `public/signers/`. A sign has a picture only after it has a clip. */
    picture?: { file: string; alt: string };
};

/** How Learn shows a lesson. The course in Supabase has only the title and the signs. */
const CARDS: Record<string, Card> = {
    "greetings-1": {
        goal: "Say hello",
        picture: { file: "noor-hello", alt: "Noor signs “Hello”" },
    },
    "greetings-2": {
        goal: "Say good morning",
        picture: { file: "maya-good-morning", alt: "Maya signs “Good morning”" },
    },
    "family-1": {
        goal: "Name your family",
        picture: { file: "dev-mother", alt: "Dev signs “Mother”" },
    },
    "family-2": {
        goal: "Talk about friends and family",
        picture: { file: "kiran-friend", alt: "Kiran signs “Friend”" },
    },
    "colours-1": { goal: "Name your first colours" },
    "colours-2": { goal: "Name more colours" },
    "days-1": { goal: "Name the days, Monday to Friday" },
    "days-2": { goal: "Talk about the weekend and today" },
};

/** A lesson that is not in the list uses its title, and Learn shows its feathers. */
export const lessonCard = ({ id, title }: Pick<OutlineLesson, "id" | "title">): Card =>
    Object.hasOwn(CARDS, id) ? CARDS[id] : { goal: title };
