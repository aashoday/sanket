import { Feather, type FeatherColour } from "./feather";

type Props = {
    colour: FeatherColour;
    /** One feather for each sign. It is lit when the learner knows the sign. */
    lit: readonly boolean[];
    /** The class of each feather, for motion. It can use `--delay`. */
    className?: string;
    /** The delay of the first feather, in ms. */
    delay?: number;
};

/** A small fan of feathers for a unit or a lesson. Say the same in words next to it. */
export function MiniFan({ colour, lit, className, delay = 0 }: Props) {
    const step = 150 / lit.length;
    return (
        <svg viewBox="-160 -166 320 176" aria-hidden="true">
            {lit.map((on, i) => (
                <g
                    key={i}
                    transform={`rotate(${((i - (lit.length - 1) / 2) * step).toFixed(1)}) translate(0 -120) scale(.52)`}
                >
                    <g
                        className={className}
                        style={{ "--delay": `${delay + i * 22}ms` } as React.CSSProperties}
                    >
                        <Feather colour={on ? colour : "off"} />
                    </g>
                </g>
            ))}
        </svg>
    );
}
