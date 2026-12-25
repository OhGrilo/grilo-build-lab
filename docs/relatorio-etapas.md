# Relatório das 7 etapas

25/12/2026. Branch `mercado-e-migracao`. Continua o [relatório de mercado e migração](relatorio-mercado-e-migracao.md). **Nenhuma versão publicada e nenhum recálculo geral.** Os guias do app continuam com as builds antigas.

## Situação de cada etapa

| Etapa | Situação | O que falta |
|---|---|---|
| 1. Motor de descoberta | pronta e medida em 3 buscas completas | aplicar às outras buscas (etapa 6) |
| 2. Especialistas integrados | **parcial** | ver abaixo |
| 3. Começar do zero | pronta na tela, nas 27 ascensões | a escolha nova da campanha só entra no recálculo |
| 4. Migração | 21 rotas fecham | custo em ouro (não temos a tabela) |
| 5. Mercado | pronta com mercado simulado | repetir a busca real, que depende do clique do dono |
| 6. Recálculo | comando pronto e medido | **autorização do dono** |
| 7. Auditoria | este relatório | |

## 1. Motor de descoberta

- Todas as habilidades da arma passam pela prévia com árvore, e de novo com cada regra que muda o equipamento (Giant's Blood, Arcane Archery, Lord of the Wilds, mãos vazias). Antes, a regra só era testada com a primeira colocada.
- Toda eliminação fica gravada com o motivo. As 397 buscas antigas não têm esse registro.
- As vencedoras saem separadas por chefe, mapas, sobrevivência, equilíbrio e primeiros 10 segundos. **Mapas é estimativa:** a conta mede um alvo só.
- Popularidade não entra na nota.

Medido na Master at Arms com espada de duas mãos (19 habilidades):

| Habilidade | Nota na prévia sem regra | Com Giant's Blood | Leitura |
|---|---|---|---|
| Skewer | 16,27 | 17,05 | Era descartada cedo demais. Hoje vence a busca |
| Eviscerate | 16,97 | 17,13 | Finalista |
| Cyclone | 15,90 | abaixo | Mais fraca na conta, não eliminada por erro |

Whirlwind Lance usa lança e **não foi medida**.

## 2. Especialistas integrados: parcial

**Feito:** item e árvore juntos (se a peça falha por atributo, o app testa trocar pontos e diz quantos); item, gemas e árvore juntos no caminho "Tudo junto"; dano sustentado e de abertura separados.

**Não feito:** não existem três módulos separados conversando. As três áreas usam o mesmo personagem calculado, mas mudar uma peça no cartão de compra não procura sozinho gemas novas. Para isso é preciso rodar "Melhorar" de novo.

## 3. Começar do zero

A aba "Passo a passo" abre com a tabela "Do zero ao endgame": habilidade, suportes, arma, pontos de ascensão, dano, vida efetiva e quanto gastar. Nenhuma fase até o nível 90 pede item único.

A habilidade da campanha agora é escolhida pelo percurso inteiro. O defeito apareceu na Lich, que trocava de habilidade quatro vezes, indo e voltando de arma.

| Classe | Campanha | Trocas |
|---|---|---|
| Lich | Explosive Spear até o 50, depois Flameblast | 1 |
| Titan | Explosive Spear até o 24, depois Rolling Slam | 1 |
| Deadeye | Explosive Spear do começo ao fim | 0 |

## 4. Migração

Cada rota mostra dano, vida efetiva, resistências, atributos e Espírito antes e depois, e as gemas para ter na hora.

| Ascensão | Dano | Vida efetiva |
|---|---|---|
| Titan | 157.327 → 178.411 (+13,4%) | 36.930 → 34.416 (-6,8%) |
| Lich | 242.613 → 551.767 (+127,4%) | 30.675 → 32.240 (+5,1%) |
| Master at Arms | 58.327 → 1.138.724 (+1.852%) | 101.059 → 129.431 (+28,1%) |

Valores do Path of Building. O salto da Master at Arms é o que mais precisa de prova no jogo.

O arquivo original da Gemling foi corrigido. Ela fica na mesma build, sem troca.

## 5. Mercado

Os três defeitos que restavam da busca real:

| Defeito | Correção |
|---|---|
| Lia 20 cópias inúteis de um único barato | A busca pede as linhas que servem à build |
| Preço absurdo sem aviso | Aviso, e a substituta nunca tem preço absurdo |
| Poucos anúncios lidos no Máximo | Lê 40 por busca em vez de 20, e "Procurar mais" vai mais fundo |

A busca de raros agora também pede o que a peça atual sustenta, como o roubo de vida.

Casos que o relatório anterior dizia não calculados no personagem:

| Caso | Agora |
|---|---|
| Astramentis | calculado: sem ela faltam 80 de Destreza e 50 de Força, vai para "guardar" |
| Falta 1 de Destreza | calculado: trocar 1 ponto da árvore resolve, +32,4% de dano |
| Greentusk no terceiro conjunto | calculado: o atributo que falta nele impede "equipar agora". A **rotação** entre conjuntos segue fora da conta |
| Único repetido | calculado: só entra no lugar do que já está |
| Terceiro anel | só a regra |

**Limite:** a lista de filtros usada pelo app não tem "+N em Eviscerate". O Prism of Belief dessa habilidade fica no fim da fila, com aviso.

## 6. Recálculo geral: estimativa

Tempo medido por busca, sozinha e em prioridade mínima:

| Busca | Modo | Tempo | Memória | Resultado |
|---|---|---|---|---|
| Master at Arms, espada de 2 mãos | completo | 53 min | 0,57 GB | Skewer 59.667 → 88.218 (+48%); vida efetiva 47.185 → 43.946 (-7%) |
| Warbringer, maça de 2 mãos | enxuto | 39 min | 0,54 GB | fica a antiga |
| Amazon, arco | enxuto | 21 min | 0,55 GB | fica a antiga |

| Opção | O que faz | Quantidade | Tempo estimado | Memória |
|---|---|---|---|---|
| **A (recomendada)** | As 24 buscas, a campanha das 27 ascensões e o endgame das 15 ascensões tocadas | 24 + 26 + 15 | 6 a 8 horas, 12 por vez | 7 GB |
| B | A opção A e mais as armas com regra especial | mais 124 | mais 6 a 9 horas | 7 GB |
| C | Tudo de novo no modo completo | 390 | cerca de 40 horas | 7 GB |

O tempo com 12 por vez é projeção: só medi uma por vez. Agora há 3,8 GB livres; as opções precisam da live fechada.

**O que esperar da A:** nenhuma das 24 buscas é da arma do guia principal de uma ascensão. Ela melhora as builds de quem escolhe aquela arma e a campanha de todos. Troca de guia principal é improvável.

O resultado sai numa pasta à parte. Build antiga que ainda for melhor continua.

### Comparações já feitas

Três buscas refeitas antes das últimas mudanças do motor, mais a Master at Arms refeita com o motor final. Custo: peças raras comuns, sem preço fixo.

| Classe | Ascensão | Antes | Depois | Dano | Ganho | Vida efetiva | Motivo |
|---|---|---|---|---|---|---|---|
| Duelist | Master at Arms | Skewer | Skewer | 59.667 → 88.218 | +47,9% | 47.185 → 43.946 | regra testada com todas; árvore e suportes melhores |
| Shadow | Assassin | Worldcutter | Sandblast | 76.188 → 90.902 | +19,3% | 29.235 → 29.718 | descartada cedo demais |
| Warrior | Warbringer | Eviscerate | Sandblast | 44.460 → 61.936 | +39,3% | 31.924 → 32.481 | descartada cedo demais |

Todas com espada de duas mãos. Nenhuma está no app ainda.

## 7. Testes

A bateria completa passou sem falhas. Depois dela mudei duas coisas no motor, e os testes ligados ao motor foram repetidos: ver "Repetição" abaixo.

| Teste | Resultado |
|---|---|
| mercado simulado A / B / leitura | 31 / 8 / 11 ok |
| ofertas | 88 ok |
| item e árvore (Astramentis) | 5 ok |
| casos no personagem (novo) | 7 ok |
| percurso da campanha (novo) | 14 ok |
| caminho do zero (novo) | 213 ok, 27 guias |
| descoberta (novo) | 4 ok; mais 7 e 10 ok nas buscas novas |
| janelas de dano (novo) | 49 ok |
| objetivos | 113 ok |
| migração | 211 ok, 21 rotas |
| pontos trancados | 7.214 ok |
| builds por escolha | 67.797 ok em 397 builds |
| atributos / árvore / fontes | 7.083 / 6.123 / 2.781 ok |
| busca completa | 93 ok |

**Repetição:** busca completa 93 ok, pontos trancados 7.214, ofertas 88, item e árvore 5, casos no personagem 7, descoberta 4, joias de alcance 44 e únicos sem falhas, todos com o motor final.

## Telas

[Do zero ao endgame](evidencias-mercado/tela-do-zero-ao-endgame.jpg), [antes e depois da troca](evidencias-mercado/tela-antes-e-depois-da-troca.jpg) e [três cartões](evidencias-mercado/tela-tres-cartoes-novo.jpg), este com mercado simulado.

## Cobertura das mecânicas

| Entra na conta | Entra com limite | Fica fora |
|---|---|---|
| Atributos, resistências, Espírito, três conjuntos de armas | Cargas e recursos: ciclo estimado | Squire e Impale |
| Regras de equipar, como Giant's Blood | Joias de alcance: 8 compensam | Rotação entre conjuntos (Greentusk) |
| Únicos pela linha do exemplar | Mapas: estimado pelo tipo da habilidade | Custo em ouro |
| Maldições e suportes de linhagem | | Joias Timeless |

## Falta validar no jogo

1. Dano da Master at Arms com Flameblast (1.138.724).
2. Skewer com duas espadas de duas mãos e Giant's Blood.
3. Sandblast com espada de duas mãos.
4. Tempo real para juntar cargas.
5. Parry com Greentusk trocando de conjunto.
6. Subir de Explosive Spear com Lich e Titan, fora da arma da classe.
7. Uma troca de build completa, na ordem que o app dá.
8. Filtro de drops e janelinha do Ctrl+C.

## Decisões que tomei sozinho

- Trocar de habilidade na campanha só vale com ganho claro, e trocar de arma pede ganho ainda maior.
- "Preço fora do comum" é 10 vezes o de uma oferta de ganho parecido, ou 5 vezes a média do único.
- O modo enxuto refaz sempre as builds com regra especial.

## Para reproduzir

```
node testes/testar-percurso.js
node testes/testar-casos.mjs
node otimizador/recalcular-lista.js <pasta> --listar
node otimizador/recalcular-lista.js <pasta> --paralelo=12
node otimizador/recalcular-lista.js <pasta> --paralelo=12 --fases
node otimizador/comparar-recalculo.js <pasta>
```
