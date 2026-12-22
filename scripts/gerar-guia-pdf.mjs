// Gera "Guia do Grilo Build Lab.pdf" a partir de docs/guia-de-uso.html, com o Chrome (ou o Edge) sem janela.
// Uso: node scripts/gerar-guia-pdf.mjs
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), SAIDA = join(RAIZ, 'Guia do Grilo Build Lab.pdf');
const nav = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
if (!nav) { console.error('Não achei o Edge nem o Chrome.'); process.exit(1); }
const perfil = mkdtempSync(join(tmpdir(), 'grilo-pdf-'));
const r = spawnSync(nav, ['--headless', '--disable-gpu', '--no-pdf-header-footer', `--user-data-dir=${perfil}`, `--print-to-pdf=${SAIDA}`, pathToFileURL(join(RAIZ, 'docs/guia-de-uso.html')).href], { encoding: 'utf8', timeout: 120e3 });
rmSync(perfil, { recursive: true, force: true });
if (!existsSync(SAIDA)) { console.error('O PDF não foi gerado.', r.stderr || r.error || ''); process.exit(1); }
console.log('Pronto:', SAIDA);
