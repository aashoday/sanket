import { ImageResponse } from "next/og";
import { FeatherDrawing } from "@/components/feather";
import { MorDrawing } from "@/components/mor";
import { COURSE_UNITS } from "@/lib/course-outline";

export const alt = "Sanket: Learn Indian Sign Language. Mor, a blue peacock, opens his tail.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** One arc of feathers for each unit, as on Home: the distance from Mor, and the size. */
const ROWS = [
    { radius: 292, scale: 0.74 },
    { radius: 384, scale: 0.86 },
    { radius: 484, scale: 1.06 },
    { radius: 592, scale: 1.28 },
];

/** Mor and his tail, as one SVG picture. */
async function drawMor() {
    // Next.js does not allow a static import of this package in the app folder.
    const { renderToStaticMarkup } = await import("react-dom/server");
    const svg = renderToStaticMarkup(
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 886" width="700" height="443">
            {/* The outer row comes first, so that the near rows go on top. */}
            {COURSE_UNITS.slice(0, ROWS.length)
                .map(({ id, colour, signs }, row) =>
                    signs.map(({ slug }, i) => {
                        const angle = -86 + (172 * i) / Math.max(1, signs.length - 1);
                        const { radius, scale } = ROWS[row];
                        return (
                            <g
                                key={`${id}-${slug}`}
                                transform={`rotate(${angle} 700 700) translate(700 ${700 - radius}) scale(${scale})`}
                            >
                                <FeatherDrawing colour={colour} clip={`${id}-${slug}-clip`} />
                            </g>
                        );
                    }),
                )
                .reverse()}
            <circle cx="700" cy="670" r="214" fill="#ffd23f" />
            <g transform="translate(504 448)">
                <MorDrawing mood="wave" id="mor" />
            </g>
        </svg>,
    );
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/** The picture of a shared link. Next.js makes it once, when the site is built. */
export default async function OpenGraphImage() {
    const mor = await drawMor();
    return new ImageResponse(
        <div
            style={{
                width: "100%",
                height: "100%",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "space-between",
                paddingTop: 48,
                background: "#11216b",
                color: "#ffffff",
            }}
        >
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <div style={{ fontSize: 64 }}>Learn Indian Sign Language</div>
                <div style={{ fontSize: 30, color: "#ffd23f" }}>Sanket</div>
            </div>
            <img src={mor} alt="" width={700} height={443} />
        </div>,
        size,
    );
}
