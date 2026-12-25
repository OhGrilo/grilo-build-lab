// O botão "Melhorar" roda até o fim? A v0.3.3 saiu com ele quebrado em toda classe: chamavam X.acertar(true), e a função passou a esperar
// o número de um atributo (1, 2 ou 3), uma tabela ou nada. Este teste lê as chamadas e acusa qualquer valor que ela não aceita.
// Uso: node testes/testar-melhorar.js
'use strict';
const fs = require('fs'), path = require('path'), POB = path.join(__dirname, '..', 'pob');
let ok = 0; const falhas = [];
for (const f of fs.readdirSync(POB).filter(f => /^grilo-.*\.lua$/.test(f))) {
  fs.readFileSync(path.join(POB, f), 'utf8').split(/\r?\n/).forEach((l, i) => {
    for (const m of l.replace(/--.*$/, '').matchAll(/(?:X\.acertar|acertarAtributos)\(([^()]*)\)/g)) {
      if (/^\s*(true|false|["'].*)\s*$/.test(m[1])) falhas.push(`${f}:${i + 1} chama com ${m[1]}`); else ok++;
    }
  });
}
for (const f of falhas) console.log('FALHOU:', f);
console.log(`${ok} ok, ${falhas.length} falhas`);
process.exit(falhas.length || ok < 5 ? 1 : 0);
