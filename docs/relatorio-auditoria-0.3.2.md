# Auditoria da versão 0.3.2: o que foi encontrado e corrigido

24/12/2026. Dados do jogo 1.0.0C. **Os resultados novos entraram na versão 0.3.3**, com autorização do dono, depois da auditoria. A busca no mercado não mudou, os resultados originais estão guardados e o motor continua sendo o Path of Building (PoB). Dano e defesa são estimativas dele: nenhuma build foi testada dentro do jogo.

## Em resumo

| O que a auditoria apontou | Situação |
|---|---|
| Builds com atributo faltando | Corrigido. Nenhuma das 397 novas pede mais atributo do que tem |
| Endgame podia misturar resultados de épocas diferentes | Corrigido. Só abre se motor, patch e arquivos forem os mesmos do cálculo |
| Efeitos que valem só às vezes | Corrigidos os que não tinham fonte. Duas suposições foram medidas e esperam decisão |
| Habilidades muito repetidas | Conferidas e mantidas como aviso, não como erro |
| Joias e únicos | Não mexi: faz parte da etapa do mercado e do piloto. Continua pendente |

As 390 builds automáticas, as 7 de habilidade escolhida e o endgame das 26 ascensões foram recalculados. A versão 0.3.2 mostra os números antigos; a 0.3.3, os novos.

## 1. Atributos

Rodei o script da auditoria nos arquivos publicados e nos novos:

| Medida | 0.3.2 publicada | Recálculo |
|---|---:|---:|
| Builds conferidas | 390 | 390 |
| Avisam que falta atributo | 11 | 0 |
| Conta final diferente do que foi gravado | 318 | 0 |
| Dizem que não falta, mas falta | 285 | 0 |

A auditoria fala em 296 e 289 nas duas últimas linhas. O mesmo script, nos arquivos exatos da versão publicada, me dá 318 e 285. Não achei a origem da diferença. A conclusão não muda.

**Causa.** O PQP conferia os atributos antes de ligar maldições e efeitos de Espírito, e ligava essas gemas sempre no nível 20. Elas pedem atributo, e ninguém conferia de novo. No exemplo da auditoria (Knight de arco), a build tinha 32 de Inteligência e precisava de 157.

**Correção.**
- A conta é refeita com a build fechada: arma, gemas, suportes, maldição, efeitos e o segundo conjunto de armas.
- Cada gema de efeito usa o maior nível que os atributos permitem.
- Se ainda falta, o PQP tenta, nesta ordem: distribuir os pontos de atributo, pôr atributo nas peças, pôr runa de atributo.
- Build com requisito em aberto não ganha de uma que fecha.

**Custo.** Parte da defesa e do dano antigos vinha de efeitos que o personagem não conseguiria usar. Exemplo: Blood Mage de duas espadas. A versão antiga daria mais dano, mas ficam faltando 5 de atributo mesmo depois de todas as tentativas, então ela não entra.

## 2. Validade do Endgame

Antes, o app comparava só a data, por dia. Agora cada lote grava um registro com o patch, o motor, as regras e uma impressão digital de cada arquivo usado. O Endgame de uma ascensão fica fechado, com o motivo na tela, se:

- faltar um arquivo ou ele estiver corrompido;
- alguma build por arma tiver sido recalculada depois, mesmo no mesmo dia;
- o patch, o motor ou as regras tiverem mudado;
- o cálculo tiver parado no meio;
- a build pedir mais atributo ou Espírito do que tem.

São 32 verificações em `testes/testar-validade.js`. Servidor, guias e tela usam o mesmo controle.

## 3. Erros de conta encontrados no caminho

| Erro | Tamanho | Teste que impede a volta |
|---|---|---|
| Efeito ligado sem fonte real na build | 34 casos nos resultados antigos | `testar-fontes.js` |
| Congelar creditado onde o jogo proíbe (Glacial Cascade nunca congela; Elemental Focus impede congelar e deixar lento) | 10 vencedoras, até 27% de dano a mais | `testar-fontes.js` |
| Bônus de veneno "em alvo não envenenado" ligado o tempo todo | 26 builds; dano 20% e 22% menor nas duas medidas isoladamente | `testar-arvore.js` |
| Armas de magia com atributo que não existe mais | Varinha e cajado estavam subestimados | `testar-modelo.js` |
| Peças de topo impossíveis no endgame | Dano de topo de 23% a 31% maior do que devia em três casos | `testar-modelo.js` |
| Build sem o ponto que libera a peça | 26 apontamentos, 3 vencedoras | `testar-pacotes.js` |
| Atalho da árvore que o jogo já corrigiu | 4 resultados | `testar-arvore.js` |
| Peça de prêmio sugerida na campanha, e que mudava a cada cálculo | Só peças da campanha; o dano final não mudava | `testar-modelo.js` |

