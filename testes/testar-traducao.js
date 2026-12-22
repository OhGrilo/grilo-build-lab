// Item copiado do jogo em português vira o texto em inglês que o app entende. Uso: node testes/testar-traducao.js
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
global.window = global; eval(fs.readFileSync(path.join(R, 'dados/traducao-pt.js'), 'utf8')); eval(fs.readFileSync(path.join(R, 'dados/mercado-tudo.js'), 'utf8'));
const T = require(path.join(R, 'motor/traduzir.js')), Valor = require(path.join(R, 'motor/valor.js')), D = window.TRADUCAO_PT;
let ok = 0, falhas = 0;
const teste = (nome, c) => { if (c) ok++; else { falhas++; console.log('FALHOU:', nome); } };
const en = t => T.paraIngles(t, D);

// Textos tirados de anúncios reais do mercado em português (br.pathofexile.com), com o inglês do mesmo anúncio.
const peitoral = en(['Classe do Item: Peitorais', 'Raridade: Raro', 'Capa Fúria', 'Indumentária Mística', '--------', 'Escudo de Energia: 136', '--------', 'Requer: Nível 49, 78 Int', '--------', 'Nível do Item: 49', '--------',
  'Vinculado: +40 de vida máxima (runa)', 'Escudo de energia aumentado em 24%', '+129 de vida máxima', '+17 à Inteligência', 'Duração dos envenenamentos em você reduzida em 36%'].join('\n'));
const l = peitoral.texto.split('\n');
teste('cabeçalho', l[0] === 'Item Class: Body Armours' && l[1] === 'Rarity: Rare' && l[2] === 'Capa Furia' && l[3] === 'Mystic Raiment');
teste('propriedades e requisito', l.includes('Energy Shield: 136') && l.includes('Requires: Level 49, 78 Int') && l.includes('Item Level: 49'));
teste('atributos', ['24% increased Energy Shield', '+129 to maximum Life', '+17 to Intelligence', '36% reduced Poison Duration on you', 'Bonded: +40 to maximum Life (rune)'].every(x => l.includes(x)) && !peitoral.faltou.length);
const it = Valor.ler(peitoral.texto, window.MERCADO_TUDO);
teste('o leitor do app entende o resultado', it.categoria === 'armour.chest' && it.mods.length >= 4 && it.semCodigo.every(x => /^Bonded:/.test(x))); // "Bonded:" o leitor de valor ainda não conhece, nem em inglês

const espada = en(['Classe do Item: Espadas de Duas Mãos', 'Raridade: Raro', 'Fio Sangrento', 'Espada Longa Equilibrada', '--------', 'Ataques por Segundo: 1,20', '--------', 'Nível do Item: 82', '--------',
  'Alcance dos golpes corpo a corpo com esta arma aumentado em 25% (implícito)', '--------', 'Dano físico aumentado em 79%', 'Adiciona de 67 a 84 de dano de frio', '#% do dano de ataques físicos é roubado como mana'.replace('#', '6.64')].join('\n'));
const e = espada.texto.split('\n');
teste('arma: base e classe pela base', e[0] === 'Item Class: Two Hand Swords' && e[3] === 'Balanced Longsword' && e.includes('Attacks per Second: 1.20'));
teste('arma: atributo local, não o geral', e.includes('Leeches 6.64% of Physical Damage as Mana') && e.includes('79% increased Physical Damage') && e.includes('Adds 67 to 84 Cold Damage'));
teste('arma: implícito', e.includes('25% increased Melee Strike Range with this weapon (implicit)'));

const unico = en(['Classe do Item: Amuletos', 'Raridade: Único', 'Astramentis', 'Amuleto Estelar', '--------', 'Nível do Item: 80', '--------', '+100 a todos os atributos'].join('\n'));
teste('único pelo nome e pela base', unico.texto.split('\n')[2] === 'Astramentis' && unico.texto.split('\n')[3] === 'Stellar Amulet' && unico.texto.split('\n')[0] === 'Item Class: Amulets');
teste('linha desconhecida fica de fora e é avisada', en('Raridade: Raro\nX\nAnel de Ouro\n--------\nIsto não existe 12').faltou.includes('Isto não existe 12'));
teste('inglês não é traduzido', !T.ehPortugues('Item Class: Rings\nRarity: Rare') && T.ehPortugues('Classe do Item: Anéis\nRaridade: Raro'));
// Descrição das habilidades em português (dados/gemas-pt.js), mostrada em "Como esta build funciona".
{ const w = {}; new Function('window', require('fs').readFileSync(require('path').join(__dirname, '..', 'dados', 'gemas-pt.js'), 'utf8'))(w); const P = w.GEMAS_PT || {};
  teste('habilidade com descrição em português', /cargas de frenesi/.test((P.Eviscerate || {}).descricao || ''));
  teste('nenhuma descrição guardada em inglês', !Object.values(P).some(x => /\[DNT\]|\b(the|your) \w+ (and|of|to)\b/.test(x.descricao)));
  teste('quase todas as habilidades traduzidas', Object.keys(P).length > 500); }
console.log(`${ok} ok, ${falhas} falhas`);
if (falhas) process.exitCode = 1;
