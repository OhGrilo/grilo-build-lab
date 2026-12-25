# Relatório para auditoria independente: mercado e migração

25/12/2026. Branch `mercado-e-migracao`, criada sobre a `v0.3.4` (`81de889`). Dados do jogo 1.0.0C, baixados em 17/12/2026. A branch foi enviada ao GitHub em 25/12/2026, por ordem do dono. **Nenhuma versão foi publicada**: a mais nova para quem baixa continua a 0.3.4, e `main` não mudou. Não houve recálculo geral.

**Este relatório é a primeira parte.** O que mudou depois está em [relatório das 7 etapas](relatorio-etapas.md), que vale mais onde os dois discordarem: os pontos 2, 3 e 4 da seção 2A e os itens 4 e 7 de "Não feito" foram resolvidos.

Cada item traz uma de quatro marcas: **comprovado** (rodou no programa, com teste), **simulado** (rodou com anúncios inventados por nós), **pendente** e **bloqueado**.

## 1. Veredito

- O botão "Achar as três melhores compras" funciona do clique até os cartões, com raros e únicos na mesma disputa. **Comprovado no mercado real em uma busca do dono** (seção 2A); os casos difíceis seguem simulados.
- **Essa busca real mostrou um defeito, já corrigido:** o cartão Máximo recomendou uma espada que tira o roubo de vida e o Parry da build sem avisar. A Grinding Gear Games não autoriza consulta por programa; por isso o app só consulta no clique do jogador.
- "Melhorar" agora compara ficar como está, só itens, só gemas, só árvore e tudo junto. Também sabe dizer "fique como está". **Comprovado** em cinco personagens reais.
- As 21 ascensões que trocam de build entre campanha e endgame ganharam uma rota calculada. **Comprovado na conta**, nunca dentro do jogo.
- 24 buscas antigas descartaram uma build mais forte. A regra está corrigida, mas os resultados publicados continuam os antigos. **Depende de autorização.**

## 2. O que foi implementado

### As três compras
A coluna "Estado" é a de antes da busca real. O que a busca real confirmou está na seção 2A.

| Pedido | Estado | Onde |
|---|---|---|
| Econômica, Intermediária e Máximo, com tetos editáveis | simulado | `motor/ofertas.js`, `escolher` |
| Máximo sem corte de preço, com "faltam X Div" | simulado | `consultas`, `escolher` |
| Raros e únicos juntos nas três faixas | simulado | `consultas` |
| Descobre as posições que limitam, ou respeita a escolhida | simulado | `pob/grilo-ofertas.lua`, `candidatos` |
| Painel de únicos com o motivo de perder e filtro "Somente únicos" | simulado | `app/app.js`, `blocoOfertas` |
| Preço original, Divine, Chaos, fonte e hora da cotação | simulado | `scripts/ofertas.mjs` |
| Moeda sem cotação fica separada | simulado | `escolher` |
| Sem orçamento usa P25 e P60; orçamento zero vira meta | simulado | `escolher` |
| Conferir o anúncio antes de abrir e oferecer substituta | simulado | `/api/oferta` |
| Colar a página do mercado, com a mesma conta e nenhuma consulta | simulado | `/api/ofertas` |
| Próxima compra em outra posição, dentro do que sobra | só na regra | `escolher`; não apareceu no cenário de tela |

### O personagem continua funcionando
A peça antiga sai, a nova entra e o personagem inteiro é recalculado, em todos os conjuntos de armas. O resultado cai em "Equipar agora", "Comprar e guardar" ou "A testar". O ganho de um pacote nunca aparece como ganho de uma peça.

Prova do caso Astramentis, no personagem anonimizado: o amuleto com mais dano fica em "Comprar e guardar", porque faltariam 81 de Destreza e 51 de Força e desligariam Soul Stinger, Golem Hunger, Bramble Coat e Horror Fist.

### Correções estruturais
- Pontos trancados conferidos a cada poda e a cada passo da árvore, inclusive Renegade e o caso Gemling: 7.214 conferências sem falha.
- A busca não descarta mais uma habilidade só por ter menos de 50% do dano. Ela só sai se outra render igual ou mais sem ela, e o motivo fica gravado. As decisões antigas não têm esse registro.
- Um resultado antigo de endgame só abre se a árvore dele ainda for legal. Quando a ordem foi acertada, a tela avisa.
- Gema que já está desligada por falta de atributo não puxa mais pontos da árvore, e a tela avisa.