As armas de magia, as peças de topo, o ponto de regra e o atalho foram achados com a ajuda dos três especialistas. Os detalhes estão na seção 12.

## 4. Antes e depois

- **Dano:** mediana igual. Subiu mais de 2% em 137 builds e caiu mais de 2% em 129.
- **Defesa:** mediana 4% menor.
- **Habilidade principal:** mudou em 66 das 390.
- **Varinha e cajado:** medianas 48% e 43% maiores, pela correção das armas de magia.
- **Cetro:** mediana 7% menor. As outras armas ficaram entre 4% a menos e 4% a mais.

A lista das 397 está em [antes-depois.md](evidencias-auditoria/antes-depois.md).

**As quedas são reais ou a busca perdeu uma build melhor?** Peguei as 91 builds cuja nota caiu mais e medi a versão antiga no motor corrigido. A antiga ainda ganharia em 21. Em 14 delas falta atributo. As outras 7 são a versão com 1 de vida, que só vira recomendação quando ganha com folga em dano e defesa, ou empates técnicos na nota completa. Nenhuma build válida foi perdida.

## 5. Habilidades que se repetem

| Arma | Mais comum | 0.3.2 | Agora |
|---|---|---:|---:|
| Arco | Snipe | 26 de 26 | 26 de 26 |
| Cajado | Flameblast | 25 | 25 |
| Varinha | Flameblast | 24 | 25 |
| Talismã | Oil Barrage | 24 | 24 |
| Duas espadas | Skewer | 22 | 21 |
| Maça de uma mão | Rolling Slam | 20 | 22 |
| Adaga | Viper Strike | 17 | 21 |

A repetição continua depois das correções. Ela já tinha sido conferida com os números do jogo e fica como aviso. No arco, a folga da Snipe sobre a segunda colocada é pequena, 6% de dano na mediana, então trocar por gosto custa pouco. Em varinha, cajado, talismã e adaga a folga passa de 30%.

## 6. Suposições que esperam a sua decisão

O PoB trata estes bônus como sempre ativos. Não são erros de conta, mas deixam o número otimista. Mudar exige refazer tudo, cerca de 8 horas.

| Suposição | Onde aparece | Sem ela |
|---|---|---|
| "Se você não levou golpe há pouco" | 226 builds | Defesa cai 11% na mediana de 26 builds testadas, até 18% |
| "Projétil a até 2 metros do alvo" | 16 builds | Dano cai 12% na mediana de 6 builds testadas, até 13% |

As contagens são da busca desta noite, antes das últimas 66 refeitas.

## 7. Pendências e casos inconclusivos

Nada foi descartado. Ficam para investigar:

1. **Dano em 10 e 30 segundos.** O ranking ainda dá peso de 25% ao pico. É escolha de classificação, não medida.
2. **Joias.** O PQP só olha o encaixe mais perto. From Nothing, Controlled Metamorphosis e outras que pegam pontos à distância não entram.
3. **Summon Squire e Impale.** O PoB não calcula. O app avisa em vez de inventar número.
4. **First Sting no amuleto.** O PQP mostra ganho de 8% a 44% em 146 builds, contando que o veneno pega em metade dos golpes. Falta conferir no jogo quanto tempo ele fica ativo.
5. **Veneno que nem sempre pega.** O PQP considera o alvo sempre envenenado quando a chance em 2 segundos passa de 70%. Abaixo disso, considera nunca. O real fica no meio.
6. **Whirling Assault** conta como um golpe só, e a carga da **Plasma Blast** é estimada.
7. **Atributos da Genesis Tree**, bônus fixo das bases e outros cinco casos estão na seção 12.6.
8. **Chefe em movimento e mapas** não foram simulados: a referência é um chefe parado.
9. **Extraction com 1 de vida.** Seis vencedoras do endgame usam Chaos Inoculation e o suporte Extraction, que sacrifica 10% da vida a cada uso em troca de dano de caos. O PoB dá o bônus inteiro. Falta conferir no jogo se funciona com 1 de vida.

