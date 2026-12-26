// Writes the SVG files. Run from this folder: node export.js
const fs = require('fs');
const { mor, researchMark, MOODS } = require('./mor.js');
const save = (name, svg) => fs.writeFileSync(`${__dirname}/svg/${name}.svg`, `${svg}\n`);
const tile = (svg, fill) => svg.replace(/(<svg[^>]*>)/, `$1<rect x="-54" y="-44" width="500" height="500" fill="${fill}"/>`);
save('learn-symbol', mor({ label: 'Sanket' }));
save('learn-app-icon', tile(mor({ view: '-54 -44 500 500', label: 'Sanket' }), '#FFD23F'));
save('learn-favicon', mor({ lid: 0, small: true, label: 'Sanket' }));
save('research-mark', researchMark({ label: 'Sanket Research' }));
save('research-favicon', researchMark({ small: true, label: 'Sanket Research' }));
save('research-mark-light', researchMark({ color: '#FFFFFF', label: 'Sanket Research' }));
for (const [k, p] of Object.entries(MOODS)) save(`mood-${k}`, mor({ ...p, label: `Mor, ${k}` }));
