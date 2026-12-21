// Testes do catálogo de etiquetas (o que cada peça precisa, dá e aumenta). Uso: node testes/testar-etiquetas.js
// Cada teste é uma interação que existe no jogo. Se o catálogo não a encontra sozinho, o teste falha.
const path = require('path');
const C = require(path.join(__dirname, '..', 'dados', 'etiquetas.json'));

let falhas = 0, ok = 0;
const teste = (nome, cond, extra) => { if (cond) ok++; else { falhas++; console.log('FALHOU:', nome, extra || ''); } };

const pecas = n => C.pecas.filter(p => p.nome === n);
const peca = (n, tipo) => pecas(n).find(p => !tipo || p.tipo === tipo);
const tudo = (p, campo) => p ? [...new Set(p.linhas.flatMap(l => l[campo]))] : [];
const precisa = (n, e, tipo) => tudo(peca(n, tipo), 'precisa').includes(e);
const da = (n, e, tipo) => tudo(peca(n, tipo), 'da').includes(e);
const aumenta = (n, s, tipo) => tudo(peca(n, tipo), 'aumenta').includes(s);
const quemDa = e => (C.quemDa[e] || []).map(i => C.pecas[i].nome);
const quemPrecisa = e => (C.quemPrecisa[e] || []).map(i => C.pecas[i].nome);
const mostra = (n, tipo) => { const p = peca(n, tipo); return p ? JSON.stringify(p.linhas.map(l => ({ p: l.precisa, d: l.da }))) : '(peça não está no catálogo)'; };

// 1. Eviscerate gasta cargas de frenesi e desmembra quem mata.
teste('Eviscerate precisa de carga de frenesi', precisa('Eviscerate', 'carga:frenesi', 'gema'), mostra('Eviscerate', 'gema'));
teste('Eviscerate gasta carga de frenesi', da('Eviscerate', 'gasta:frenesi', 'gema'), mostra('Eviscerate', 'gema'));
teste('Eviscerate desmembra', da('Eviscerate', 'acao:desmembrar', 'gema'), mostra('Eviscerate', 'gema'));

// 2. Frenzied Slicing dá carga de frenesi quando desmembra: com o Eviscerate, um alimenta o outro.
teste('Frenzied Slicing precisa desmembrar', precisa('Frenzied Slicing', 'acao:desmembrar', 'suporte'), mostra('Frenzied Slicing', 'suporte'));
teste('Frenzied Slicing dá carga de frenesi', da('Frenzied Slicing', 'carga:frenesi', 'suporte'), mostra('Frenzied Slicing', 'suporte'));
teste('mapa: quem dá frenesi inclui Frenzied Slicing', quemDa('carga:frenesi').includes('Frenzied Slicing'));
teste('mapa: quem desmembra inclui Eviscerate', quemDa('acao:desmembrar').includes('Eviscerate'));

// 3. Ponto da árvore "se gastou carga de frenesi" liga com quem gasta.
teste('ponto "Damage if Consumed Frenzy Charge" precisa gastar frenesi', precisa('Damage if Consumed Frenzy Charge', 'gasta:frenesi', 'no'), mostra('Damage if Consumed Frenzy Charge', 'no'));
teste('mapa: quem gasta frenesi inclui Eviscerate', quemDa('gasta:frenesi').includes('Eviscerate'));
teste('mapa: quem precisa gastar frenesi inclui o ponto', quemPrecisa('gasta:frenesi').includes('Damage if Consumed Frenzy Charge'));

// 4. Outras fontes de frenesi com condição própria.
teste('Blood Rage precisa de Rage', precisa('Blood Rage', 'eu:rage', 'gema'), mostra('Blood Rage', 'gema'));
teste('Blood Rage dá frenesi', da('Blood Rage', 'carga:frenesi', 'gema'), mostra('Blood Rage', 'gema'));
teste('Combat Frenzy precisa congelar', precisa('Combat Frenzy', 'inimigo:congelado', 'gema'), mostra('Combat Frenzy', 'gema'));
teste('Combat Frenzy dá frenesi', da('Combat Frenzy', 'carga:frenesi', 'gema'), mostra('Combat Frenzy', 'gema'));

// 5. Giant's Blood: keystone que triplica o requisito de atributo das armas.
teste("Giant's Blood aumenta requisito de atributo das armas", aumenta("Giant's Blood", 'GlobalWeaponAttributeRequirements', 'no'), mostra("Giant's Blood", 'no'));
teste("Giant's Blood dá a keystone", da("Giant's Blood", "keystone:Giant's Blood", 'no'), mostra("Giant's Blood", 'no'));