## 8. Decisões que tomei

- As armas de magia passaram a ter 4 atributos, como as físicas já tinham. O quarto é chance de crítico de magia.
- Atributos da Genesis Tree ficam fora das peças de referência, porque não os encontrei em anéis comuns.
- Refiz só as builds atingidas por cada erro, 66 no total, e não as 397 de novo.

## 9. Testes

Os 18 conjuntos passaram no resultado novo (397 builds por arma e 26 de endgame), com 0 falhas.

| Conjunto | Resultado |
|---|---|
| escolhas (todas as builds e os guias delas) | 67.776 verificações |
| atributos | 7.079 em 423 builds |
| árvore | 6.123 em 423 builds |
| fontes dos efeitos | 2.764 em 423 builds |
| ligações, busca, únicos, etiquetas, validade | 120, 93, 55, 34 e 32 |
| anúncios, habilidades, regras, tradução, partes, mercado (simulado) | 28, 19, 17, 13, 12 e 11 |
| pacotes, itens-modelo, teste geral | sem falhas |

**Na primeira rodada, o conjunto "escolhas" acusou 6 falhas em 4 builds.** A conta de dano estava certa. O guia mostrado ao jogador, não:

- **Ponto de ascensão grátis cobrado.** Em alguns caminhos da Blood Mage e da Smith of Kitava, o app somava 9 pontos, e o jogo só dá 8.
- **Caminho trocado na Ritualist.** Nas 15 armas, o passo a passo mandava pegar um ponto vizinho no lugar do Reduced Spirit, que é o do cálculo.
- **"Outro caminho" inválido.** Em 9 builds, a alternativa com ou sem Chaos Inoculation pedia atributo que o personagem não tem. Agora ela não aparece.
- **Regra velha no próprio teste.** Ele cobrava a maior nota mesmo de build com atributo faltando. Agora ignora essas.

Os três defeitos do guia estão corrigidos, e o teste passou a conferir se o guia mostra todos os pontos de ascensão.

**No app:** o servidor de teste entregou os 405 guias, todos com a aba Endgame. Na tela, abri Smith of Kitava com talismã, Gemling Legionnaire com cajado, Ritualist com arco e Blood Mage com lança, sem erro no console.

## 10. Endgame

As 26 ascensões foram recalculadas, com 2.946 candidatas medidas. Nenhuma pede mais atributo ou Espírito do que tem. Em relação às regras antigas, o dano caiu 12% na mediana e a vida efetiva subiu 6%. Dano por segundo em milhões, com os melhores itens do jogo:

