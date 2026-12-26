import { useId } from "react";

const PLUME =
    "M0 -74C44 -66 62 -18 50 26C40 64 14 104 0 230C-14 104 -40 64 -50 26C-62 -18 -44 -66 0 -74Z";
const HEART = "M0 14C-16 4 -17 -16 -6 -20C-2 -21 0 -18 0 -16C0 -18 2 -21 6 -20C17 -16 16 4 0 14Z";
const BARBS = [-1, 1]
    .flatMap((side) =>
        [-70, -48, -26, -4, 18, 40, 62].map(
            (y) => `M0 ${y + 34}Q${side * 26} ${y + 20} ${side * 58} ${y - 22}`,
        ),
    )
    .join("");

/** Each unit has its own feather. "off" is a feather that is not lit. "yellow-off" and "night-off" are the same on yellow and on night. */
const COLOURS = {
    yellow: { plume: "#ffd23f", barbs: "#f0b000", ring: "#00b8a6", eye: "#fff", heart: "#142a86" },
    teal: { plume: "#00b8a6", barbs: "#008f84", ring: "#142a86", eye: "#ffd23f", heart: "#142a86" },
    mint: { plume: "#bfe6e1", barbs: "#86cbc3", ring: "#1f3fb8", eye: "#ffd23f", heart: "#142a86" },
    blue: { plume: "#2549c9", barbs: "#1a35a0", ring: "#00b8a6", eye: "#ffd23f", heart: "#142a86" },
    "yellow-off": {
        plume: "#f5c52a",
        barbs: "#e5b010",
        ring: "#e5b010",
        eye: "#f5c52a",
        heart: "#e5b010",
    },
    "night-off": {
        plume: "#1c3087",
        barbs: "#16277a",
        ring: "#2a40a0",
        eye: "#1c3087",
        heart: "#2a40a0",
    },
    off: {
        plume: "var(--feather-off)",
        barbs: "var(--feather-off-line)",
        ring: "var(--feather-off-line)",
        eye: "var(--feather-off)",
        heart: "var(--feather-off-line)",
    },
} as const;

export type FeatherColour = keyof typeof COLOURS;

/** One tail feather, for use in an <svg>. The eye is near 0,0 and the quill ends at 0,230. */
export function Feather({ colour, id }: { colour: FeatherColour; id?: string }) {
    const clip = useId();
    const { plume, barbs, ring, eye, heart } = COLOURS[colour];
    return (
        <g id={id}>
            <clipPath id={clip}>
                <path d={PLUME} />
            </clipPath>
            <path d={PLUME} fill={plume} />
            <path
                d={BARBS}
                clipPath={`url(#${clip})`}
                fill="none"
                stroke={barbs}
                strokeWidth="3.5"
            />
            <ellipse cy="-12" rx="33" ry="38" fill={ring} />
            <ellipse cy="-7" rx="21" ry="25" fill={eye} />
            <path d={HEART} fill={heart} />
        </g>
    );
}
