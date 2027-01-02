import { useId } from "react";
import styles from "./mor.module.css";

const TEAL = "#00b8a6";
const BLUE = "#1f3fb8";
const DEEP = "#142a86";
const YELLOW = "#ffd23f";
const ORANGE = "#ff7a45";
const INK = "#101a3c";

/** Little finger, ring, middle, index, thumb: the angle of the open tail, the length and the width. */
const FEATHERS = [
    [-50, 214, 62],
    [-21, 254, 66],
    [6, 266, 68],
    [33, 246, 66],
    [76, 190, 70],
];
/** The point where the feathers meet. */
const X = 196;
const Y = 292;

const BODY =
    "M196 158C236 158 262 186 262 222C262 246 254 258 262 278C274 304 280 326 274 346C264 378 232 388 196 388S128 378 118 346C112 326 118 304 130 278C138 258 130 246 130 222C130 186 156 158 196 158Z";
const LEFT_WING = "M124 292C100 316 98 346 116 366C138 352 146 322 138 296Z";
const LEFT_WING_UP = "M132 312C96 316 62 296 50 258C84 246 126 262 142 290Z";
const RIGHT_WING = "M268 292C292 316 294 346 276 366C254 352 246 322 254 296Z";

/**
 * spread: 0 is a folded tail and 1 is an open tail. lid: 0 is a wide open eye and 1 is a closed eye.
 * happy: the eyes smile.
 * look: where the pupils are. tilt: the angle of the body.
 */
const MOODS = {
    cheer: { spread: 1, happy: true, lid: 0, look: [0, 0], tilt: -3, waving: true, open: true },
    wave: { spread: 1, lid: 0, look: [-5, 1], tilt: -3, waving: true, open: true },
    hello: { spread: 1, lid: 0.13, look: [3, 2], tilt: -3, waving: true, open: false },
    think: { spread: 0.72, lid: 0.12, look: [8, -8], tilt: 4, waving: false, open: false },
    miss: { spread: 0, lid: 0.06, look: [0, 7], tilt: 3, waving: false, open: false },
    sleep: { spread: 0, lid: 1, look: [0, 0], tilt: 6, waving: false, open: false },
};

export type Mood = keyof typeof MOODS;

/** Mor as a group, for use in another drawing. `animated` plays the move of the mood once. */
export function MorFigure({ mood, animated = false }: { mood: Mood; animated?: boolean }) {
    const id = useId();
    const { spread, lid, look, tilt, waving, open } = MOODS[mood];
    const happy = "happy" in MOODS[mood];
    return (
        <g className={animated ? styles[mood] : undefined}>
            {spread === 1 && <circle cx={X} cy={Y - 34} r="92" fill={TEAL} />}
            {FEATHERS.map(([angle, full, width], i) => {
                const folded = 98 + i * 6;
                const length = full * (0.78 + 0.22 * spread);
                const top = Y - length;
                const eye = { cx: X, cy: top + width * 0.52 };
                return (
                    <g
                        key={angle}
                        transform={`rotate(${(folded + (angle - folded) * spread).toFixed(1)} ${X} ${Y})`}
                    >
                        <g className={styles.feather} style={{ "--i": i } as React.CSSProperties}>
                            <rect
                                x={X - width / 2}
                                y={top}
                                width={width}
                                height={length}
                                rx={width / 2}
                                fill={TEAL}
                            />
                            <circle {...eye} r={width * 0.33} fill={YELLOW} />
                            <circle {...eye} r={width * 0.16} fill={BLUE} />
                        </g>
                    </g>
                );
            })}
            <g transform="translate(196 398) scale(.88) translate(-196 -398)">
                <g className={styles.bird}>
                    <path
                        d="M170 380V396M157 398H183M222 380V396M209 398H235"
                        stroke={ORANGE}
                        strokeWidth="10"
                        strokeLinecap="round"
                    />
                    <g transform={`rotate(${tilt} 196 380)`}>
                        {[
                            [-22, 30],
                            [0, 38],
                            [22, 30],
                        ].map(([angle, length]) => (
                            <g key={angle} transform={`rotate(${angle} 196 190)`}>
                                <path
                                    d={`M196 166V${166 - length}`}
                                    stroke={BLUE}
                                    strokeWidth="9"
                                    strokeLinecap="round"
                                />
                                <circle cx="196" cy={162 - length} r="10.5" fill={ORANGE} />
                            </g>
                        ))}
                        <path d={BODY} fill={BLUE} />
                        <path
                            d={waving ? LEFT_WING_UP : LEFT_WING}
                            className={styles.wing}
                            fill={DEEP}
                        />
                        <path d={RIGHT_WING} fill={DEEP} />
                        {[167, 225].map((x) =>
                            happy ? (
                                <path
                                    key={x}
                                    d={`M${x - 17} 224Q${x} 200 ${x + 17} 224`}
                                    fill="none"
                                    stroke="#fff"
                                    strokeWidth="8"
                                    strokeLinecap="round"
                                />
                            ) : lid === 1 ? (
                                <path
                                    key={x}
                                    d={`M${x - 15} 220Q${x} 233 ${x + 15} 220`}
                                    fill="none"
                                    stroke="#fff"
                                    strokeWidth="7"
                                    strokeLinecap="round"
                                />
                            ) : (
                                <g key={x} className={styles.eye} data-eye>
                                    <clipPath id={`${id}${x}`}>
                                        <circle cx={x} cy="216" r="28" />
                                    </clipPath>
                                    <g clipPath={`url(#${id}${x})`}>
                                        <circle cx={x} cy="216" r="28" fill="#fff" />
                                        <g className={styles.pupil}>
                                            <circle
                                                cx={x + look[0]}
                                                cy={216 + look[1]}
                                                r="17"
                                                fill={INK}
                                            />
                                            <circle
                                                cx={x + look[0] + 6}
                                                cy={210 + look[1]}
                                                r="5"
                                                fill="#fff"
                                            />
                                        </g>
                                        <rect
                                            x={x - 40}
                                            y="128"
                                            width="80"
                                            height={60 + 56 * lid}
                                            fill={DEEP}
                                        />
                                    </g>
                                </g>
                            ),
                        )}
                        {open ? (
                            <>
                                <path
                                    d="M174 242Q196 230 218 242Q216 278 196 284Q176 278 174 242Z"
                                    fill={INK}
                                />
                                <path
                                    d="M174 243Q196 226 218 243Q208 256 196 258Q184 256 174 243Z"
                                    fill={ORANGE}
                                />
                            </>
                        ) : (
                            <path
                                d="M178 242Q196 232 214 242Q210 262 196 270Q182 262 178 242Z"
                                fill={ORANGE}
                            />
                        )}
                    </g>
                </g>
            </g>
        </g>
    );
}

/** Mor in a yellow circle. It is a decoration, so the words next to it must say everything. */
export function MorCircle({
    mood,
    animated,
    className = "",
}: {
    mood: Mood;
    animated?: boolean;
    className?: string;
}) {
    return (
        <div
            className={`grid aspect-square place-items-center overflow-hidden rounded-full bg-saffron ${className}`}
        >
            <svg viewBox="-34 6 460 400" aria-hidden="true" className="w-[84%]">
                <MorFigure mood={mood} animated={animated} />
            </svg>
        </div>
    );
}