| Ascensão | Regras antigas | Agora | Vida efetiva | Melhor com outra habilidade |
|---|---|---|---:|---|
| Infernalist | Flameblast, wand, 4,16 mi | Flameblast, wand, 3,67 mi | 105 mil | Bonestorm, staff, 1,53 mi |
| Blood Mage | Flameblast, staff, 5,16 mi | Flameblast, staff, 4,78 mi | 96 mil | Reap, wand, 1,30 mi |
| Lich | Flameblast, wand, 4,42 mi | Flameblast, wand, 4,07 mi | 110 mil | Bonestorm, staff, 1,26 mi |
| Deadeye | Flameblast, wand, 2,35 mi | Flameblast, wand (1 de vida), 1,68 mi | 91 mil | Explosive Spear, spear, 1,05 mi |
| Pathfinder | Flameblast, wand, 2,93 mi | Flameblast, wand, 2,50 mi | 129 mil | Viper Strike, dagger, 1,82 mi |
| Master at Arms | Flameblast, wand, 2,72 mi | Flameblast, wand (1 de vida), 1,85 mi | 129 mil | Explosive Spear, spear, 1,27 mi |
| Knight | Flameblast, wand, 1,86 mi | Flameblast, wand (1 de vida), 1,71 mi | 124 mil | Snipe, bow, 0,90 mi |
| Assassin | Flameblast, wand, 4,16 mi | Flameblast, wand, 3,03 mi | 107 mil | Viper Strike, dagger, 1,51 mi |
| Infiltrator | Flameblast, staff, 2,57 mi | Flameblast, wand, 2,25 mi | 131 mil | Bonestorm, staff, 0,87 mi |
| Titan | Flameblast, staff, 2,89 mi | Flameblast, wand, 3,67 mi | 102 mil | Sunder, mace1d, 1,66 mi |
| Warbringer | Flameblast, staff, 1,54 mi | Flameblast, wand, 2,14 mi | 100 mil | Bone Cage, staff, 1,07 mi |
| Smith of Kitava | Flameblast, wand, 2,90 mi | Flameblast, wand, 2,58 mi | 101 mil | Bone Cage, staff, 0,76 mi |
| Stormweaver | Flameblast, wand, 4,27 mi | Flameblast, staff, 2,97 mi | 126 mil | Comet, wand, 1,10 mi |
| Chronomancer | Flameblast, wand, 5,29 mi | Flameblast, wand, 3,71 mi | 138 mil | Bonestorm, wand, 1,36 mi |
| Disciple of Varashta | Flameblast, staff, 3,40 mi | Flameblast, staff, 2,80 mi | 106 mil | Bonestorm, staff, 1,38 mi |
| Amazon | Flameblast, staff, 2,18 mi | Flameblast, staff, 2,54 mi | 119 mil | Fire Trap, dagger, 1,51 mi |
| Spirit Walker | Flameblast, staff, 1,85 mi | Flameblast, wand (1 de vida), 2,35 mi | 106 mil | Fire Trap, dagger, 1,47 mi |
| Ritualist | Flameblast, wand, 3,35 mi | Flameblast, wand (1 de vida), 2,79 mi | 144 mil | Fire Trap, dagger, 2,48 mi |
| Tactician | Flameblast, staff, 1,73 mi | Flameblast, staff, 2,04 mi | 56 mil | Explosive Spear, spear, 0,81 mi |
| Witchhunter | Flameblast, wand, 2,39 mi | Flameblast, wand (1 de vida), 2,08 mi | 90 mil | Snipe, bow, 0,92 mi |
| Gemling Legionnaire | Flameblast, staff, 7,92 mi | Flameblast, staff, 11,63 mi | 107 mil | Explosive Spear, spear, 1,20 mi |
| Martial Artist | Flameblast, staff, 2,76 mi | Flameblast, staff, 2,74 mi | 95 mil | Comet, staff, 1,05 mi |
| Invoker | Flameblast, staff, 4,62 mi | Flameblast, wand, 3,56 mi | 97 mil | Comet, staff, 1,45 mi |
| Acolyte of Chayula | Viper Strike, dagger, 2,64 mi | Bonestorm, wand, 1,97 mi | 129 mil | Viper Strike, dagger, 1,91 mi |
| Oracle | Flameblast, wand, 4,49 mi | Flameblast, staff, 3,64 mi | 119 mil | Plasma Blast, crossbow, 2,12 mi |
| Shaman | Flameblast, wand, 4,07 mi | Flameblast, wand, 3,31 mi | 104 mil | Explosive Spear, spear, 1,48 mi |

**Leia estes números como teto.** Eles supõem chefe parado, carga completa e peças quase impossíveis de achar.

**Flameblast vence em 25 das 26.** Conferi antes de aceitar. Na mediana, ela tem 2,2 vezes o dano da melhor build com outra habilidade. Os motivos estão nos dados do jogo:

- cada nível de gema aumenta muito o dano dela: de 244 a 367 no nível 20, de 1.747 a 2.620 no 34;
- são 75% mais dano por estágio, até 10 estágios;
- o patch 1.0.0 tirou a recarga.

Fica como aviso, não como erro. A tabela mostra a melhor alternativa de cada ascensão.

