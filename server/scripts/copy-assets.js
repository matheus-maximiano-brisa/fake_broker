// Copia schema.sql para dist (tsc nao copia arquivos nao-TS).
const fs = require('node:fs');
const path = require('node:path');

const src = path.join(__dirname, '..', 'src', 'db', 'schema.sql');
const destDir = path.join(__dirname, '..', 'dist', 'db');
fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, path.join(destDir, 'schema.sql'));
