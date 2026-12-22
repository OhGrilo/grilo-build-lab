# Grilo Build Lab 0.3

Planejador de builds de Path of Exile 2. Escolha classe, ascensão, arma e habilidade. O app entrega a build do nível 1 ao 90: árvore desenhada, gemas e suportes, ascensão, itens (inclusive únicos que combinam) e set secundário, se compensar.

## Como abrir

- **Recomendado:** dois cliques em `Abrir Grilo Build Lab.cmd`. Ele abre `http://127.0.0.1:5173`, com as builds de todas as armas e o cálculo de qualquer habilidade na hora. O pacote .zip dos Releases traz o Node.js e o LuaJIT em `runtime/`; quem clonou pelo Git usa os instalados.
- **Só consulta:** dois cliques em `GriloBuildLab.html`. Sem o servidor, só aparece a melhor build de cada ascensão.

## O que tem nesta versão

- **Dados reais do PoE2DB** (patch 1.0.0C): árvore completa (5.179 nós, com conexões e trocas por classe) e 33 gemas da build.
- **Rota calculada na árvore:** caminho mais curto até cada passiva, sem passar pelo início de outra classe.
- **Verificador de conflitos:** confere cada suporte contra a habilidade (tipo, tags, elemento), categoria repetida, nível das gemas, Espírito, atributos e ascensão (máx. 8 pontos).
- **Arma e habilidade à escolha:** 13 tipos de arma em cada ascensão. A melhor habilidade de cada arma já vem calculada; as outras são calculadas ao clicar em "Montar esta build" (5 a 8 minutos) e ficam guardadas.
- **Começo claro:** o app abre no nível 1 e mostra o próximo ponto, as gemas e os itens daquele momento. "Ver o endgame" mostra a build pronta.
- **Interações testadas em cada build:**
  - Cerca de 300 itens únicos, um a um e depois combinados (até 4).
  - Passivas de qualquer lugar da árvore pela unção do amuleto.
  - Joias únicas no encaixe mais próximo.
  - Segundo conjunto de armas, com pontos de conjunto próprios. Só é sugerido se render 10% a mais em área.
