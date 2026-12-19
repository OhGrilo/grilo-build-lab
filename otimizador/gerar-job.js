// Gera o pedido de cálculo (job) para o Path of Building a partir de um guia do Grilo Build Lab.
const path = require('path'); const fs = require('fs');
const R = p => path.join(__dirname, '..', p);
global.window = {};
require(R('dados/arvore.js')); require(R('dados/gemas.js')); require(R('guias/shadow-infiltrator-besta.js'));
const Rota = require(R('motor/rota.js')); const C = require(R('motor/conflitos.js'));
const A = window.ARVORE, guia = window.GUIAS[0];
const alvos = guia.fases.flatMap(f => f.passivas || []);
const plano = Rota.planejar(A, guia.classe, alvos);
const asc = Rota.planejarAscensao(A, guia.classe, guia.ascensaoId, guia.fases.flatMap(f => f.ascensao || []));
const nodes = [...plano.alocados, ...asc.alocados].map(Number);
const fim = guia.fases[guia.fases.length - 1];
const habs = C.habilidadesDaFase(guia, fim);
const groups = habs.map(h => [h.gema + ' 20/0 1', ...(h.suportes || []).map(s => s + ' 1/0 1')].join('\n'));
const besta = ['Rarity: RARE', 'Besta de Teste', 'Trarthan Cannon', 'Item Level: 82', 'Quality: 20', 'Implicits: 0',
  '150% increased Physical Damage', 'Adds 30 to 55 Physical Damage', '12% increased Attack Speed', '+3 to Level of all Projectile Skills'].join('\n');
const job = { nome: 'guia-atual', level: 90, className: guia.classe, ascendName: guia.ascensao, nodes, groups, items: [{ slot: 'Weapon 1', raw: besta }] };
fs.writeFileSync(process.argv[2] || 'job.json', JSON.stringify(job, null, 1));
console.log('nós', nodes.length, 'grupos', groups.length);
