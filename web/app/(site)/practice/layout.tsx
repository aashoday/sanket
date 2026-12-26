import { CheckerProvider } from "@/components/practice/checker-provider";

/** The checker stays while the learner goes from sign to sign, and stops when they leave Practice. */
export default function PracticeLayout({ children }: { children: React.ReactNode }) {
    return <CheckerProvider>{children}</CheckerProvider>;
}
