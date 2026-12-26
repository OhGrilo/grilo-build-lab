# PQP: tudo o que foi pedido e como está

Conferido em 22 de dezembro de 2026, relendo as mensagens desde 18 de dezembro. Atualizado em 25 de dezembro, na versão 0.3.4.

## FALTANDO

| # | O que você pediu | Como está |
|---|---|---|
| 4 | Itens únicos disputando o endgame (22/12) | Feito na 0.3.3 (24/12), nas 26 ascensões. Joias únicas ainda ficam fora. |
| 10 | Buscar no mercado o item único que melhora a build (19/12 e 22/12) | Publicado na 0.3.4 (25/12). "Melhorar" ganhou a lista "Itens únicos que superam os seus", sem corte de preço e com busca no mercado. |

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

## Mercado e migração (25/12/2026, na branch do GitHub, sem versão publicada)

- Relatório completo: `docs/relatorio-mercado-e-migracao.md`.
- Três compras reais no "Melhorar", raros e únicos juntos. Testado com mercado simulado e com uma busca real do dono em 25/12.
- Peça que quebra a build vai para "Comprar e guardar" ou "A testar". Testes: `testar-ofertas.js` e `testar-ofertas-mercado.mjs`.
- "Melhorar" compara cinco caminhos e pode mandar ficar como está. Teste: `testar-combinar.js`.
- Rota da campanha ao endgame nas 21 ascensões que trocam de build. Teste: `testar-migracao.js`.
- Corrigido em 25/12: peça que tira o roubo de vida de quem paga com vida, ou o Parry que a build usa, vai para "A testar". Teste: `testar-ofertas.js`. Ver a seção 2A do relatório.
- Retirado pelo dono em 25/12: limite de valor e atualização por item no custo-benefício. Não fazer sem novo pedido.
- As 7 etapas pedidas em 25/12: `docs/relatorio-etapas.md`. Motor, começar do zero, migração e mercado feitos; especialistas parcial.
- Falta autorização para refazer as 24 buscas que descartaram uma build mais forte. Comando: `otimizador/recalcular-lista.js`.

## Noite de 25 para 26/12/2026 (na branch, sem publicar)

- **"Quero exatamente isto":** a pessoa escolhe o que quer (velocidade, imunidade, resistência, atributo, vida, armadura, evasão, desvio, Espírito, dano ou qualquer linha do jogo), diz se é obrigatório ou "se der", e o app procura em únicos, raros, runas, joias, unção e árvore. Melhoria de utilidade vale mesmo com dano e vida iguais. Teste: `testar-pedidos.mjs`.
- Imunidade a congelamento (Freeze) e a lentidão do frio (Chill) são pedidos separados. Imunidade com condição não conta como permanente.
- **"Já equipei: recalcular tudo":** depois da compra, o personagem é refeito e árvore, gemas, joias e peças são reavaliadas juntas, sem outro clique.
- Gema que o jogo desliga por falta de atributo sai da conta, com aviso de quanto o dano cai. Teste: `testar-casos.mjs`.
- Parried e Greentusk aparecem como estimativa, nunca dentro do dano. Teste: `testar-casos.mjs`.
- O que o app não consegue provar vai para `docs/interacoes-a-testar.md`, em vez de ser eliminado.
- "Do zero ao endgame" ganhou a etapa intermediária e o investimento máximo. Teste: `testar-caminho.js`.
- Build de gatilho (Cast on...): "Melhorar" mantém a gema de gatilho e a magia dentro dela. Teste: `testar-casos.mjs`.
- O "hoje" e o "depois" usam a mesma régua: remontar a build sem trocar nada tem de dar 0% de ganho. Teste: `testar-casos.mjs`.
- Único que existe mas está sem preço aparece com o motivo, não some calado. Teste: `testar-pedidos.mjs`.
- Recálculo só entra no app onde rende mais. A antiga melhor fica: `otimizador/aplicar-recalculo.js`.
- Build nova que só ganha com o chefe atordoado, com menos dano e quase a mesma vida, não entra. A regra está em `otimizador/aplicar-recalculo.js`; ainda não tem teste próprio.
- O app diz quem faz a maior parte do dano quando há um efeito sempre ligado (Sandblast). Teste: `testar-janelas.js`.
- Guia principal da Amazon é a lança, enquanto ela empatar na nota com a maça. A maça continua na lista de armas. Teste: `testar-caminho.js`.
- Proibido nesta noite: publicar versão e consultar o mercado real por conta própria.

## O que não dá para prometer

- O Path of Building não calcula Squire e Impale. Nesses casos o app tem que avisar, não inventar número.
- As builds prontas não foram testadas dentro do jogo.
- Preço exato de item raro não existe. O app mostra anúncios parecidos.
- Consultar o mercado por programa não é autorizado pela Grinding Gear Games e pode parar de funcionar.

## Ordem que falta

1. Conferir no jogo o filtro de drops e a janelinha do Ctrl+C (publicados na 0.3.4).
2. Repetir a busca real com a correção (as 24 buscas já foram refeitas) e publicar, quando o dono mandar.
3. Depois, itens 11 e 12.
