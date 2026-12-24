# Relatório dos especialistas: Grilo Tree, Grilo Gear e Grilo Skills

24/12/2026. Base: PQP 0.3.2, dados do jogo 1.0.0. Nada foi publicado, o mercado não foi tocado, o motor continua sendo o Path of Building (PoB) e nenhum dos três foi instalado nem copiado para dentro do código.

## Em resumo

- Os três ajudaram: comparando com eles, apareceram **6 defeitos reais no PQP**. Os seis já têm correção; os que dão para conferir no resultado têm teste. As builds e o endgame já foram recalculados em pasta separada (`recalculo/novo`). Eles entraram na versão 0.3.3.
- Eles não substituem o motor. São bons para conferir regra e texto. Não calculam o dano da build inteira.
- Eles também têm erros próprios, listados no fim.
- O que valeu foi a ideia e a conferência. Os três derivam de um projeto com licença GPL-3.0: copiar código ou dados deles obrigaria o PQP a seguir a mesma licença. Por isso, tudo que entrou foi escrito do zero, com dados que o PQP já usava.

## 1. Versões dos dados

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

## 2. Defeitos do PQP que os especialistas ajudaram a achar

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

## 3. O que vale incorporar

Já incorporado, com código próprio:

1. Conferir cada linha de item contra a tabela do jogo, pelo nível e pelo limite de prefixos e sufixos.
2. Conferir se toda peça liberada por uma regra vem com o ponto da regra.
3. Conferir se cada árvore é ligada do começo ao fim, e comparar as ligações do PoB com o PoE2DB.

Vale para uma próxima etapa, com a sua aprovação:

1. **Dano em janelas de 10 e 30 segundos** (Skills). É o mesmo pedido da auditoria: separa o pico do dano que se sustenta.
2. **Teste de par** (Tree e Gear): medir A e B juntos, menos cada um sozinho. O PQP já faz isso entre suporte e árvore. Falta entre item e árvore.
3. **Joias que pegam pontos à distância** (From Nothing, Controlled Metamorphosis e outras 12 únicas). O PQP não cobre. O Grilo Tree só dá hipóteses, porque não tem as posições; o PoB tem.
4. **Limite de um suporte de linhagem de cada por personagem** (Skills). Nenhuma build repete hoje; falta o teste.

## 4. O que o PQP já tem

- **Rota curta na árvore.** Usei o cálculo de rota do Grilo Tree para procurar pontos desperdiçados em 390 árvores, cerca de 19 ramos por árvore. Em 381 não há nada a ganhar; em 5 dá para poupar 1 ou 2 pontos; 4 não puderam ser medidas por regras especiais ou pelo atalho do item 4. Teste de controle: 23 desvios postos de propósito, 23 acusados.
- **Requisito de atributo sem contar o bônus da própria peça.** Só 3 peças dão e pedem o mesmo atributo. Nenhuma depende do próprio bônus.
- Compatibilidade de suportes, incluindo as habilidades de lacaio, que o Grilo Skills erra.
- Giant's Blood, Arcane Archery, Lord of the Wilds, Hollow Palm e os outros pacotes de regra.
- Fonte real de cada efeito (`testes/testar-fontes.js`).

## 5. O que corrigir nos próprios especialistas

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

## 6. Inconclusivos, guardados para teste

| Dúvida | O que se sabe | Como testar |
|---|---|---|
| Atributos da Genesis Tree em anel e cinto | O PoB tem 151 atributos dessa origem. O PoE2DB não os lista em anel comum e nenhum dos 13 anéis raros reais que tenho os usa. Amostra pequena. Decisão minha: ficam fora da referência | Procurar no jogo ou numa oferta real um anel com "+1 to Level of all Spell Skills" |
| Bônus fixo da base (ex.: Biostatic Ring +1% de resistência máxima, aljava com crítico) | O PQP não soma. Nenhuma base usada tem desvantagem escondida, então o erro é para menos | Somar e comparar 3 classes |
| Joia do Crystalline Phylactery (Lich) | O PoB não calcula. Nenhuma build da Lich pega o ponto | Medir a joia à mão, fora do ponto |
| Prospero's Blade (Assassin) e The Natural Order (Spirit Walker) | Dependem de moedas de chefe e de fera única domada; não há peça para simular | Conferir no jogo |
| 14 relíquias e tatuagens em branco no PQP | O texto existe no Grilo Tree | Baixar de novo do PoE2DB e comparar |
| 22 habilidades com custo ou recarga diferente entre Skills e PoB (ex.: Supercharged Slam) | Parece diferença de unidade | Ler o custo no jogo |
| 4 habilidades com um tipo diferente (Living Bomb, Sand Disk e duas de Weaponmaster) | Não muda nenhuma build atual | Tentar encaixar no jogo um suporte que dependa do tipo |

## 7. Como repetir

Testes do PQP, na pasta do projeto:

    node testes/testar-modelo.js
    node testes/testar-pacotes.js
    node testes/testar-arvore.js
    node testes/testar-regras.js

Nos resultados originais da 0.3.2, os três primeiros **têm de falhar**: é a prova dos defeitos. Para conferir outra pasta, ponha o caminho no fim do comando.

Os scripts de comparação estão em `docs/evidencias-especialistas/`. Eles recebem a pasta do projeto e a pasta do especialista e não fazem parte do app. O dos números dos itens 1 e 2 é `node docs/evidencias-especialistas/impacto.js backups/2026-12-23-antes-da-auditoria-0.3.2/em-uso-agora/escolhas` (menos de 1 minuto).
