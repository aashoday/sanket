// Mor, a peacock whose tail is an open hand. Use small: true at 24 px and below. mor(options) and researchMark(options) return SVG strings.
const MOR = { tail: '#00B8A6', fold: '#008F84', body: '#1F3FB8', deep: '#142A86', spot: '#FFD23F', warm: '#FF7A45', ink: '#101A3C', white: '#FFFFFF', off: '#BFE6E1' };
// Little finger, ring, middle, index, thumb: [open angle, length, width].
const FEATHERS = [[-50, 214, 62], [-21, 254, 66], [6, 266, 68], [33, 246, 66], [76, 190, 70]];
const HUB = [196, 292];
let morId = 0;
const stroke = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

function tail(spread, lit, c, drop = 0) {
  const palm = spread > 0.9 ? `<circle cx="${HUB[0]}" cy="${HUB[1] - 34}" r="92" fill="${c.tail}"/>` : '';
  return palm + FEATHERS.map(([open, len, w], i) => {
    const shut = 98 + i * 6, a = shut + (open - shut) * spread + drop, l = len * (0.78 + 0.22 * spread), on = i < lit;
    const y = HUB[1] - l;
    return `<g transform="rotate(${a.toFixed(1)} ${HUB})"><g class="f"><rect x="${HUB[0] - w / 2}" y="${y.toFixed(1)}" width="${w}" height="${l.toFixed(1)}" rx="${w / 2}" fill="${on ? c.tail : c.off}"/>${on ? `<circle cx="${HUB[0]}" cy="${(y + w * 0.52).toFixed(1)}" r="${w * 0.33}" fill="${c.spot}"/><circle cx="${HUB[0]}" cy="${(y + w * 0.52).toFixed(1)}" r="${w * 0.16}" fill="${c.body}"/>` : ''}</g></g>`;
  }).join('');
}

const BODY = 'M196 158C236 158 262 186 262 222C262 246 254 258 262 278C274 304 280 326 274 346C264 378 232 388 196 388S128 378 118 346C112 326 118 304 130 278C138 258 130 246 130 222C130 186 156 158 196 158Z';

const WINGS = {
  rest: (c) => `<path d="M124 292C100 316 98 346 116 366C138 352 146 322 138 296Z" fill="${c.deep}"/><path d="M268 292C292 316 294 346 276 366C254 352 246 322 254 296Z" fill="${c.deep}"/>`,
  wave: (c) => `<g class="wing"><path d="M132 312C96 316 62 296 50 258C84 246 126 262 142 290Z" fill="${c.deep}"/></g><path d="M268 292C292 316 294 346 276 366C254 352 246 322 254 296Z" fill="${c.deep}"/>`,
  cheer: (c) => `<path d="M132 312C96 316 62 296 50 258C84 246 126 262 142 290Z" fill="${c.deep}"/><path d="M260 312C296 316 330 296 342 258C308 246 266 262 250 290Z" fill="${c.deep}"/>`,
};

function mor(o = {}) {
  const p = { small: false, spread: 1, lit: 5, lid: 0.13, look: [3, 2], beak: 'shut', wing: 'rest', tilt: 0, drop: 0, view: '-34 6 460 400', ...o };
  const c = { ...MOR, ...p.colors }, id = `mor${morId++}`;
  const eye = (x, n) => {
    const y = 216, r = 28;
    if (p.lid >= 1) return stroke(`M${x - 15} ${y + 4}Q${x} ${y + 17} ${x + 15} ${y + 4}`, c.white, 7);
    if (p.lid < 0) return stroke(`M${x - 16} ${y + 6}Q${x} ${y - 16} ${x + 16} ${y + 6}`, c.white, 8);
    return `<clipPath id="${id}${n}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><g class="eye"><g clip-path="url(#${id}${n})"><circle cx="${x}" cy="${y}" r="${r}" fill="${c.white}"/><g class="pupil"><circle cx="${x + p.look[0]}" cy="${y + p.look[1]}" r="17" fill="${c.ink}"/><circle cx="${x + p.look[0] + 6}" cy="${y + p.look[1] - 6}" r="5" fill="${c.white}"/></g><rect x="${x - 40}" y="${y - r - 60}" width="80" height="${60 + 2 * r * p.lid}" fill="${c.deep}"/></g></g>`;
  };
  const beak = p.beak === 'open'
    ? `<path d="M174 242Q196 230 218 242Q216 278 196 284Q176 278 174 242Z" fill="${c.ink}"/><path d="M174 243Q196 226 218 243Q208 256 196 258Q184 256 174 243Z" fill="${c.warm}"/>`
    : `<path d="M178 242Q196 232 214 242Q210 262 196 270Q182 262 178 242Z" fill="${c.warm}"/>`;
  const crest = p.small ? '' : [[-22, 30], [0, 38], [22, 30]].map(([a, l]) => `<g transform="rotate(${a} 196 190)">${stroke(`M196 166V${166 - l}`, c.body, 9)}<circle cx="196" cy="${162 - l}" r="10.5" fill="${c.warm}"/></g>`).join('');
  const feet = [170, 222].map((x) => stroke(`M${x} 380V396M${x - 13} 398H${x + 13}`, c.warm, 10)).join('');
  const label = p.label ? `role="img" aria-label="${p.label}"` : 'aria-hidden="true"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${p.view}" class="mor"${p.name ? ` data-mood="${p.name}"` : ''} ${label}><g class="tail">${tail(p.spread, p.lit, c, p.drop)}</g><g transform="translate(196 398) scale(.88) translate(-196 -398)"><g class="bird">${feet}<g transform="rotate(${p.tilt} 196 380)">${crest}<path d="${BODY}" fill="${c.body}"/>${WINGS[p.wing](c)}${eye(167, 'a')}${eye(225, 'b')}${beak}</g></g></g></svg>`;
}

// The Research mark: five fingertips joined to a wrist, in one flat colour. small: true thickens it for 24 px and below.
const TIPS = [[-50, 200], [-21, 238], [6, 250], [33, 232], [76, 176]];
function researchMark(o = {}) {
  const c = o.color || MOR.ink, [x, y] = [196, 300], r = o.small ? 34 : 27, w = o.small ? 20 : 13;
  const ends = TIPS.map(([a, l]) => [x + l * Math.sin((a * Math.PI) / 180), y - l * Math.cos((a * Math.PI) / 180)].map((v) => v.toFixed(1)));
  const label = o.label ? `role="img" aria-label="${o.label}"` : 'aria-hidden="true"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 4 402 346" ${label}><path d="${ends.map((e) => `M${x} ${y}L${e.join(' ')}`).join('')}" stroke="${c}" stroke-width="${w}"/>${[[x, y], ...ends].map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/>`).join('')}</svg>`;
}

const MOODS = {
  hello: { name: 'hello', wing: 'wave', tilt: -3 },
  yes: { name: 'yes', wing: 'wave', lid: -1, beak: 'open' },
  watch: { name: 'watch', lid: 0, look: [-10, 1], tilt: -5, spread: 0.94 },
  think: { name: 'think', spread: 0.72, lid: 0.36, look: [8, -8], tilt: 4 },
  miss: { name: 'miss', spread: 0, lid: 0.06, look: [0, 7], tilt: 3 },
  sleep: { name: 'sleep', spread: 0, lid: 1, tilt: 6 },
};
if (typeof module !== 'undefined') module.exports = { mor, researchMark, MOODS };