- **Pontos e Espírito das missões:** nível − 1 + 2 pontos por missão (12 missões nos Atos 1–6 = 24, mais 1 do Olroth's Boon na Expedição; 124 no nível 100). Espírito: +30 no Ato 1, +30 no Ato 3, +40 no Ato 5, +10 na Expedição. Escolha o último ato concluído em "Mais opções"; a aba Agora lista as missões do próximo ato. Dados em `dados/missoes.js` (PoE2DB).
- **Três caminhos na entrada:**
  - **Começar do zero:** classe, ascensão, arma e habilidade à escolha, com a build desde o nível 1. Não usa o personagem lido.
  - **Mudar minha build:** cole o link do poe.ninja. A classe fica travada; ascensão, arma e habilidade são livres. O app responde se vale a pena, comparando hoje, a mudança e só melhorar a atual.
  - **Melhorar a build atual:** cole o link ou o código do Path of Building. Classe e ascensão não mudam. O cálculo troca primeiro itens e joias; suportes e passivas aparecem à parte, como opcionais. Se o conjunto II estiver vazio, o app também mede uma arma para ele.
  - Os dois campos aceitam qualquer um: personagem do poe.ninja, build do pobb.in, poe.ninja, maxroll ou poe2db, e o código exportado pelo Path of Building. Só esses sites são abertos (`SITES_POB`, no `scripts/ninja.mjs`).
- **Pergunta ao escolher outra arma:** trocar de vez, usar como secundária para limpar mapas ou como secundária para preparar o chefe. O app responde na hora o que a build perde (habilidades, passivas e o que está no conjunto II) e depois mede as habilidades da arma nova na árvore da pessoa.
- **Joias:** mede cada atributo possível de joia rara na build e monta a melhor combinação de três (`pob/grilo-joias.lua`). Joias únicas, de raio ou com efeito que o cálculo não entende ficam como estão.
- **O que muda no funcionamento:** compara as peças de antes e depois e lista as mecânicas reforçadas, novas e perdidas (`motor/mecanicas.js`).
- **Como esta build funciona:** com um personagem lido, o app mostra o papel de cada habilidade (quem mata, quem congela, quem extrai Impale). A principal é a que mais causa dano, não a que o poe.ninja marca. Ao melhorar, ficam os pontos e suportes que sustentam o mecanismo (projéteis extras, Wither, Impale, emboscada). O dano de Impale é uma estimativa do app (`IMPALE`, no `pob/grilo-otimizar.lua`), porque o Path of Building não calcula; a cópia em `pob/` teve `CalcOffence.lua`, `ModParser.lua` e `ModCache.lua` ajustados para isso.
- **Buscar no mercado:** cada item sugerido tem valor, moeda (Divine, Exalted ou Chaos) e o botão Buscar, que abre o mercado oficial com item, atributos, nível e preço máximo preenchidos. Nos raros, a busca pede todos os atributos mostrados, com até 10% a menos; o link "menos exigência" aceita até 30% a menos e a falta de um. O botão Buscar traz só anúncios na moeda escolhida; o link "Veio vazio?" aceita qualquer moeda até o mesmo valor, pela cotação do poe.ninja. A busca abre no navegador padrão do computador (o servidor só aceita links de busca do mercado oficial). Armas de ataque são buscadas pelo dano por segundo e pelos níveis em habilidades, com o mínimo que supera a arma atual (`armaBusca`). O app não lê o mercado nem compra nada. O cálculo sugere únicos de até 10 Divines cada (`porItem`, no `scripts/servidor.mjs`); os mais caros aparecem à parte.
- **Custo-benefício e alto investimento:** em "Melhorar a build atual", um botão lê a build inteira e monta dois planos de itens (`pob/grilo-planos.lua`), lado a lado com a peça de hoje. O dano vem primeiro; depois resistências e vida efetiva. Custo-benefício usa únicos de até 3 Div e raras com poucos atributos; alto investimento não tem teto. Linhas que trabalham com pontos da árvore ou da ascensão ficam (`ligadas`, em `motor/mecanicas.js`), e peça única presa à árvore não sai. Joias, passivas e suportes são medidos com o plano de custo-benefício.
- **O que a sua árvore acumula:** soma os pontos da árvore (`Mecanicas.acumula` e `lerFamilia`, em `pob/grilo-procurar.lua`). Defesa que a árvore não aproveita não entra nas sugestões, e o app testa a melhor base de cada tipo que ela fortalece, não só a base atual. Vale nas três abas: em "Mudar minha build", conta a árvore nova; em "Começar do zero", a do guia.
- **Atributos que seguram a build:** a leitura do personagem mede quanto de Força, Destreza e Inteligência a build exige, quanto tem e quanto cada peça dá (`atributosDasPecas`, em `pob/grilo-mudar.lua`). O app avisa quais trocas desligariam a arma, com destaque para o Giant's Blood, que triplica a exigência. A busca pede o atributo mínimo e limita o que a base da arma pode exigir (`marcarAtributos`, em `app/app.js`).
- **Máximo poder:** os dois planos acima trocam uma peça de cada vez e por isso nunca soltam a peça que segura os atributos. `pob/grilo-apice.lua` troca o conjunto inteiro, repõe o atributo que falta onde custa menos (pontos da árvore, runas, linhas das raras), compara os jeitos (com ou sem a peça que segura, arma de puro dano ou com atributo) e dá a ordem de troca em que nada desliga. Roda ao lado do cálculo principal (`caminhoApice`, em `scripts/servidor.mjs`).
- **Achou uma peça?:** cole o texto de um item (em inglês, do jogo ou do mercado) e o app mede na sua build de hoje, em cada espaço onde ele cabe (`M.peca`, em `pob/grilo-mudar.lua`). Avisa se faltar resistência, atributo ou Espírito e se quebrar uma ligação com a árvore.
- **O que o cálculo não mede:** em "Como esta build funciona", a lista de linhas de itens, joias, ascensão e árvore que o Path of Building não entende.
- **Quero trocar esta peça:** em "Melhorar a build atual", cada peça mantida tem esse botão (`pob/grilo-procurar.lua`). O cálculo parte da build como ela está e acha a menor lista de atributos que supera a peça, sem perder resistência, atributos, Espírito nem o que sustenta a build (roubo de vida ou mana, níveis de habilidade, velocidade de movimento). Se nenhuma rara supera, a busca pede as mesmas linhas com valores iguais ou melhores. Item único tem busca por uma versão com valores melhores, que mantém as interações.
- **Compras com prioridade:** se a peça essencial (arma) não cabe no saldo, o app manda guardar em vez de gastar com peças menores.

## Atualizar a cada patch

```
node scripts/atualizar-arvore.mjs
node scripts/atualizar-gemas.mjs
node testes/testar.js
node scripts/gerar-mercado.mjs
```

O primeiro baixa a árvore, o segundo baixa as gemas citadas nos guias, e o terceiro confere que tudo continua válido. Se um teste falhar depois de um patch, algo mudou no jogo e o guia precisa de revisão.

## Regra para novos guias

Alternativas (conjuntos de armas, outro tipo de arma, regiões da árvore de outra classe) não são regra: cada guia testa as que forem viáveis para a build em `conjuntosArmas`, e o app só sugere a que ficar melhor no endgame.

Missões, pontos e Espírito: `dados/missoes.js` (conferido no PoE2DB). Pontos de conjunto = pontos de missão que sobram da árvore principal.

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `dados/` | Árvore e gemas geradas pelos scripts (não editar à mão) |
| `guias/` | Um arquivo por build: fases, gemas, passivas, combos, itens, interações |
| `motor/` | Cálculo de rota (`rota.js`) e verificador (`conflitos.js`) |
| `app/` | Interface (`app.js`) e estilo (`estilo.css`) |
| `scripts/` | Atualizadores e servidor local |
| `testes/` | Testes automáticos do motor |

## Fonte e licença

Dados do PoE2DB (https://poe2db.tw), conteúdo sob CC BY-NC-SA 3.0. Dados do jogo © Grinding Gear Games. Uso comercial ou com anúncios exige autorização.

## Otimizador (guias calculados para todas as ascensões)

Os guias marcados como **calculado** são feitos pelo Path of Building PoE2 (licença MIT), rodando sem janela.

1. **Etapa A** (vale para todas as classes): toda habilidade de dano do jogo é testada com cada arma que ela aceita, com os 3 melhores suportes.
   - Arquivo: `otimizador/etapaA.json`.
2. **Por ascensão:**
   - Triagem: as melhores habilidades da Etapa A são recalculadas com todos os nós da ascensão.
   - As 4 melhores passam pela otimização completa: ascensão (8 pontos), árvore inteira (inclusive regiões de outras classes) e 5 suportes.
   - Na árvore vencedora as outras habilidades são testadas de novo. Se uma ganhar, a otimização é refeita com ela.
3. **Fases do nível 1 ao 90:** a árvore de cada fase é o começo da ordem calculada. A habilidade de cada fase é a melhor já liberada naquele nível, com os soquetes e suportes que existem nele.
4. **Alternativas:**
   - Habilidades de área na árvore final.
   - Segundo conjunto de armas, sugerido só se render 10% a mais.
   - Suporte de linhagem, como melhoria cara.

Comandos (a partir desta pasta):

- `python3 scripts/pob-converter.py pob`: adapta a cópia do Path of Building ao LuaJIT comum. Rode de novo a cada atualização dele.
- `cd pob && luajit grilo-otimizar.lua etapaA ../otimizador/etapaA.json`: roda a Etapa A (cerca de 30 min).
- `cd pob && luajit grilo-otimizar.lua gemas ../otimizador/gemas-pob.json`: exporta os dados de todas as gemas.
- `node otimizador/rodar-armas.js --paralelo=9`: calcula as 13 armas nas 26 ascensões com nós próprios (338 builds) e remonta os guias.
   - Cada processo usa cerca de 650 MB de memória: diminua o número se faltar.
   - Use `--refazer` para recalcular o que já existe.
- `cd pob && luajit grilo-otimizar.lua escolha <classe> <ascensão> ../otimizador/etapaA.json <saida.json> <arma> <gema|*>`: calcula uma só.
- `node testes/testar-escolhas.js`: confere todas as builds por arma.
- `node otimizador/rodar-todos.js`: versão antiga, só a melhor build de cada ascensão.
- `cd pob && luajit grilo-otimizar.lua gratis ../otimizador/nos-gratis.json`: lista os nós de ascensão que não gastam ponto.
- `node otimizador/montar-guias.js`: só remonta os guias a partir de `otimizador/escolhas/`.

Regras do dano principal (para não premiar o que não funciona no jogo):

- Fica de fora habilidade de item único (Requiem, Candlemaker's Incinerate, Fangs of Agnar...).
- Fica de fora dano que depende de cadáver (Detonate Dead, Decompose, Volatile Dead): contra chefe não há cadáver.
- Fica de fora habilidade "Conditional", que só sai depois de juntar Glory, Combo ou cargas (Hammer of the Gods...).
- Habilidade de ascensão só entra na ascensão que a concede. Habilidade de arma base (cajado, varinha, lança) entra, e o guia diz de qual arma vem.
- O dano usado é o número combinado do próprio Path of Building (CombinedDPS), que trata canalização e cargas.
- Cada suporte fica em uma só habilidade por fase, com prioridade para a principal.
- Cada build tem no máximo 45 minutos de cálculo; se passar, ela é encerrada e aparece como falha no relatório.

Equilíbrio entre dano e defesa:

- Toda escolha (habilidade, suportes, cada nó da árvore) usa uma nota que soma dano e vida efetiva (TotalEHP do Path of Building).
- A vida efetiva tem meta de 25 mil no nível 90. A meta diminui nos níveis mais baixos.
- Abaixo da meta, cada perda de defesa pesa o dobro. Acima dela, dano e defesa contam quase igual.
- Os parâmetros ficam em `META_EHP`, `PESO_EHP` e `PESO_FALTA`, no `grilo-otimizar.lua`.

Ligações da árvore (`pob/grilo-ligar.lua`):

- Cada ponto da árvore e da ascensão é lido e ganha um papel: cria um estado (Shock, Blind, Rage, cargas, armadura quebrada...) ou rende com ele.
- Um estado só conta se a build o cria de verdade: pela habilidade, por um suporte ou por um ponto. Se precisa de outra habilidade, o guia avisa.
- Quem cria e quem aproveita são testados juntos, como pacote. Depois a árvore é revista: a ascensão é refeita com a árvore pronta e os pontos mais fracos são trocados.
- Mana, escudo, evasão, armadura e atributos que viram outra coisa também são ligações.
- Pontos de ascensão com opções (como Lucid Dreaming) têm cada opção testada; o guia diz qual escolher.
- Linhas que o Path of Building ignora são estimadas na tabela `TRADUZ`.
- A aba Árvore mostra "Como a árvore se liga", com o botão "Ver na árvore".

Vida 1 (Chaos Inoculation):

- Cada build é calculada por dois caminhos: com vida e com 1 de vida. O de vida 1 só é recomendado se ganhar em dano e em defesa, com folga de 0,3 na nota; a aba "Como foi calculado" mostra o outro.
- No caminho de 1 de vida, todo o equipamento vira de escudo de energia e a árvore parte do Chaos Inoculation. O ponto é o último da ordem, porque na campanha ainda se joga com vida.
- Habilidade que custa vida não sai com 1 de vida. Na Blood Mage, que paga tudo com vida, só entram nesse caminho habilidades com custo zero na própria gema: Reap (cajado Reaping Staff), Dagger Stab (adaga), Sword Slash (espada) e outras que vêm da arma.
- Em "Mudar minha build", o servidor roda os dois caminhos ao mesmo tempo. Quem já tem Chaos Inoculation continua com ele, a não ser que a habilidade nova não possa ser paga.

Limites:

- Os itens são modelos: arma rara comum e armaduras raras com vida, resistências fechadas e defesa do tipo da classe (valor fixo e aumento percentual).
- O dano é calculado contra chefe.
- Buffs que o Path of Building não mede, como os Heralds, entram por regra e ficam marcados para conferir no jogo.
- O nível de liberação dos suportes vem do tier (1, 16, 33, 45 e 55, conforme o PoE2DB). Suportes sem tier ficam de fora, porque a origem deles não é conhecida.
- A unção do amuleto existe no jogo, mas os dados da árvore 1.0 não trazem a receita: confirme no jogo.
- O ganho de um item único que depende da situação de luta pode não aparecer no número.
- O dano de lacaios mostrado é de um lacaio só.
- Nos dados da árvore 1.0 a Abyssal Lich não tem nós próprios; o guia dela usa os nós da Lich e avisa isso.

## Conferência com o poe.ninja

O cálculo usa o mesmo Path of Building que o poe.ninja. Em 18/12/2026, a build de exemplo do Duelista (Master at Arms, nível 95, com os mesmos itens, árvore e gemas) deu os mesmos números nos 112 campos, sem nenhuma diferença.

Para repetir com qualquer personagem:
1. Baixe o código PoB do personagem em `https://poe.ninja/poe2/pob/raw/profile/code/<conta>/<liga>/<personagem>`.
2. Decodifique o código em XML (base64 e depois zlib).
3. Rode `luajit conferir-ninja.lua <build.xml> < /dev/null` dentro de `pob/`.

## Mudar a build de um personagem

- `scripts/ninja.mjs` valida o link ou código, baixa a build e os preços. `pob/grilo-mudar.lua` calcula a mudança.
- A habilidade igual mantém os pontos, suportes e joias cujo efeito o Path of Building não mede. A árvore só é refeita do zero com outra habilidade, e só se render bem mais.
- Antes e depois usam a mesma régua: chefe, parado e levando golpes.
- O app só fala com o poe.ninja e, se você colar link de lá, com pobb.in, maxroll e poe2db. O personagem lido fica em `otimizador/pers/`, neste computador, e não é servido pelo app. Apague a pasta para esquecer tudo.

## Segurança do servidor

- Só atende o próprio computador (`127.0.0.1`) e só entrega os arquivos do app.
- Pedidos vindos de outro site são recusados.
- Classe, ascensão, arma e habilidade precisam estar na lista de opções válidas.
- No máximo 2 cálculos ao mesmo tempo, 10 na fila e 10 minutos cada.
- Para publicar na internet ainda faltam HTTPS, limite de uso por pessoa e um serviço próprio para a fila de cálculos.
