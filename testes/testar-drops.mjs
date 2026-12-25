// Filtro de drops e janelinha: preços certos, nomes que o jogo conhece e nenhuma mexida no filtro da pessoa. Uso: node testes/testar-drops.mjs
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const jogo = mkdtempSync(join(tmpdir(), 'pqp-jogo-')); process.env.PQP_PASTA_JOGO = jogo;
const D = await import('../scripts/drops.mjs'); D.guardarEm(join(jogo, 'cfg'));
let ok = 0, falhas = 0; const conferir = (n, c) => { if (c) ok++; else { falhas++; console.log('FALHA', n); } };
const P = { liga: 'Teste', mercado: 'Teste', cambio: { exalted: 300, chaos: 24 }, faltou: 0, itens: { 'Divine Orb': 1, 'Exalted Orb': 1 / 300, "Hinekora's Lock": 400, 'Scroll of Wisdom': 0.00001, 'Nome Que Nao Existe': 9, 'Uncut Spirit Gem (Level 20)': 2, 'Mageblood|Heavy Belt': 400, Mageblood: 400, 'Barato|Heavy Belt': 0.001, Barato: 0.001 } };
const meu = 'Show\r\n\tSetFontSize 40\r\n', filtro = () => readFileSync(join(jogo, 'PQP.filter'), 'utf8'), item = (c, r, n, b, ...l) => [`Item Class: ${c}`, `Rarity: ${r}`, n, ...(b ? [b] : []), '--------', 'Item Level: 81', '--------', ...l].join('\n');
try {
  writeFileSync(join(jogo, 'Meu.filter'), meu); writeFileSync(join(jogo, 'poe2_production_Config.ini'), 'item_filter=Meu.filter\n');
  const [cod, r] = await D.gravarFiltro(P); let t = filtro(); const blocos = t.split(/\r\n\r\n/), dono = n => blocos.find(b => b.includes(`"${n}"`)) || '';
  conferir('grava', cod === 200); conferir('soma ao filtro em uso', t.trimEnd().endsWith('Import "Meu.filter"')); conferir('não mexe no filtro da pessoa', readFileSync(join(jogo, 'Meu.filter'), 'utf8') === meu);
  conferir('nome desconhecido fica fora e é avisado', !t.includes('Nome Que Nao Existe') && r.fora.includes('Nome Que Nao Existe'));
  conferir('Divine no nível mais alto', /1 Divine ou mais/.test(dono('Divine Orb')) && !/StackSize/.test(dono('Divine Orb')));
  conferir('5 Exalted juntos passam do mínimo de 5', blocos.some(b => /StackSize >= 5\r/.test(b) && b.includes('"Exalted Orb"') && /mínimo/.test(b)) && !blocos.some(b => !/StackSize/.test(b) && b.includes('"Exalted Orb"')));
  conferir('gema pelo nível', blocos.some(b => /GemLevel 20/.test(b) && b.includes('"Uncut Spirit Gem"')));
  conferir('base com único caro e barato só avisa que pode valer', /único que pode valer/.test(dono('Heavy Belt')) && /Rarity Unique/.test(dono('Heavy Belt')));
  conferir('sem pedir, nada é escondido', !/^Hide/m.test(t)); conferir('só comandos conhecidos', t.split('\r\n').every(l => !l || /^(#|Show|Hide|Import "|\t(BaseType|StackSize|GemLevel|Rarity|Set(FontSize|TextColor|BorderColor|BackgroundColor)|PlayAlertSound|PlayEffect|MinimapIcon) )/.test(l)));
  await D.mudar({ esconder: true, junto: '', minimo: 1 }); await D.gravarFiltro(P); t = filtro(); conferir('esconde quando a pessoa pede', /^Hide/m.test(t) && t.includes('"Scroll of Wisdom"')); conferir('sem outro filtro, não importa', !t.includes('Import'));
  await D.mudar({ junto: '../fora.filter', minimo: -3, esconder: 'x' }); const c = await D.config(); conferir('recusa ajuste inválido', c.junto === '' && c.minimo === 1 && c.esconder === true);
  writeFileSync(join(jogo, 'PQP.filter'), 'Show\n'); conferir('não troca um PQP.filter de outra origem', (await D.gravarFiltro(P))[0] === 409 && filtro() === 'Show\n');
  await D.mudar({ minimo: 5 }); const v = async x => (await D.olhar(x, P)) || {};
  conferir('único caro: leva', (await v(item('Belts', 'Unique', 'Mageblood', 'Heavy Belt'))).aviso === 'leva'); conferir('único barato: larga', (await v(item('Belts', 'Unique', 'Barato', 'Heavy Belt'))).aviso === 'larga');
  conferir('sem identificar', (await v(item('Belts', 'Rare', 'Heavy Belt', null, 'Unidentified'))).aviso === 'identifique');
  const bota = await v(item('Boots', 'Rare', 'X', 'Y', '35% increased Movement Speed', '+150 to maximum Life', '+44% to Fire Resistance', '+43% to Cold Resistance')); conferir('bota boa: leva, como estimativa', bota.aviso === 'leva' && /estimativa/.test(bota.porque) && !bota.preco);
  conferir('link só do mercado oficial', /^https:\/\/www\.pathofexile\.com\/trade2\/search\/poe2\/[A-Za-z0-9+%._-]{1,80}\/[A-Za-z0-9_=-]{20,1800}$/.test(bota.site) && bota.link === '' && bota.buscar === true);
  const boa = item('Boots', 'Rare', 'X', 'Y', '35% increased Movement Speed', '+150 to maximum Life'), ex = (...v) => v.map(valor => ({ valor, moeda: 'exalted' })); let vezes = 0;
  const pr = await D.preco(boa, P, async () => { vezes++; return { total: 40, precos: [...ex(1, 20, 30), { valor: 1, moeda: 'divine' }, { valor: 9, moeda: 'mirror' }] }; });
  conferir('preço dos parecidos na janelinha, sem mandar para o site', pr.preco === '≈ 20 Exalted' && pr.aviso === 'leva' && pr.link === ''); await D.preco(boa, P, async () => { vezes++; }); conferir('a mesma peça não busca de novo', vezes === 1);
  let n = 0; const pf = await D.preco(boa + '\n+40% to Fire Resistance', P, async () => ++n === 1 ? { total: 0, precos: [] } : { total: 3, precos: ex(2, 3, 4) }); conferir('vazio: busca com menos exigência', n === 2 && pf.preco === 'a partir de 3 Exalted' && pf.aviso === 'larga');
  const pe = await D.preco(boa + '\n+41% to Fire Resistance', P, async () => { throw new Error('pausa:40'); }); conferir('limite do mercado vira aviso', /40 segundos/.test(pe.porque) && pe.link !== '');
  conferir('sem atributo que conte não busca', !(await v(item('Rings', 'Rare', 'X', 'Y', '10% increased Light Radius'))).buscar); conferir('preço do poe.ninja não gasta busca', !(await v(item('Belts', 'Unique', 'Mageblood', 'Heavy Belt'))).buscar);
  conferir('bota fraca: larga', (await v(item('Boots', 'Rare', 'X', 'Y', '10% increased Movement Speed', '+20 to maximum Life'))).aviso === 'larga');
  conferir('em português', (await v('Classe do Item: Botas\nRaridade: Raro\nX\nY\n--------\nNível do Item: 81\n--------\n+12 de Vida máxima')).aviso !== undefined);
  conferir('raro sem preços ainda responde', (await D.olhar(item('Boots', 'Rare', 'X', 'Y', '+20 to maximum Life'), null)).aviso === 'larga'); conferir('texto qualquer é ignorado', await D.olhar('minha senha', P) === null);
  const ps = readFileSync(new URL('../scripts/janelinha.ps1', import.meta.url), 'utf8'); conferir('a janelinha não aperta tecla nem lê memória', !/SendInput|SendKeys|keybd_event|mouse_event|ReadProcessMemory|OpenProcess|CopyFromScreen|SetWindowsHook/.test(ps)); conferir('só lê a cópia com o jogo na frente', ps.indexOf('if (!JogoNaFrente()) return') > 0 && ps.indexOf('if (!JogoNaFrente()) return') < ps.indexOf('Clipboard.GetText'));
} finally { rmSync(jogo, { recursive: true, force: true }); }
console.log(`${ok} ok, ${falhas} falhas`); process.exit(falhas ? 1 : 0);
