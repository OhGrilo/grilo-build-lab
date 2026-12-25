// Divide um pedido de "Melhorar a build atual" em partes que rodam ao mesmo tempo, cada uma num processo do LuaJIT.
// O resultado é o mesmo de rodar tudo em sequência; só o tempo muda.
import { spawn } from 'node:child_process';
import { readFile, writeFile, rename, rm } from 'node:fs/promises';
import { availableParallelism, freemem, constants, setPriority } from 'node:os';

const MEMORIA = 480e6, RESERVA = 1.2e9; // cada processo usa uns 450 MB; o resto fica para o jogo e o navegador
const GRUPOS = [['Amulet', 'Weapon 1', 'Helmet'], ['Ring 1', 'Weapon 2'], ['Ring 2', 'Boots'], ['Belt', 'Gloves', 'Body Armour']];
const MODOS = ['puro', 'soltaPuro', 'solta', 'livre', 'arma']; // os mais demorados saem primeiro
const ORDEM = ['livre', 'solta', 'puro', 'soltaPuro', 'arma'];
const novos = []; // processos que ainda estão abrindo: a memória deles não aparece em freemem()
let vivos = 0;
export function vagas() {
  const agora = Date.now(); while (novos.length && agora - novos[0] > 6000) novos.shift();
  return Math.min(Math.floor((freemem() - RESERVA) / MEMORIA) - novos.length, Math.max(1, availableParallelism() - 2) - vivos);
}
export function abrirProcesso(prog, args, opcoes, limite) {
  novos.push(Date.now()); vivos++;
  const proc = spawn(prog, args, opcoes);
  try { if (proc.pid) setPriority(proc.pid, constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* sem permissão: segue na prioridade comum */ }
  const tempo = setTimeout(() => proc.kill(), limite);
  const fim = new Promise(ok => { let feito = false; const f = c => { if (feito) return; feito = true; clearTimeout(tempo); vivos--; ok(c === 0); }; proc.on('error', () => f(1)); proc.on('close', f); });
  return { proc, fim };
}
const ler = async arq => { try { return JSON.parse(await readFile(arq, 'utf8')); } catch { return null; } };
const espera = ms => new Promise(r => setTimeout(r, ms));

// Junta as opções do máximo poder com as mesmas regras do cálculo em sequência (grilo-apice.lua).
export function juntarApice(res) {
  const base = ORDEM.map(m => res[m]).find(Boolean); if (!base) return null;
  const pular = {}, vistos = new Set(), saida = { ...base, opcoes: [] }; delete saida.sinais; delete saida.naoFecha;
  if (!base.sinais.temSolta) pular.solta = pular.soltaPuro = true;
  for (const m of ORDEM) {
    const r = res[m]; if (pular[m] || !r) continue;
    const s = r.sinais || {};
    if (m === 'solta' && s.naArma === false) pular.soltaPuro = true;
    if (r.naoFecha && r.naoFecha.length) { (saida.naoFecha ||= []).push(...r.naoFecha); continue; }
    if (s.naArma === undefined) continue;
    if (m === 'livre') {
      if (!s.naArma) pular.puro = true;
      if (!s.fora) pular.arma = true;
      if (s.todas) { pular.solta = true; if (pular.puro) pular.soltaPuro = true; }
    }
    if (s.assina !== undefined) { if (vistos.has(s.assina)) continue; vistos.add(s.assina); }
    saida.opcoes.push(...(Array.isArray(r.opcoes) ? r.opcoes : []));
  }
  saida.opcoes.sort((a, b) => b.valor - a.valor || (a.id < b.id ? -1 : 1));
  return saida;
}
// Opções que a sequência nem calcularia, sabendo o que já terminou.
function dispensadas(res) {
  const p = new Set(), l = res.livre, base = Object.values(res).find(Boolean);
  if (base && !base.sinais.temSolta) { p.add('solta'); p.add('soltaPuro'); }
  if (res.solta && res.solta.sinais.naArma === false && l) p.add('soltaPuro');
  if (l && !(l.naoFecha && l.naoFecha.length) && l.sinais.naArma !== undefined) {
    if (!l.sinais.naArma) p.add('puro'); if (!l.sinais.fora) p.add('arma');
    if (l.sinais.todas) { p.add('solta'); if (!l.sinais.naArma) p.add('soltaPuro'); }
  }
  return p;
}

// prog, pasta: LuaJIT e pob/. xml: personagem. pedido: arquivo do pedido. saida: onde fica o resultado pronto.
export async function rodarEmPartes({ prog, pasta, xml, pedido, saida, limite }) {
  const raiz = pedido.replace(/\.pedido$/, ''), P = JSON.parse(await readFile(pedido, 'utf8')), abertos = new Set(), criados = new Set();
  const lua = async (nome, extra, tentar) => { // roda uma parte e devolve o que ela gravou; null se falhou
    const ped = `${raiz}-${nome}.pedido`, tmp = `${raiz}-${nome}.tmp`; criados.add(ped); criados.add(tmp);
    await writeFile(ped, JSON.stringify({ ...P, ...extra }));
    if (tentar && !tentar()) return null;
    const x = abrirProcesso(prog, ['grilo-otimizar.lua', 'mudar', xml, ped, tmp], { cwd: pasta, stdio: 'ignore', windowsHide: true }, limite);
    x.nome = nome; abertos.add(x); const certo = await x.fim; abertos.delete(x);
    return certo ? ler(tmp) : null;
  };
  const entregar = async (nome, r) => { const arq = `${raiz}-${nome}.json`; criados.add(arq); await writeFile(arq + '.t', JSON.stringify(r || { falhou: true })); await rename(arq + '.t', arq); };
  let acabou = false;
  try {
    const principal = lua('m', { partes: raiz, grupos: GRUPOS });
    GRUPOS.forEach((g, i) => { lua('s' + (i + 1), { espacos: g }).then(r => entregar('s' + (i + 1), r)).catch(() => { /* o principal faz a conta sozinho ao fim da espera */ }); });
    const alto = lua('alto', { soPlano: 'alto' }), so = { gemas: lua('so-gemas', { so: 'gemas' }), arvore: lua('so-arvore', { so: 'arvore' }) }; // cada caminho sozinho, para comparar com tudo junto
    // máximo poder: abre conforme sobra memória; pelo menos uma opção sempre roda
    const res = {}, faltam = [...MODOS], indo = new Map();
    const apice = (async () => {
      while ((faltam.length || indo.size) && !acabou) {
        const fora = dispensadas(res);
        for (const m of fora) { const i = faltam.indexOf(m); if (i >= 0) faltam.splice(i, 1); if (indo.has(m)) { for (const x of abertos) if (x.nome === 'a-' + m) x.proc.kill(); indo.delete(m); } }
        while (faltam.length && (!indo.size || vagas() > 0)) { const m = faltam.shift(); indo.set(m, lua('a-' + m, { soApice: true, apiceModo: m }).then(r => { if (indo.delete(m)) res[m] = r && r.apice || null; }, () => { indo.delete(m); })); }
        await Promise.race([...indo.values(), espera(500)]);
      }
      return juntarApice(res);
    })();
    // tentativas de trocar pontos da árvore: o principal deixa a build num arquivo e segue; aqui cada quantidade ganha um processo
    const arvore = (async () => {
      for (let n = 1; !acabou;) {
        const arq = `${raiz}-r${n}.estado`, e = await ler(arq);
        if (!e) { await espera(200); continue; }
        criados.add(arq);
        for (const t of e.tantos) { const nome = `r${n}-${t}`; if (vagas() > 0) lua(nome, { refino: arq, tanto: t }).then(r => entregar(nome, r)).catch(() => { /* idem */ }); else await entregar(nome, null); }
        n++;
      }
    })();
    const [r, al] = await Promise.all([principal, alto]); if (!r || r.planos && !(al && al.plano)) return false;
    const a = await apice; acabou = true; await arvore;
    r.caminhos = {}; for (const k of Object.keys(so)) { const x = await so[k]; if (x && x.caminho) r.caminhos[k] = x.caminho; }
    if (r.planos) r.planos.alto = al.plano;
    if (r.planos && a) r.planos.apice = a;
    await writeFile(saida, JSON.stringify(r));
    return true;
  } finally {
    acabou = true;
    const resto = [...abertos]; for (const x of resto) x.proc.kill(); await Promise.all(resto.map(x => x.fim)); await espera(50);
    for (const f of criados) await rm(f, { force: true }).catch(() => { /* fica para trás, sem efeito */ });
  }
}
export const cabeEmPartes = () => vagas() >= 6;