### Da campanha ao endgame
Para cada uma das 21 ascensões: build de farm, quando parar de gastar nela, o que comprar e usar já, o que guardar, reserva, pontos a devolver, ordem dos pontos novos, ordem de vestir e números esperados. Os pilotos foram Master at Arms e Deadeye.

| Piloto | Farm (dano / vida efetiva) | Trocar depois de | Depois da troca |
|---|---|---|---|
| Master at Arms | 58.327 / 101.059 | 6 compras | 1.138.724 / 129.431 |
| Deadeye | 113.778 / 32.393 | 2 compras | 195.992 / 50.963 |

## 2A. Primeira busca real no mercado

Em 25/12/2026, às 10h, o dono clicou em "Achar as três melhores compras" com o próprio personagem (Duelist Master at Arms, Eviscerate) e 40 Divines. O Claude não fez nenhuma busca: só leu o resultado que ficou na tela. **Comprovado no site**, uma vez, com um personagem.

| Cartão | Peça | Preço | Dano | Vida efetiva |
|---|---|---|---|---|
| Hoje | | | 21.357 | 19.358 |
| Econômica | Cataclysm Bane, arma | 99 Chaos (4,08 Div) | 23.782 (+11,4%) | igual |
| Intermediária | Miracle Impaler, arma | 36 Div | 26.100 (+22,2%) | igual |
| Máximo | Wrath Scalpel, mão secundária | 2.000 Div | 44.212 (+107%) | igual |

| Busca | Consultas | Lidos e medidos | Servem | Falharam ou faltam |
|---|---|---|---|---|
| Raros, máximo | 9 | 20 | 20 | 7 |
| Raros, intermediária | 11 | 140 | 19 | 3 |
| Raros, econômica | 9 | 20 | 2 | 8 |
| Únicos, máximo | 4 | 80 | 14 | 0 |
| Únicos, intermediária | 1 | 0 | 0 | 1 |
| Únicos, econômica | 3 | 20 | 0 | 2 |
| Únicos, pelo mecanismo | 2 | 0 | 0 | 2 |

Foram 280 anúncios medidos e 55 que servem, 6 deles em moeda sem cotação. Ficaram 23 buscas para "Procurar mais", então a tela disse "busca parcial". O site não pediu verificação nem pausa. Os nomes dos vendedores ficaram fora deste relatório.

**O que funcionou.** Os três cartões trouxeram peças diferentes, com preço, vendedor e substituta. Luvas que baixariam a resistência foram para "Comprar e guardar", e a espada que desligaria Golem Hunger por falta de 21 de Destreza também. O mesmo Mageblood foi de -8,8% a +84,3% conforme o exemplar.

**O que esta busca mostrou de ruim.** O item 1 foi corrigido; os outros três, não.
1. **O cartão Máximo tirava o roubo de vida e o Parry sem dizer. Corrigido no mesmo dia.** Golem Hunger dá "Leeches 8.19% of Physical Damage as Life" e Parry; Wrath Scalpel não tem nenhum dos dois, e o cartão só avisava que o gasto de vida aumenta.
   - **Causa do roubo de vida:** a regra existia, mas tratava o ponto de "8.19%" como fim de frase. O mesmo erro valia para os outros recursos com número quebrado.
   - **Causa do Parry:** ele depende do par de armas, e o app só olhava o texto da peça. A conta agora compara o que o par dá antes e depois. Nesta build, Ancestral Advantage e Greentusk usam o Parry.
   - **Regra nova:** perder o roubo de vida de quem paga habilidade com vida, ou o Parry que a build usa, manda a peça para "A testar". Quem não paga com vida, ou não usa o Parry, recebe só o aviso.
   - **Prova:** com uma espada igual em base e linhas principais, no lugar da Golem Hunger, a decisão mudou de "Equipar" para "A testar". Infiltrator recebeu só o aviso; Titan e Lich não ganharam alarme falso.
   - **Limite:** a busca ainda não pede roubo de vida no anúncio, então a mão secundária desta build pode ficar sem oferta segura. A busca real não foi repetida depois da correção.
2. **Buscas de único barato gastam leitura à toa.** Os 20 lidos na faixa econômica renderam zero: a lista traz 20 cópias de Prism of Belief a 1 Exalted, todas com 0% de ganho.
3. **Preço fora da realidade não tem aviso.** A substituta do Máximo custa 15.000 Div.
4. **A cobertura foi estreita.** No Máximo, 20 raros lidos de 2.673 que existiam. "A melhor" quer dizer a melhor entre as lidas.

**Não verificado nesta busca:** se o site aceitou a ordenação por dano da arma, abrir o anúncio e qualquer número dentro do jogo.