**Os 11,63 milhões da Gemling Legionnaire também conferem.** O ponto Advanced Thaumaturgy, só dela, libera o segundo efeito de qualidade da Flameblast: 10% mais queimadura por estágio com qualidade 20. A build tem 26 de qualidade, então são 13% por estágio e 130% em 10 estágios. O suporte Searing Flame III dá mais 150%. Os dois textos foram conferidos no PoE2DB ([Flameblast](https://poe2db.tw/us/Flameblast), [Searing Flame III](https://poe2db.tw/us/Searing_Flame_III)).

**O primeiro cálculo foi cortado, por erro meu.** Um limite de 2 horas por ascensão derrubou 24 das 26. O que foi feito:

- As medidas de cada candidata estavam no registro. Das 367 partes, 295 foram aproveitadas e o resto foi calculado.
- Toda vencedora foi medida por inteiro. As 14 que já estavam no registro deram exatamente a mesma nota.
- Uma parte da Gemling Legionnaire, refeita sozinha, deu os mesmos números do cálculo inteiro.
- O endgame agora roda em partes e continua de onde parou. As candidatas que vieram do registro aparecem sem casas decimais no dano e na defesa.

## 11. Como repetir e como voltar atrás

    node docs/evidencias-auditoria/comparar.js <pasta antiga> <pasta nova>
    node docs/evidencias-auditoria/velha-no-motor-novo.js <pasta antiga> <pasta nova>
    node docs/evidencias-auditoria/concentracao.js <pasta>
    node docs/evidencias-auditoria/endgame.js <endgame antigo> <pasta nova>

Resultado novo: `recalculo/novo`. Originais: `backups/2026-12-23-antes-da-auditoria-0.3.2`, com os arquivos publicados, os que estavam em uso e as mudanças ainda não salvas. A busca antes dos últimos ajustes: `backups/2026-12-24-busca-completa-antes-dos-ajustes`. A cópia do app antes da troca: `backups/2026-12-24-app-antes-da-troca`. Essas pastas ficam só no computador do dono.

## 12. O que os três especialistas apontaram

Os especialistas são as três Skills enviadas para ajudar na conferência: Grilo Tree (árvore), Grilo Gear (itens) e Grilo Skills (habilidades). Este é o relatório completo deles.

24/12/2026. Base: PQP 0.3.2, dados do jogo 1.0.0. Nada foi publicado, o mercado não foi tocado, o motor continua sendo o Path of Building (PoB) e nenhum dos três foi instalado nem copiado para dentro do código.

### Em resumo

- Os três ajudaram: comparando com eles, apareceram **6 defeitos reais no PQP**. Os seis já têm correção; os que dão para conferir no resultado têm teste. As builds e o endgame já foram recalculados em pasta separada (`recalculo/novo`). Eles entraram na versão 0.3.3.
- Eles não substituem o motor. São bons para conferir regra e texto. Não calculam o dano da build inteira.
- Eles também têm erros próprios, listados no fim.
- O que valeu foi a ideia e a conferência. Os três derivam de um projeto com licença GPL-3.0: copiar código ou dados deles obrigaria o PQP a seguir a mesma licença. Por isso, tudo que entrou foi escrito do zero, com dados que o PQP já usava.

### 12.1. Versões dos dados

| | PQP | Especialistas |
|---|---|---|
| Árvore | PoE2DB, patch 1.0.0C, baixada em 17/12/2026 | poe2brain, patch 1.0.0, cliente 1.0.0.5, 17/12/2026 |
| Pontos | 5.179 | 5.073 (5.008 em comum) |
| Ligações entre pontos em comum | iguais | iguais |
| Níveis exigidos das gemas | 17.942 comparados com o PoB | nenhuma diferença |

São compatíveis. Diferenças que importam:

- **Texto velho no Grilo Tree em 2 pontos.** Shattering Blow (53527) e The Mhacha's Gift (4367). O PoE2DB de hoje confirma o PQP: "Melee Damage" e "up to 3 Owl Feathers".
- **14 pontos de relíquia e tatuagem** têm texto no Grilo Tree e estão em branco no PQP (ex.: 48343 Mysterious Vial, 14354 Gemrot Skull). Nenhuma build usa esses pontos.
- **13254 Steward of Kulemak** só existe no Grilo Tree.

### 12.2. Defeitos do PQP que os especialistas ajudaram a achar

| # | Defeito | Quem apontou | Prova | Correção e teste |
|---|---|---|---|---|
| 1 | **Armas de magia com atributo que não existe mais.** O modelo usava "increased Spell Damage"; na 1.0.0 varinha, cajado e foco têm "more Spell Damage". O cetro também tinha linhas inexistentes. | Gear | Tabela de atributos do próprio PoB. Mesma build com a linha antiga e com a do jogo: Stormweaver varinha +25% de dano, Infernalist cajado +39%, Knight varinha +16%. Ou seja, o PQP subestimava os conjuradores | `pob/grilo-afixos.lua`, `testes/testar-modelo.js` |
| 2 | **Anéis e amuleto de topo impossíveis no endgame.** Anéis com "+1 nível de magias" e "39% Spell Damage", que não saem em anel comum, e amuleto (Absent Amulet) com 6 atributos numa base que aceita 4. | Gear | PoE2DB não lista essas linhas em anel comum. Sem elas, o dano de topo cai 27% no Knight, 31% no Infernalist e 23% no Titan (sem pôr nada no lugar; a queda final deve ser menor). Sem os atributos a mais do amuleto, a defesa cai de 7% a 26% | Mesmo módulo e mesmo teste |
| 3 | **Build sem o ponto que libera a peça.** A Chronomancer de arco usa varinha na outra mão sem ter Arcane Archery. | Gear | 26 apontamentos em vencedoras e finalistas; 3 são vencedoras | Causa: ao soltar pontos fracos, dois ramos podiam sair juntos e derrubar o ponto de regra. Corrigido; `testes/testar-pacotes.js` |
| 4 | **Atalho da árvore que o jogo já corrigiu.** A ligação 37084–58815 (Greatsword) existe no PoB e não no jogo. | Tree | Histórico do Greatsword no PoE2DB: "Fixed a bug where Passives could skip being allocated". 4 resultados dependem do atalho. Pathfinder espada: 85.978 com ele, 77.236 sem | `pob/grilo-arvore.lua` corta a ligação na memória; `testes/testar-arvore.js` |
| 5 | **Duas regras de ascensão fora da busca.** Cajado com foco (Instruments of Power, Disciple of Varashta) e terceiro anel (Unfurled Finger, Ritualist). | Gear | Sem a peça extra no modelo, o ponto valia zero. As 16 builds da Ritualist pegavam o ponto e nenhuma vestia o anel. No cajado com foco, a busca de prova não achou ganho: Bonestorm 80.006 com o foco e 83.066 sem, porque o ponto ocupa lugar de outros | Peça incluída na busca; `testes/testar-regras.js` agora lê a árvore inteira |
| 6 | **Suporte de duas famílias.** Suportes como Alignment III pertencem a duas famílias; o PQP comparava o texto inteiro e poderia aceitar um conflito. | Skills | O PoB separa as famílias. Nenhuma das 423 builds violava a regra | Corrigido por prevenção |

Sobre os números: os percentuais dos itens 1, 2 e 4 vêm da mesma build medida duas vezes, com e sem o defeito. O resultado final sai da busca nova e pode ser diferente, porque ela escolhe outros pontos e suportes. As armas de magia passaram também a ter 4 linhas (a quarta é chance de crítico de magia), como as armas físicas já tinham: essa escolha é minha, para a comparação ser justa.

Um sétimo defeito apareceu ao testar as correções, sem ajuda deles: quando duas bases empatavam, a peça sugerida na campanha mudava a cada cálculo, e às vezes saía uma peça de prêmio que ninguém compra (Golden Obi, Golden Hoop). O dano da build pronta não mudava: nos níveis 79 e 90 as peças saíram iguais. Corrigido e testado; as builds feitas antes do ajuste serão refeitas no fim.

### 12.3. O que vale incorporar

Já incorporado, com código próprio:

1. Conferir cada linha de item contra a tabela do jogo, pelo nível e pelo limite de prefixos e sufixos.
2. Conferir se toda peça liberada por uma regra vem com o ponto da regra.
3. Conferir se cada árvore é ligada do começo ao fim, e comparar as ligações do PoB com o PoE2DB.

Vale para uma próxima etapa, com a sua aprovação:

1. **Dano em janelas de 10 e 30 segundos** (Skills). É o mesmo pedido da auditoria: separa o pico do dano que se sustenta.
2. **Teste de par** (Tree e Gear): medir A e B juntos, menos cada um sozinho. O PQP já faz isso entre suporte e árvore. Falta entre item e árvore.
3. **Joias que pegam pontos à distância** (From Nothing, Controlled Metamorphosis e outras 12 únicas). O PQP não cobre. O Grilo Tree só dá hipóteses, porque não tem as posições; o PoB tem.
4. **Limite de um suporte de linhagem de cada por personagem** (Skills). Nenhuma build repete hoje; falta o teste.

### 12.4. O que o PQP já tem

- **Rota curta na árvore.** Usei o cálculo de rota do Grilo Tree para procurar pontos desperdiçados em 390 árvores, cerca de 19 ramos por árvore. Em 381 não há nada a ganhar; em 5 dá para poupar 1 ou 2 pontos; 4 não puderam ser medidas por regras especiais ou pelo atalho do item 4. Teste de controle: 23 desvios postos de propósito, 23 acusados.
- **Requisito de atributo sem contar o bônus da própria peça.** Só 3 peças dão e pedem o mesmo atributo. Nenhuma depende do próprio bônus.
- Compatibilidade de suportes, incluindo as habilidades de lacaio, que o Grilo Skills erra.
- Giant's Blood, Arcane Archery, Lord of the Wilds, Hollow Palm e os outros pacotes de regra.
- Fonte real de cada efeito (`testes/testar-fontes.js`).

### 12.5. O que corrigir nos próprios especialistas

**Grilo Skills**
- Ignora os tipos da habilidade do lacaio. Recusa por engano Brutality, Heft e Heavy Swing em Skeletal Brute, Skeletal Sniper, Raise Zombie e Wild Protector.
- 7 gemas com peso de atributo zerado: Exsanguinate, Withering Presence, Rending Dash, Elemental Discharge, Bone Shrapnel, Accelerated Growth e Crater.
- 40 gemas marcadas como ativas que não estão no PoB nem no PoE2DB (ex.: Cast on Freeze, Conductivity, Flammability).
- "Elemental Penetration" aponta para 4 registros com o mesmo nome.
- Trata família dupla de suporte como um texto só, o mesmo defeito 6 do PQP.
- Faltam os ataques básicos Sword Slash e Dagger Stab.

**Grilo Gear**
- Aceita atributo demais no Absent Amulet: a ficha dele diz 3 prefixos e 3 sufixos, e é esse campo que a conferência lê, mas a base tira um de cada.

**Grilo Tree**
- Textos velhos em Shattering Blow e The Mhacha's Gift.
- O cálculo de rota deixa de fora os pontos liberados por regra (os do The Unseen Path da Oracle e o Path of the Renegade). Uma build que usa esses pontos não pode ser medida por ele.

**Nos três**
- Os testes que vêm com eles passam, mas só conferem os dados deles contra eles mesmos. Nenhum erro acima aparecia ali.

### 12.6. Inconclusivos, guardados para teste

| Dúvida | O que se sabe | Como testar |
|---|---|---|
| Atributos da Genesis Tree em anel e cinto | O PoB tem 151 atributos dessa origem. O PoE2DB não os lista em anel comum e nenhum dos 13 anéis raros reais que tenho os usa. Amostra pequena. Decisão minha: ficam fora da referência | Procurar no jogo ou numa oferta real um anel com "+1 to Level of all Spell Skills" |
| Bônus fixo da base (ex.: Biostatic Ring +1% de resistência máxima, aljava com crítico) | O PQP não soma. Nenhuma base usada tem desvantagem escondida, então o erro é para menos | Somar e comparar 3 classes |
| Joia do Crystalline Phylactery (Lich) | O PoB não calcula. Nenhuma build da Lich pega o ponto | Medir a joia à mão, fora do ponto |
| Prospero's Blade (Assassin) e The Natural Order (Spirit Walker) | Dependem de moedas de chefe e de fera única domada; não há peça para simular | Conferir no jogo |
| 14 relíquias e tatuagens em branco no PQP | O texto existe no Grilo Tree | Baixar de novo do PoE2DB e comparar |
| 22 habilidades com custo ou recarga diferente entre Skills e PoB (ex.: Supercharged Slam) | Parece diferença de unidade | Ler o custo no jogo |
| 4 habilidades com um tipo diferente (Living Bomb, Sand Disk e duas de Weaponmaster) | Não muda nenhuma build atual | Tentar encaixar no jogo um suporte que dependa do tipo |

### 12.7. Como repetir

Testes do PQP, na pasta do projeto:

    node testes/testar-modelo.js
    node testes/testar-pacotes.js
    node testes/testar-arvore.js
    node testes/testar-regras.js

Nos resultados originais da 0.3.2, os três primeiros **têm de falhar**: é a prova dos defeitos. Para conferir outra pasta, ponha o caminho no fim do comando.

Os scripts de comparação estão em `docs/evidencias-especialistas/`. Eles recebem a pasta do projeto e a pasta do especialista e não fazem parte do app. O dos números dos itens 1 e 2 é `node docs/evidencias-especialistas/impacto.js backups/2026-12-23-antes-da-auditoria-0.3.2/em-uso-agora/escolhas` (menos de 1 minuto).
