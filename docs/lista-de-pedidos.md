# PQP: tudo o que foi pedido e como está

Conferido em 22 de dezembro de 2026, relendo as mensagens desde 18 de dezembro. Atualizado em 24 de dezembro, na versão 0.3.3.

## FALTANDO

| # | O que você pediu | Como está |
|---|---|---|
| 4 | Itens únicos disputando o endgame (22/12) | Feito na 0.3.3 (24/12), nas 26 ascensões. Joias únicas ainda ficam fora. |
| 10 | Buscar no mercado o item único que melhora a build (19/12 e 22/12) | Feito em 24/12, ainda não publicado. "Melhorar" ganhou a lista "Itens únicos que superam os seus", sem corte de preço e com busca no mercado. |

## PELA METADE

| # | O que você pediu | O que funciona | O que falta |
|---|---|---|---|
| 6 | Entender as interações de cada ascensão | Árvore e ascensão primeiro, itens depois, com os pontos que mudam regra | A mesma habilidade ainda repete em algumas armas. Flameblast, Snipe, Oil Barrage, Rolling Slam e Skewer foram conferidas com os números do jogo: a repetição vem do jogo, não de conta errada. |
| 8 | Summon Squire da Knight | Aba que explica como jogar | Sem número de dano: o Path of Building não simula o Squire. |
| 11 | Tudo em português | Telas, explicações e peça colada em português | As linhas dos itens sugeridos ainda aparecem em inglês. |
| 12 | Mais rápido | As combinações prontas abrem na hora | Uma combinação nova leva de 10 a 20 minutos. |

## PRONTO

**Feito na 0.3.2 (23/12)**
- Itens 1, 2, 3, 5, 7 e 9: todas as combinações recalculadas, com lacaios, duas armas de uma mão, segundo e terceiro conjuntos e habilidades que estavam escondidas.
- Dano corrigido em cada habilidade, com teste que bloqueia a publicação se o erro voltar.

**Começar do zero**
- Classe, ascensão, arma e habilidade à escolha, ou "a melhor para esta ascensão".
- Do nível 1 ao endgame, em fases: árvore, itens, habilidades, suportes e como jogar.
- Pontos que as missões dão, contados.
- Campanha fácil e depois troca para a build de endgame, pagando com ouro.
- Usar a árvore de outra classe quando compensa.
- Cores da árvore iguais às do jogo.
- Explicação simples de cada ponto, com o que se perde sem ele.

**Mudar ou melhorar a build**
- Três caminhos separados na tela inicial, mais "Quanto vale meu item".
- Link do poe.ninja, com a classe fixa.
- Como está, como fica mudando e como fica só melhorando a atual.
- Botão único de melhorar, com custo-benefício e alto investimento.
- Troca de uma peça só, com o valor e a moeda que você escolher.
- Aviso de atributo antes de trocar peça que segura a build, como o Astramentis.
- Atributo que a build não usa, como mana, não conta a favor da peça.

**Mercado**
- Busca preenchida com os atributos sugeridos.
- "Achar a melhor para mim", que diz qual é a peça e o vendedor.
- Peça colada em português.

**App**
- Imagens das gemas e das peças.
- PDF direto na pasta Downloads, sem impressora.
- Guia em PDF para quem baixa, com segurança e avisos.
- Nome PQP, GitHub público e publicação automática.
- Skills da árvore, dos itens e dos personagens.

## Auditoria da 0.3.2 e especialistas (24/12/2026, concluída)

- Relatório dos especialistas: `docs/relatorio-especialistas.md`.
- Relatório da auditoria: `docs/relatorio-auditoria-0.3.2.md`.
- Seis defeitos achados com a ajuda deles, corrigidos no motor. As builds e o endgame foram recalculados em `recalculo/novo`.
- Os 18 conjuntos de testes passaram no resultado novo. Eles acharam três defeitos no guia (ponto grátis, caminho da Ritualist e alternativa inválida), já corrigidos.
- Resultados postos no app e publicados na 0.3.3, por ordem do dono (24/12).

## O que não dá para prometer

- O Path of Building não calcula Squire e Impale. Nesses casos o app tem que avisar, não inventar número.
- As builds prontas não foram testadas dentro do jogo.
- Preço exato de item raro não existe. O app mostra anúncios parecidos.
- Consultar o mercado por programa não é autorizado pela Grinding Gear Games e pode parar de funcionar.

## Ordem que falta

1. Conferir no jogo o filtro de drops e a janelinha do Ctrl+C (pedidos em 24/12, feitos, ainda não publicados).
2. Publicar a 0.3.4 com o filtro, a janelinha, o botão "Atualizar agora", a busca dos únicos e o conserto do Melhorar (quebrado na 0.3.3; `node testes/testar-melhorar.js`), quando o dono mandar.
3. Depois, itens 11 e 12.
