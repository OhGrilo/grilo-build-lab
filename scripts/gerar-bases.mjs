// Lista os nomes das bases de item, para reconhecer cada anúncio no texto copiado do mercado. Uso: node scripts/gerar-bases.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), dir = join(RAIZ, 'pob/Data/Bases'), nomes = new Set();
for (const a of readdirSync(dir)) for (const m of readFileSync(join(dir, a), 'utf8').matchAll(/^\tname = "([^"\\]+)"/gm)) nomes.add(m[1]);
writeFileSync(join(RAIZ, 'dados/bases.js'), `// Gerado por scripts/gerar-bases.mjs — não edite à mão.\nwindow.BASES = ${JSON.stringify([...nomes].sort())};\n`);
console.log(nomes.size, 'bases');
