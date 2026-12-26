// Writes the pictures of Mor that the website uses. Run: node export-web.js
const fs = require('fs'), path = require('path');
const { mor, MOODS } = require('./mor.js');
const out = path.join(__dirname, '../../web/public/brand');
fs.mkdirSync(out, { recursive: true });
const save = (name, svg) => fs.writeFileSync(path.join(out, `${name}.svg`), `${svg}\n`);

// The website draws the pupils of this one, so that Mor can look at a feather.
save('mor-wave', mor({ ...MOODS.hello, lid: 0, beak: 'open' }).replace(/<circle [^>]*r="(17|5)"[^>]*\/>/g, ''));
save('mor-think', mor({ ...MOODS.think, lid: 0.12 }));
