// "Melhorar a build atual" em partes paralelas: juntar as opções do máximo poder tem de dar o mesmo que calcular em sequência.
// Uso: node testes/testar-partes.mjs
import { juntarApice, vagas } from '../scripts/partes.mjs';
let ok = 0, falhas = 0;
const teste = (nome, certo) => { if (certo) ok++; else { falhas++; console.log('FALHA', nome); } };
const r = (id, valor, s = {}, extra = {}) => ({ amarras: [], sonho: {}, opcoes: [{ id, valor }], sinais: { temSolta: true, naArma: true, fora: true, todas: false, assina: id, ...s }, ...extra });
const ids = x => x.opcoes.map(o => o.id).join();
const tudo = () => ({ livre: r('livre', 5), solta: r('solta', 4), puro: r('puro', 7), soltaPuro: r('soltaPuro', 3), arma: r('arma', 6) });

teste('a mais forte vem primeiro', ids(juntarApice(tudo())) === 'puro,arma,livre,solta,soltaPuro');
teste('sem peça que segura atributo, não há opção solta', ids(juntarApice(Object.fromEntries(Object.entries(tudo()).map(([k, x]) => [k, { ...x, sinais: { ...x.sinais, temSolta: false } }])))) === 'puro,arma,livre');
teste('livre sem atributo na arma dispensa a pura', ids(juntarApice({ ...tudo(), livre: r('livre', 5, { naArma: false }) })) === 'arma,livre,solta,soltaPuro');
teste('livre sem atributo fora da arma dispensa a só na arma', ids(juntarApice({ ...tudo(), livre: r('livre', 5, { fora: false }) })) === 'puro,livre,solta,soltaPuro');
teste('livre que já soltou tudo dispensa a solta', ids(juntarApice({ ...tudo(), livre: r('livre', 5, { todas: true }) })) === 'puro,arma,livre,soltaPuro');
teste('solta sem atributo na arma dispensa a solta pura', ids(juntarApice({ ...tudo(), solta: r('solta', 4, { naArma: false }) })) === 'puro,arma,livre,solta');
teste('opção repetida aparece uma vez', ids(juntarApice({ ...tudo(), arma: r('arma', 6, { assina: 'livre' }) })) === 'puro,livre,solta,soltaPuro');
const nf = juntarApice({ ...tudo(), livre: r('livre', 0, { naArma: false }, { opcoes: [], naoFecha: ['livre'] }) });
teste('opção que não fecha é avisada e não dispensa as outras', nf.naoFecha.join() === 'livre' && ids(nf) === 'puro,arma,solta,soltaPuro');
teste('parte que falhou não derruba o resto', ids(juntarApice({ ...tudo(), puro: null })) === 'arma,livre,solta,soltaPuro');
teste('sem nenhuma parte não inventa', juntarApice({}) === null);
teste('os sinais internos não vão para o app', !('sinais' in juntarApice(tudo())));
teste('vagas é um número', Number.isFinite(vagas()));
console.log(`${ok} ok, ${falhas} falhas`);
process.exit(falhas ? 1 : 0);
