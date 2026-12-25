// Monta o pacote de dois cliques para quem não quer instalar nada: PQP-<versão>.zip, com o app, o Node.js e o LuaJIT dentro.
// Uso: node scripts/montar-pacote.mjs     Leva os arquivos que o Git guarda ou guardaria (nunca otimizador/pers, com os personagens deste computador).
// O Node.js e o LuaJIT saem dos que estão instalados aqui (winget). Depois: suba o .zip num Release do GitHub com a etiqueta v<versão>.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const VERSAO = readFileSync(join(RAIZ, 'dados/versao.js'), 'utf8').match(/VERSAO = '([\d.]+)'/)[1];
// A pasta de dentro do zip tem sempre o mesmo nome: extrair a versão nova no mesmo lugar troca os arquivos e mantém otimizador/pers.
const NOME = `PQP-${VERSAO}`, DENTRO = 'PQP', PASTA = join(tmpdir(), 'grilo-pacote', DENTRO), ZIP = join(RAIZ, `${NOME}.zip`);
const NODE = process.execPath, LUAJIT = join(process.env.LOCALAPPDATA || '', 'Programs/LuaJIT');
if (!existsSync(join(LUAJIT, 'bin/luajit.exe'))) { console.error('Não achei o LuaJIT em', LUAJIT); process.exit(1); }

rmSync(dirname(PASTA), { recursive: true, force: true }); mkdirSync(PASTA, { recursive: true });
const arquivos = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter(Boolean)
  .filter(f => !/^otimizador\/pers\//.test(f) && !/^\.claude\//.test(f) && existsSync(join(RAIZ, f)));
for (const f of arquivos) { mkdirSync(dirname(join(PASTA, f)), { recursive: true }); cpSync(join(RAIZ, f), join(PASTA, f)); }
// A impressão digital de cada arquivo, para o botão "Atualizar agora" baixar só o que mudou. Vai no Release ao lado do .zip.
writeFileSync(join(RAIZ, 'PQP-manifesto.json'), JSON.stringify({ versao: VERSAO, node: process.version, arquivos: Object.fromEntries(arquivos.map(f => { const b = readFileSync(join(RAIZ, f)); return [f, [createHash('sha256').update(b).digest('hex'), b.length]]; })) }));
// O Node.js e o LuaJIT, com as licenças deles.
const rt = join(PASTA, 'runtime'); mkdirSync(join(rt, 'luajit'), { recursive: true });
cpSync(NODE, join(rt, 'node.exe'));
for (const f of ['luajit.exe', 'lua51.dll', 'lua']) cpSync(join(LUAJIT, 'bin', f), join(rt, 'luajit', f), { recursive: true });
cpSync(join(LUAJIT, 'share/doc/COPYRIGHT'), join(rt, 'luajit', 'COPYRIGHT'));
const licNode = join(RAIZ, 'scripts', 'LICENSE-node.txt');
if (!existsSync(licNode)) {
  const r = await fetch(`https://raw.githubusercontent.com/nodejs/node/${process.version}/LICENSE`, { signal: AbortSignal.timeout(30e3) });
  if (!r.ok) { console.error('Não consegui baixar a licença do Node.js'); process.exit(1); }
  writeFileSync(licNode, await r.text());
}
cpSync(licNode, join(rt, 'LICENSE-node.txt'));
mkdirSync(join(PASTA, 'otimizador/pers'), { recursive: true });
rmSync(ZIP, { force: true });
const z = spawnSync(join(process.env.SystemRoot || 'C:/Windows', 'System32', 'tar.exe'), ['-a', '-c', '-f', ZIP, '-C', dirname(PASTA), DENTRO], { encoding: 'utf8' });
if (z.status !== 0) { console.error('Não consegui compactar:', z.stderr); process.exit(1); }
console.log(`Pronto: ${NOME}.zip, ${(statSync(ZIP).size / 1e6).toFixed(0)} MB, ${arquivos.length} arquivos do app. Node ${process.version}.`);
