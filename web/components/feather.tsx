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

type Colours = Record<"plume" | "barbs" | "ring" | "eye" | "heart", string> & { edge?: string };

/**
 * Each unit has its own feather. "off" is a feather that is not lit: a quiet shape with a clear edge.
 * "yellow-off" and "night-off" are the same on the yellow panel and on night.
 */
const COLOURS = {
    yellow: { plume: "#ffd23f", barbs: "#f0b000", ring: "#00b8a6", eye: "#fff", heart: "#142a86" },
    teal: { plume: "#00b8a6", barbs: "#008f84", ring: "#142a86", eye: "#ffd23f", heart: "#142a86" },
    mint: { plume: "#bfe6e1", barbs: "#86cbc3", ring: "#1f3fb8", eye: "#ffd23f", heart: "#142a86" },
    blue: { plume: "#2549c9", barbs: "#1a35a0", ring: "#00b8a6", eye: "#ffd23f", heart: "#142a86" },
    "yellow-off": {
        plume: "var(--panel-sun-feather-off)",
        barbs: "var(--panel-sun-feather-off)",
        ring: "var(--panel-sun-feather-off-line)",
        eye: "var(--panel-sun-feather-off)",
        heart: "var(--panel-sun-feather-off-line)",
        edge: "var(--panel-sun-feather-off-line)",
    },
    "night-off": {
        plume: "var(--night-feather-off)",
        barbs: "var(--night-feather-off)",
        ring: "var(--night-feather-off-line)",
        eye: "var(--night-feather-off)",
        heart: "var(--night-feather-off-line)",
        edge: "var(--night-feather-off-line)",
    },
    off: {
        plume: "var(--feather-off)",
        barbs: "var(--feather-off)",
        ring: "var(--feather-off-line)",
        eye: "var(--feather-off)",
        heart: "var(--feather-off-line)",
        edge: "var(--feather-off-line)",
    },
} as const satisfies Record<string, Colours>;

export type FeatherColour = keyof typeof COLOURS;

type Props = { colour: FeatherColour; id?: string };

/** One tail feather, for use in an <svg>. The eye is near 0,0 and the quill ends at 0,230. */
export function Feather(props: Props) {
    return <FeatherDrawing {...props} clip={useId()} />;
}

/** `Feather` without a hook, for the preview picture. `clip` must be different for each feather. */
export function FeatherDrawing({ colour, id, clip }: Props & { clip: string }) {
    const { plume, barbs, ring, eye, heart, edge }: Colours = COLOURS[colour];
    return (
        <g id={id}>
            <clipPath id={clip}>
                <path d={PLUME} />
            </clipPath>
            <path d={PLUME} fill={plume} stroke={edge} strokeWidth={edge && 5} />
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
