// Botão "Atualizar agora": baixa do GitHub só os arquivos que mudaram, confere cada um e só então troca. Só roda quando a pessoa clica.
// Cada Release traz o PQP-manifesto.json, com a impressão digital (SHA-256) de todos os arquivos daquela versão.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, normalize, sep } from 'node:path';
export const MANIFESTO = 'PQP-manifesto.json', REINICIAR = 75;
const MAX = 60e6, JUNTOS = 6;
const sha = b => createHash('sha256').update(b).digest('hex');
// Caminho dentro da pasta do app, nunca nos dados da pessoa, no programa que está rodando nem fora daqui.
export function caminhoServe(raiz, p) {
  if (typeof p !== 'string' || p.length > 200 || /[\\:*?"<>|\x00-\x1f]/.test(p) || p.split('/').some(x => !x || x === '.' || x === '..' || /[. ]$/.test(x))) return false;
  if (/^(?:otimizador\/pers|runtime|\.git|_atualizacao|_anterior)(?:\/|$)/i.test(p)) return false;
  return normalize(join(raiz, p)).startsWith(normalize(raiz) + sep);
}
async function baixar(url, limite, buscar) {
  const r = await buscar(url, { signal: AbortSignal.timeout(60000), headers: { 'User-Agent': 'GriloBuildLab' } });
  if (!r.ok) throw new Error('http ' + r.status);
  const partes = []; let n = 0; for await (const b of r.body) { n += b.length; if (n > limite) throw new Error('grande demais'); partes.push(b); }
  return Buffer.concat(partes);
}
export async function lerManifesto(url, versao, raiz, buscar = fetch) {
  const m = JSON.parse(await baixar(url, 2e6, buscar)), l = m && m.arquivos && typeof m.arquivos === 'object' ? Object.entries(m.arquivos) : [];
  if (m.versao !== versao || l.length < 1) throw new Error('manifesto inválido');
  for (const [p, x] of l) if (!caminhoServe(raiz, p) || !Array.isArray(x) || !/^[0-9a-f]{64}$/.test(x[0]) || !(x[1] >= 0 && x[1] <= MAX)) throw new Error('manifesto inválido: ' + p);
  return m;
}
export async function oQueMudou(m, raiz) {
  const mudou = []; for (const [p, [h, tam]] of Object.entries(m.arquivos)) { let igual = false; try { igual = sha(await readFile(join(raiz, p))) === h; } catch { /* arquivo novo */ } if (!igual) mudou.push({ p, h, tam }); }
  return mudou;
}
// base: endereço dos arquivos da versão. avisar(feitos, total): andamento.
export async function atualizar({ manifesto, base, raiz, avisar = () => {}, buscar = fetch, trocar = rename }) {
  if (existsSync(join(raiz, 'runtime')) && manifesto.node && manifesto.node !== process.version) return { pacote: true };
  const mudou = await oQueMudou(manifesto, raiz), nova = join(raiz, '_atualizacao'), velha = join(raiz, '_anterior'); if (!mudou.length) return { trocados: 0 };
  await rm(nova, { recursive: true, force: true }); let feitos = 0; avisar(0, mudou.length);
  try {
    const fila = [...mudou], um = async () => { for (let x; (x = fila.shift());) {
      const b = await baixar(base + x.p.split('/').map(encodeURIComponent).join('/'), MAX, buscar); if (sha(b) !== x.h) throw new Error('arquivo diferente do esperado: ' + x.p);
      await mkdir(dirname(join(nova, x.p)), { recursive: true }); await writeFile(join(nova, x.p), b); avisar(++feitos, mudou.length); } };
    const fim = await Promise.allSettled(Array.from({ length: JUNTOS }, um)), ruim = fim.find(f => f.status === 'rejected'); if (ruim) throw ruim.reason;
  } catch (e) { await rm(nova, { recursive: true, force: true }); throw e; }
  // Daqui em diante nada depende da internet. Se uma troca falhar, tudo volta como estava.
  await rm(velha, { recursive: true, force: true }); const trocados = [];
  try {
    for (const { p } of mudou) { const de = join(raiz, p), guarda = join(velha, p), tinha = existsSync(de);
      if (tinha) { await mkdir(dirname(guarda), { recursive: true }); await cp(de, guarda); } trocados.push({ p, tinha });
      await mkdir(dirname(de), { recursive: true }); await trocar(join(nova, p), de); }
  } catch (e) {
    for (const { p, tinha } of trocados.reverse()) { if (tinha) await cp(join(velha, p), join(raiz, p)); else await rm(join(raiz, p), { force: true }); }
    await rm(nova, { recursive: true, force: true }); throw e;
  }
  await rm(nova, { recursive: true, force: true }); return { trocados: mudou.length };
}