// 6. Stealth: Shroud e Eclipse dão; pontos "em Stealth" precisam.
teste('Shroud dá Stealth', da('Shroud', 'eu:stealth', 'gema'), mostra('Shroud', 'gema'));
teste('Eclipse dá Stealth', da('Eclipse', 'eu:stealth', 'gema'), mostra('Eclipse', 'gema'));
teste('Eclipse precisa de Darkness', precisa('Eclipse', 'eu:darkness', 'gema'), mostra('Eclipse', 'gema'));
teste('mapa: algum ponto da árvore precisa de Stealth', (C.quemPrecisa['eu:stealth'] || []).some(i => C.pecas[i].tipo === 'no'));

// 7. Congelar: alguma gema congela e algum ponto da árvore aproveita.
teste('mapa: alguma gema congela', (C.quemDa['inimigo:congelado'] || []).some(i => ['gema', 'suporte'].includes(C.pecas[i].tipo)));
teste('mapa: algum ponto precisa de inimigo congelado', (C.quemPrecisa['inimigo:congelado'] || []).some(i => C.pecas[i].tipo === 'no'));

// 8. O contrário: coisas que NÃO podem aparecer ("não pode ganhar", "gasta" não é "dá").
teste('Eviscerate não dá carga de frenesi', !da('Eviscerate', 'carga:frenesi', 'gema'), mostra('Eviscerate', 'gema'));
teste('Ferocity não dá carga de frenesi', !da('Ferocity', 'carga:frenesi', 'suporte'), mostra('Ferocity', 'suporte'));
teste('Ferocity gasta carga de frenesi', da('Ferocity', 'gasta:frenesi', 'suporte'), mostra('Ferocity', 'suporte'));
teste('Quench não dá carga de frenesi', !da('Quench', 'carga:frenesi', 'suporte'), mostra('Quench', 'suporte'));
teste('"Cannot gain Stealth" não dá Stealth', !da('Cannot gain Stealth if Stealth has broken Recently', 'eu:stealth', 'atributo'));
teste('"Cannot be Frozen" não precisa nem dá congelado', C.pecas.filter(p => /^Cannot be Frozen$/i.test(p.nome)).every(p => !tudo(p, 'precisa').includes('inimigo:congelado') && !tudo(p, 'da').includes('inimigo:congelado')));

// 9. Frases de carga que só servem para quem já tem ou gasta.
const linhaDe = (n, trecho) => C.pecas.filter(p => p.nome === n).flatMap(p => p.linhas).find(l => l.texto.includes(trecho)) || { precisa: [], da: [] };
teste("Lunaris' Despair precisa gastar frenesi", precisa("Lunaris' Despair", 'gasta:frenesi', 'no'), mostra("Lunaris' Despair", 'no'));
teste('Fervour (+1 máximo de frenesi) precisa de carga de frenesi', precisa('Fervour', 'carga:frenesi', 'no'), mostra('Fervour', 'no'));
teste('Short Temper precisa gastar frenesi', precisa('Short Temper', 'gasta:frenesi', 'no'), mostra('Short Temper', 'no'));
const res = linhaDe('Resonance', 'Gain Frenzy Charges instead of Endurance');
teste('Resonance: frenesi no lugar de resistência precisa de fonte de resistência e dá frenesi', res.precisa.includes('carga:resistencia') && res.da.includes('carga:frenesi') && !res.da.includes('carga:resistencia'), JSON.stringify(res));

// 10. Cobertura: tudo o que não foi entendido está listado, nada some calado.
const linhas = C.pecas.reduce((t, p) => t + p.linhas.length, 0);
const semNada = C.pecas.reduce((t, p) => t + p.linhas.filter(l => !l.precisa.length && !l.da.length && !l.aumenta.length).length, 0);
teste('lista de não entendidas bate com as linhas sem etiqueta', C.naoEntendidas.length === semNada, `${C.naoEntendidas.length} na lista, ${semNada} sem etiqueta`);
teste('tem árvore, ascensão, gemas, suportes e únicos', ['no', 'ascensao', 'gema', 'suporte', 'unico'].every(t => C.pecas.some(p => p.tipo === t)));

console.log(`${ok} ok, ${falhas} falhas. Peças: ${C.pecas.length}, linhas: ${linhas}, sem etiqueta: ${semNada}.`);
process.exit(falhas ? 1 : 0);