## 3. Antes e depois

Cinco personagens reais, copiados sem nome. Contra chefe, conta do Path of Building.

| Personagem | Hoje | Melhor caminho | Resultado |
|---|---|---|---|
| Lich | 853.965 / 138.460 | **Ficar como está** | "Só itens" daria -0,7% / -6,0% |
| Infernalist | 270.631 / 14.719 | Tudo junto | 843.931 / 14.867 |
| Titan | 79.344 / 24.227 | Tudo junto | 98.976 / 23.131 |
| Infiltrator | 182.494 / 14.961 | Tudo junto | 419.808 / 14.888 |
| Master at Arms | 183.509 / 102.818 | Tudo junto | 406.468 / 96.261 |

A ficha de teste do repositório, que qualquer auditor pode rodar, foi de 21.357 / 19.358 para 56.540 / 22.082.

**Ressalvas.**
- No Infernalist e no Infiltrator, a vida efetiva final continua perto de 15.000, abaixo da meta de 25.000 do app.
- O Lich e a Infernalist não foram comparados com a mesma habilidade e o mesmo equipamento. O defeito do Lich foi achado e corrigido, mas a pergunta "por que um rende mais que o outro" não foi respondida.

## 4. Defeitos meus achados nesta rodada

| Defeito | Como apareceu | Correção |
|---|---|---|
| No Lich, uma joia medida não voltava ao lugar e **nenhuma oferta era avaliada** | Teste com Lich | O programa confere depois de cada peça e repõe o personagem. Passou a medir as 24 ofertas |
| **Travar "Joia" não travava nada** | Clique na tela | A tela dizia "Joia" e o motor esperava o número do encaixe. O teste antigo não pegava; foi reforçado |
| Destravar uma posição mostrava o resultado velho sem aviso | Clique na tela | Aparece "Falta procurar" com o nome da posição |
| Tabela dos caminhos cortada no celular | Tela de 375 pontos | Agora rola para o lado |
| Lich gastava 14 pontos em atributo para gemas soltas | Personagem real | Seção 2 |

O defeito da joia do Lich **não tem teste automático no repositório**: ele só aparece com um personagem real, que não pode ser publicado.

## 5. Testes

| Comando | Resultado |
|---|---|
| `node testes/testar-ofertas.js` | 80 ok |
| `node testes/testar-ofertas-mercado.mjs a` | 29 ok (simulado) |
| `node testes/testar-ofertas-mercado.mjs b` | 8 ok (simulado) |
| `node testes/testar-mercado.mjs` | 11 ok (simulado) |
| `node testes/testar-combinar.js` | 9 ok |
| `node testes/testar-migracao.js` | 211 ok, 21 rotas fecham |
| `node testes/testar-travas.js` | 7.214 ok |
| `node testes/testar-validade.js` | 40 ok |
| `node testes/testar-escolhas.js` | 67.797 ok em 397 builds |
| `node testes/testar-atributos.js` | 7.083 ok |
| `node testes/testar-arvore.js` | 6.123 ok |
| `node testes/testar-fontes.js` | 2.781 ok |
| `node testes/testar-busca.js` | 93 ok. Leva cerca de 20 minutos. Uma rodada anterior falhou porque eu a cortei em 100 segundos; esta foi até o fim |
| `node testes/testar-partes.mjs` | 12 ok |
| Os outros: anuncios, atualizacao, coadjuvante, drops, etiquetas, habilidades, ligacoes, melhorar, modelo, ordem-troca, pacotes, regras, traducao, unicos e `testar.js` | sem falhas |
| `node testes/lacuna-transicao.js` | **reprova de propósito**: falta o custo em ouro nas 21 rotas |

O `lacuna-transicao.js` também aponta que a escada do endgame, "Do econômico ao máximo", ainda parte de um personagem comum e não da build da campanha. A rota nova não usa esse ponto de partida.

### Casos obrigatórios
| Caso | Estado |
|---|---|
| Único vencendo em cada faixa, também acima do orçamento e de 3 Div; raro vencendo; duas variantes do mesmo único; melhor anúncio no meio da lista | simulado |
| Sem cotação, orçamento zero ou ausente, duplicata, vendido, busca parcial, nenhuma melhoria, cache depois de mudar preço e objetivo | simulado |
| Astramentis, resistência no limite e abaixo, pacote de duas trocas | calculado no personagem, com anúncio simulado |
| Greentusk, terceiro anel, único duplicado, joia que libera ponto, item forte que quebra a rotação | só a regra de decisão, com fatos inventados. **Não calculado no personagem** |

