// Nenhuma habilidade fica de fora sem motivo, e as que ficam de dentro contam todas as partes que acertam o chefe.
// Uso: node testes/testar-habilidades.js
// A repetição da mesma habilidade entre ascensões é só AVISO: pode ser conta errada, falha do Path of Building ou desequilíbrio do próprio jogo. Investigue; não troque para parecer variado.
'use strict';
const fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..'), ler = f => fs.readFileSync(path.join(raiz, f), 'utf8');
let ok = 0, falhas = 0;
const teste = (nome, certo, extra) => { if (certo) ok++; else { falhas++; console.log('FALHA', nome, extra || ''); } };
const A = JSON.parse(ler('otimizador/etapaA.json')).resultados, fora = JSON.parse(ler('otimizador/fora.json'));
const dentro = new Set(A.map(x => x.gema));
const MOTIVOS = { interna: 'não é do jogador', apoio: 'bônus, marca ou defesa: ajuda a principal, não é a principal', arma: 'pede uma arma que o app não monta (frascos da Pathfinder gastam cargas que o Path of Building não conta)',
  encaixe: 'só age com outra habilidade encaixada nela, e o Path of Building não calcula', ligada: 'fica ligada sozinha', disparo: 'dispara sozinha, você não a usa', item: 'vem de um item único ou é o ataque básico da arma', cadaver: 'precisa de cadáver, e contra um chefe não há' };

const semMotivo = Object.keys(fora).filter(n => !dentro.has(n) && !MOTIVOS[fora[n]]);
teste('toda habilidade está na disputa ou tem motivo para ficar fora', semMotivo.length === 0, semMotivo.join(', '));
const contrario = [...dentro].filter(n => fora[n]);
teste('nenhuma da disputa está marcada como fora', contrario.length === 0, contrario.join(', '));
for (const n of ['Eviscerate', 'Skeletal Brute', 'Wild Protector', "Gladiator's Prowess", 'Resonating Shield', 'Raise Zombie']) teste(`${n} disputa`, dentro.has(n));
for (const a of ['sword1d', 'mace1d', 'sword2', 'sceptre']) teste(`arma ${a} disputa`, A.some(x => x.arma === a && x.dps > 0));

// O Path of Building lê a parte escolhida pelo id do efeito. Escrever só "index" fazia toda habilidade contar apenas a parte 1.
const motor = ler('pob/grilo-otimizar.lua'), partes = ler('pob/grilo-partes.lua');
teste('a parte é gravada por id do efeito', /function GRILO_PARTE/.test(motor) && /grantedEffectList/.test(motor));
teste('ninguém grava a parte só pelo índice', !/statSet\s*=\s*\{\s*index\s*=/.test(motor.replace(/GRILO_PARTE = function[\s\S]*?\nend|function GRILO_PARTE[\s\S]*?\nend/, '')) && !/statSet\s*=\s*\{\s*index\s*=/.test(ler('pob/grilo-ciclo.lua')));
const naTabela = new Set([...partes.matchAll(/^\s*\["([^"]+)"\]\s*=/gm)].map(m => m[1]));
const naoExiste = [...naTabela].filter(n => !(n in fora));
teste('toda habilidade da tabela de partes existe no jogo', naoExiste.length === 0, naoExiste.join(', '));
{ // desde a 0.3.0 a Enfeeble vale o mesmo contra chefes; o Path of Building dava zero
  const t = ler('pob/Data/Skills/act_int.lua'), i = t.indexOf('skills["EnfeeblePlayer"]'), linha = t.slice(i, i + 6000).split('["base_skill_buff_damage_+%_final_to_apply"] =')[1] || '';
  teste('Enfeeble vale contra chefes', i > 0 && /mod\("Damage"/.test(linha.slice(0, 400)) && !/neg = true/.test(linha.slice(0, 400)));
}
teste('quem gasta recurso disputa com os mesmos buffs das rivais', /f\.ciclo\.ganho = ganho/.test(motor) && /DISPARO\.reserva = v\.ciclo/.test(motor));
{ // tempestade e chuva só batem enquanto duram: com Hourglass (10 s de recarga), a Firestorm de 6 s fica parada o resto do tempo; o Path of Building contava sem parar
  const c = ler('pob/Modules/CalcOffence.lua');
  teste('tempestade só conta enquanto está no ar', /globalOutput\.GriloNoAr = griloDura > 0 and griloCiclo > griloDura and griloDura \/ griloCiclo or 1/.test(c) && (c.match(/HitSpeed = \(globalOutput\.GriloNoAr or 1\) \/ output\.HitTime/g) || []).length === 2);
}
teste('nenhum dano inválido', A.every(x => Number.isFinite(x.dps) && x.dps >= 0));

// Aviso, não falha.
const DIR = path.join(raiz, 'otimizador/escolhas'), quem = {};
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('_melhor.json'))) {
  const v = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).vencedor; if (!v) continue;
  const q = quem[v.arma] = quem[v.arma] || {}; q[v.gema] = (q[v.gema] || 0) + 1;
}
for (const a in quem) { const t = Object.values(quem[a]).reduce((s, x) => s + x, 0), [n, q] = Object.entries(quem[a]).sort((x, y) => y[1] - x[1])[0]; if (t >= 10 && q > 0.7 * t) console.log(`AVISO para investigar: ${n} vence em ${q} de ${t} ascensões com ${a}`); }
console.log(`${ok} ok, ${falhas} falhas`);
process.exit(falhas ? 1 : 0);
