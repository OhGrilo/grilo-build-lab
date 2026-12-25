// LACUNA CONHECIDA, não entra na lista que bloqueia a publicação: quando o endgame usa outra build, o guia não calcula como sair da atual.
// Uso: node testes/lacuna-transicao.js   Sai com 1 enquanto a lacuna existir. Só lê os resultados.
const { lerMigracao } = require('../otimizador/migrar.js'); const fs = require('fs'), L = require('../otimizador/lista.js');
const ler = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } }, igual = (a, b) => a.arma === b.arma && a.gema === b.gema && !!a.vida1 === !!b.vida1 && (a.pacote || '') === (b.pacote || '');
const falta = { 'estado de partida é a build da campanha': 0, 'etapa de farm calculada': 0, 'ordem conferida entre as duas árvores': 0, 'custo em ouro ou moeda por passo': 0, 'o que guardar até o próximo conjunto fechar': 0 };
let mudam = 0, ok = 0;
for (const [c, a] of L.ASCENSOES) {
  const eg = ler(L.arquivoEndgame(c, a)); if (!eg || !eg.vencedor) continue; // direto do arquivo: mudar o motor fecha a aba, mas não muda o que foi calculado
  const g = Object.keys(L.ARMA_NOME).map(w => ler(L.arquivo(c, a, w, '*'))).filter(r => r && r.vencedor).sort((x, y) => L.comNota(y.vencedor) - L.comNota(x.vencedor))[0];
  if (igual(g.vencedor, eg.vencedor)) { ok++; continue; }
  mudam++; const e = eg.escada, m = lerMigracao(c, a), t = m ? { farm: m.farm, passos: m.fecha ? [{ falta: 0 }] : null, guardar: m.compras && m.compras.guardar || (Array.isArray(m.compras) ? m.compras : null) } : {};
  if (!e.inicio.de || !igual(e.inicio.de, g.vencedor)) falta['estado de partida é a build da campanha']++;
  if (!t.farm) falta['etapa de farm calculada']++;
  if (!Array.isArray(t.passos) || !t.passos.every(p => p.falta === 0)) falta['ordem conferida entre as duas árvores']++;
  if (!e.passos.every(p => p.preco !== undefined || p.pendente)) falta['custo em ouro ou moeda por passo']++;
  if (!Array.isArray(t.guardar)) falta['o que guardar até o próximo conjunto fechar']++;
}
console.log({ mesmaBuild: ok, trocamDeBuild: mudam, semEstaParte: falta }); if (!ok && !mudam) { console.log('não mediu nada'); process.exit(2); } process.exit(Object.values(falta).some(Boolean) ? 1 : 0);