### Na tela
Testado com a ficha anonimizada: botão principal, três cartões, orçamento de 10, 2 e 0, objetivo de defesa, "Somente únicos", travar e destravar, uma posição só, "Procurar mais", cinco caminhos, rota de troca e largura de celular. Colar anúncio e abrir anúncio foram testados só pelo programa, não na tela.

Capturas: [três cartões](evidencias-mercado/tela-tres-cartoes.jpg), [cinco caminhos](evidencias-mercado/tela-cinco-caminhos.jpg), [troca de build](evidencias-mercado/tela-troca-de-build.jpg) e [celular](evidencias-mercado/tela-celular.jpg).

### Outras classes nos três cartões
| Personagem | Ofertas medidas | Servem | Resultado |
|---|---|---|---|
| Titan | 16 | 1 | Um cartão e a explicação das outras faixas |
| Infernalist | 38 | 21 | Heart of the Well vence as três faixas |
| Lich | 24 | 0 | Nenhuma compra segura; 6 para guardar e 4 para testar |

Duelist e Infiltrator rodaram antes das correções da seção 4. Os anúncios foram montados a partir dos atributos que cada build pede, então mostram que a decisão funciona, não o que está à venda.

## 6. Cobertura das buscas

No cenário simulado, a primeira passada mediu 29 anúncios e deixou 20 buscas pendentes. "Procurar mais" subiu para 46 e deixou 6. A tela diz "busca parcial". O detalhe por raridade e faixa (consultas, achados, lidos, simulados, válidos, excluídos e pendentes) fica na própria tela, no fim do resultado. Cada busca lê no máximo 20 anúncios.

## 7. Pendente, bloqueado e limites

**Depende de autorização**
1. Refazer as 24 buscas ([lista](evidencias-mercado/buscas-com-build-descartada.md)). Três já foram refeitas fora do projeto: Warbringer melhora (dano +39%, defesa +3%), Master at Arms troca defesa por dano (+40% e -27%) e Assassin empata. Se a campeã de uma ascensão mudar, o endgame e a rota dela também precisam ser refeitos.
2. Publicar uma versão. A branch já está no GitHub.
3. Corrigir os pontos 2, 3 e 4 da seção 2A.

**Bloqueado para mim**
1. Repetir a busca no mercado oficial, que depende do clique do dono. Falta confirmar a ordenação por dano da arma: se o site recusar, o app usa a ordem por preço.
2. Confirmar qualquer número dentro do jogo.

**Não feito**
1. Custo em ouro da troca de árvore: não temos a tabela e não inventamos. A tela mostra quantos pontos são. A taxa de ouro da compra também não vem do site.
2. Preço médio de peça rara.
3. Greentusk e troca de conjunto dentro do cálculo da rotação.
4. "Começar do zero" com patrimônio zero: a rota de troca parte de raros comuns, mas a build da campanha não foi recalculada para isso.
5. Plataforma: só PC.
6. A lista de recursos que uma peça sustenta é lida do texto dela. Um texto fora do padrão pode escapar.
7. Skewer, Whirlwind Lance e Cyclone ainda podem perder a triagem inicial da busca.
8. O Path of Building conta algumas marcas mesmo quando o jogo as desligaria. No Lich, Sniper's Mark segue na conta por isso.
9. Na tabela "custo-benefício", o limite de 3 Div por único é fixo. O dono pediu para mudar o valor e atualizar um item por vez, e depois mandou deixar. **Não foi feito.**
10. Filtro de drops e janelinha do Ctrl+C com item no chão, da 0.3.4, seguem sem teste no jogo.

## 8. Para reproduzir

```
git switch mercado-e-migracao
git diff v0.3.4...mercado-e-migracao
node testes/testar-ofertas-mercado.mjs a
node testes/mercado-falso.mjs 5391
```

Com o mercado simulado aberto, inicie o app com `PQP_MERCADO_TESTE=http://127.0.0.1:5391` e `PQP_PRECOS_TESTE` apontando para `testes/ficha/precos.json`. O servidor só aceita endereço de teste local.

## 9. Decisões que tomei sozinho

- A perda máxima de vida efetiva num cartão é 10%, editável.
- Resistência não pode cair abaixo do que é hoje, até o teto.
- A troca para a build nova só é recomendada quando a vida efetiva fica em pelo menos 90% da build de farm ou acima de 104.000. Quando trocar antes rende mais dano, a tela diz, e diz o que se perde.
- Efeito que a conta não mede vai para "A testar" e nunca vence um cartão.
