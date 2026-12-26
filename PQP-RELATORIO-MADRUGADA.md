# PQP: relatório da madrugada (25 para 26/12/2026)

**Nenhuma versão foi publicada.** O app na internet continua na 0.3.4. A branch foi enviada ao GitHub só para auditoria independente, com autorização do dono. Nenhuma consulta foi feita ao mercado real. Tudo está na branch `mercado-e-migracao`, sem merge na principal.

**Resumo**
- Recálculo geral completo: 390 buscas, a campanha de todas e o endgame das 26 ascensões, sem falhas.
- 41 builds mudaram para melhor na nota do app. Nenhuma antiga superior foi perdida.
- Nenhum endgame mudou de campeã.
- Todos os testes passaram com o resultado final.
- O que mais precisa de você: testar no jogo as interações da seção 6.

Categorias usadas: **comprovado** (medido em personagem real e na tela), **simulado** (funciona com mercado de mentira), **pendente**, **bloqueado**, **depende do jogo**.

## 1. O que foi feito

| Etapa | Categoria | O que ficou pronto |
|---|---|---|
| 1. Motor de descoberta | comprovado; rotação depende do jogo | Toda habilidade da arma é medida com cada regra especial antes de ser cortada. Skewer deixou de ser eliminada cedo. Whirlwind Lance ficou em 5º de 21 na lança da Amazon. Cyclone é mais fraca na conta, não foi cortada por erro |
| 1. Greentusk e conjuntos de armas | depende do jogo | O Parried aparece como estimativa, fora do dano. A troca de conjunto durante a luta não é simulada |
| 1. Marcas que não batiam | comprovado | A marca não funcionava por falta de atributo. Agora ela sai da conta, com aviso |
| 2. Três especialistas | **pendente em parte** | Depois de "Já fiz esta troca", árvore, gemas, joias e peças são refeitas juntas. Não existem três módulos separados conversando |
| 3. Do zero ao endgame | comprovado | Do nível 1 ao investimento máximo, com etapa intermediária e troca de habilidade permitida |
| 4. Migrações | comprovado; ouro **bloqueado** | 21 rotas fecham, com ordem segura, reserva e o que guardar. A tabela de custo em ouro não está disponível. Astramentis testada |
| 5. Mercado inteligente | simulado | Só rodou com mercado de mentira, como você pediu |
| 6. Quero exatamente isto | comprovado | Seu personagem de teste e mais quatro classes |
| 7. Recálculo geral | comprovado na conta | Seção 5 |
| 8. Auditoria | feita | Seções 3, 4 e 7 |

**Teste obrigatório do pedido personalizado** (botas com 35% de velocidade e imunidade permanente a congelamento): medido de novo no fim, com 10 combinações, e as 10 atendem aos dois pedidos. Cada uma cobra um preço diferente:

| Combinação | Dano | Vida efetiva | O que piora |
|---|---|---|---|
| Runa Legacy of Shiversting na segunda arma e botas raras | -2,6% | +10,3% | nenhuma defesa |
| Só runas, sem trocar peça | -2,6% | 0% | nenhuma defesa |
| Runa nas botas, anel Dream Fragments, luvas e joia raras | +5,0% | +2,6% | resistência a frio 75 para 68, caos 36 para 32 |
| Runa nas botas, peitoral Loreweave, anel e joia raros | +8,4% | -39,3% | quase todas as defesas |

As runas dependem de haver encaixe livre. Congelamento (Freeze) e lentidão do frio (Chill) são pedidos separados.

| Outra classe | Pedido | Resultado |
|---|---|---|
| Titan | o mesmo do teste | +0,2% de dano e +5,3% de vida efetiva |
| Lich | o mesmo do teste | já tem, o app manda não comprar nada |
| Infiltrator | imune a atordoamento leve | Eye of Chayula, perde 11,9% de dano e 21,5% de vida efetiva; o app avisa |
| Infernalist | 60% de resistência a caos e Espírito | resolvido só no motor, não passei pela tela |

## 2. O que está pendente

| Item | Categoria | Por quê |
|---|---|---|
| Repetir a busca no mercado real | pendente | Depende do seu clique |
| Custo da redistribuição em ouro | bloqueado | Não há tabela confiável |
| Preço médio de peça rara | bloqueado | Não existe esse dado |
| Repetição de magias (Spell Echo, Zarokh's Refrain) dentro do motor de busca | pendente | O Path of Building não soma. O app só avisa e estima. **Nenhuma das 397 builds usa esses suportes, e pode haver build boa escondida aí** |
| Três especialistas como módulos separados | pendente | Hoje eles dividem o mesmo cálculo |
| Joias que dão passivas distantes no "Quero exatamente isto" | pendente | Já aparecem no "Melhorar" e nos guias |
| 268 buscas antigas sem o registro de por que cada habilidade foi cortada | pendente | Só as refeitas têm. Refazer todas leva muitas horas |
| Teste próprio para a regra que barra build que só ganha na rajada | pendente | A regra foi aplicada e conferida à mão nesta noite |
| Rotação com troca de conjunto de armas | depende do jogo | Seção 6 |

## 3. Defeitos encontrados e corrigidos

| Defeito | Efeito | Correção |
|---|---|---|
| "Melhorar" desmontava build de gatilho (Lich) | Toda sugestão zerava ou perdia 55% | O gatilho é mantido. Agora acha +28% de dano, com 11% a menos de vida efetiva |
| O "hoje" não contava uma parte da Comet que o "depois" contava | Infernalist ganhava 97,6% sem trocar nada | A mesma conta nos dois. Sem trocar nada, dá 0% em cinco classes |
| Gema sem atributo somava dano | A Lich aparecia mais forte do que é (o certo é 12,8% a menos) | Sai da conta, com aviso |
| O gráfico de rajada ignorava os golpes nas builds com Sandblast | Dano inicial aparecia muito menor | Conta corrigida |
| O app dizia que a Sandblast "mata" | Nas 17 builds, ela faz de 16% a 40% do dano. O resto vem de Skewer, Sword Slash, Perforate ou Worldcutter | Mostra o papel certo de cada uma |
| Duas builds novas só ganhavam com o chefe atordoado | Perdiam dano, e a vida quase não mudava | Ficou a antiga (Ritualist e Chronomancer, maça de duas mãos). O endgame das duas foi refeito |
| Único sem preço sumia calado | "Não achei nada" quando existia | Aparece com o motivo |
| Pedido mostrava opção sem nada para fazer | Confundia | Não aparece mais |
| "Imune a atordoamento" | A linha do jogo só vale para o atordoamento leve | Nome corrigido |
| Troca de Zarokh's Refrain com ganho inflado | Dizia +50% | Avisa que a repetição está fora da conta e recalcula o ganho |
| Resultado igual aparecia como "melhora, mas menos" | Texto errado | "Mesmo resultado" |
| Suporte Pinned sem explicação | Uma build nova ficava sem texto | Texto escrito |

## 4. Testes

Rodados depois do resultado final. A exceção é a busca completa: ela começou antes de eu trocar as duas últimas builds e uns textos, mas testa o motor, que não mudou. **Nenhum teste foi afrouxado.** Ganharam casos novos: casos no personagem, pedidos, janelas de dano e caminho.

| Teste | Resultado |
|---|---|
| Builds por escolha | 69.260 ok em 397 builds |
| Pontos trancados | 7.364 ok |
| Atributos | 7.081 ok |
| Árvore | 6.123 ok |
| Fontes de recurso | 2.730 ok |
| Descoberta | 391 ok |
| Caminho do zero | 326 ok |
| Migração | 211 ok, 21 rotas |
| Ligações entre peças | 120 ok |
| Objetivos | 113 ok |
| Janelas de dano | 106 ok |
| Ofertas | 88 ok |
| Únicos | 55 ok |
| Joias de alcance | 44 ok |
| Validade do endgame | 40 ok |
| Mercado simulado | 31 e 8 ok |
| Pedidos personalizados | 24 ok |
| Casos no personagem | 18 ok |
| Busca completa | 93 ok |
| Os outros 18 conjuntos | todos sem falhas |

São 37 conjuntos no total. Os testes pegaram dois problemas nas builds novas, os dois corrigidos: 34 falhas em "janelas de dano" e 1 em "builds por escolha".

## 5. Comparativo das builds

O dano é a estimativa do app contra chefe, com base no Path of Building. Custo: peças raras comuns, sem preço fixo.

**Cinco perdem dano e ganham vida efetiva, e 20 perdem vida efetiva e ganham dano.** A nota do app pesa dano, vida e rajada. A build antiga da mesma arma deixa de aparecer, mas continua guardada no histórico do projeto.

| Classe | Ascensão | Arma | Antes | Agora | Dano antes | Dano agora | Variação | Vida efetiva antes | Vida efetiva agora | Variação |
|---|---|---|---|---|---|---|---|---|---|---|
| Duelist | MasteratArms | talismã | Furious Slam | Oil Barrage | 43.226 | 90.083 | +108,4% | 66.371 | 34.617 | -47,8% |
| Sorceress | Stormweaver | espada 2 mãos | Skewer | Skewer | 48.684 | 78.564 | +61,4% | 25.467 | 20.840 | -18,2% |
| Duelist | Knight | espada e escudo | Sword Slash | Sandblast com Sword Slash | 34.110 | 54.298 | +59,2% | 69.860 | 51.602 | -26,1% |
| Warrior | SmithofKitava | duas espadas | Skewer | Sandblast com Skewer | 39.846 | 63.189 | +58,6% | 28.567 | 22.464 | -21,4% |
| Duelist | MasteratArms | maça 2 mãos | Supercharged Slam | Sunder | 108.963 | 165.311 | +51,7% | 46.530 | 36.314 | -22,0% |
| Mercenary | GemlingLegionnaire | maça 2 mãos | Supercharged Slam | Sunder | 113.476 | 170.303 | +50,1% | 45.064 | 41.419 | -8,1% |
| Duelist | MasteratArms | espada 2 mãos | Skewer | Skewer | 59.667 | 88.218 | +47,9% | 47.185 | 43.946 | -6,9% |
| Sorceress | Chronomancer | espada e escudo | Sword Slash | Sandblast com Sword Slash | 49.632 | 70.028 | +41,1% | 44.676 | 37.433 | -16,2% |
| Ranger | Pathfinder | maça 2 mãos | Supercharged Slam | Rolling Slam | 92.172 | 129.820 | +40,8% | 48.484 | 33.357 | -31,2% |
| Warrior | Warbringer | espada 2 mãos | Eviscerate | Sandblast com Perforate | 44.460 | 61.936 | +39,3% | 31.924 | 32.481 | +1,7% |
| Ranger | Deadeye | maça 2 mãos | Supercharged Slam | Sunder | 81.228 | 108.403 | +33,5% | 36.615 | 26.260 | -28,3% |
| Mercenary | Witchhunter | espada 2 mãos | Worldcutter | Skewer | 53.954 | 71.343 | +32,2% | 31.395 | 33.521 | +6,8% |
| Witch | BloodMage | espada e escudo | Sword Slash | Sandblast com Sword Slash | 54.445 | 71.989 | +32,2% | 38.166 | 36.922 | -3,3% |
| Sorceress | Stormweaver | espada e escudo | Sword Slash | Sandblast com Sword Slash | 49.854 | 62.828 | +26,0% | 34.021 | 33.823 | -0,6% |
| Druid | Oracle | duas espadas | Skewer | Sandblast com Skewer | 43.885 | 55.047 | +25,4% | 31.800 | 29.886 | -6,0% |
| Warrior | SmithofKitava | espada 2 mãos | Skewer | Skewer | 54.543 | 67.835 | +24,4% | 25.254 | 23.318 | -7,7% |
| Sorceress | Chronomancer | duas espadas | Skewer | Sandblast com Skewer | 73.658 | 89.054 | +20,9% | 29.918 | 28.368 | -5,2% |
| Ranger | Pathfinder | duas espadas | Skewer | Sandblast com Skewer | 76.072 | 90.769 | +19,3% | 34.717 | 31.337 | -9,7% |
| Shadow | Assassin | espada 2 mãos | Worldcutter | Sandblast com Perforate | 76.188 | 90.902 | +19,3% | 29.235 | 29.718 | +1,7% |
| Sorceress | DiscipleofVarashta | espada 2 mãos | Worldcutter | Skewer | 54.170 | 64.095 | +18,3% | 33.978 | 31.046 | -8,6% |
| Witch | Infernalist | espada e escudo | Sword Slash | Sandblast com Sword Slash | 56.104 | 66.324 | +18,2% | 35.122 | 35.122 | +0,0% |
| Druid | Shaman | espada 2 mãos | Skewer | Skewer | 50.662 | 59.200 | +16,9% | 29.667 | 32.005 | +7,9% |
| Mercenary | GemlingLegionnaire | espada 2 mãos | Perforate | Eviscerate | 65.379 | 74.522 | +14,0% | 40.829 | 46.514 | +13,9% |
| Sorceress | Stormweaver | maça 2 mãos | Supercharged Slam | Rolling Slam | 96.403 | 109.372 | +13,5% | 25.502 | 23.564 | -7,6% |
| Witch | Lich | espada 2 mãos | Worldcutter | Skewer | 62.852 | 70.096 | +11,5% | 30.341 | 30.785 | +1,5% |
| Mercenary | Tactician | espada 2 mãos | Bloodied Blade | Skewer | 84.994 | 94.210 | +10,8% | 29.219 | 34.747 | +18,9% |
| Mercenary | Witchhunter | maça 2 mãos | Sunder | Sunder | 118.534 | 131.049 | +10,6% | 34.737 | 35.071 | +1,0% |
| Witch | Lich | maça 2 mãos | Supercharged Slam | Rolling Slam | 107.018 | 117.575 | +9,9% | 27.358 | 28.010 | +2,4% |
| Mercenary | Tactician | maça 2 mãos | Sunder | Rolling Slam | 132.296 | 145.296 | +9,8% | 31.640 | 34.550 | +9,2% |
| Witch | Lich | duas espadas | Skewer | Sandblast com Skewer | 61.159 | 66.624 | +8,9% | 30.792 | 30.482 | -1,0% |
| Sorceress | Chronomancer | espada 2 mãos | Worldcutter | Skewer | 70.101 | 75.464 | +7,6% | 29.866 | 29.969 | +0,3% |
| Huntress | Amazon | maça 2 mãos | Supercharged Slam | Rolling Slam | 109.595 | 114.027 | +4,0% | 31.180 | 32.573 | +4,5% |
| Mercenary | GemlingLegionnaire | duas espadas | Gladiator's Prowess | Sandblast com Skewer | 74.773 | 76.026 | +1,7% | 32.837 | 40.821 | +24,3% |
| Witch | Infernalist | maça 2 mãos | Supercharged Slam | Rolling Slam | 93.886 | 95.017 | +1,2% | 29.438 | 28.166 | -4,3% |
| Duelist | Knight | duas espadas | Skewer | Sandblast com Skewer | 66.886 | 67.409 | +0,8% | 30.348 | 38.106 | +25,6% |
| Mercenary | Witchhunter | duas espadas | Gladiator's Prowess | Sandblast com Skewer | 68.572 | 69.033 | +0,7% | 31.197 | 31.285 | +0,3% |
| Huntress | Ritualist | espada 2 mãos | Perforate | Sandblast com Worldcutter | 78.096 | 75.548 | -3,3% | 30.074 | 37.068 | +23,3% |
| Warrior | Warbringer | espada e escudo | Sword Slash | Sandblast com Sword Slash | 53.660 | 51.286 | -4,4% | 35.218 | 38.696 | +9,9% |
| Monk | AcolyteofChayula | espada 2 mãos | Worldcutter | Eviscerate | 103.842 | 98.902 | -4,8% | 27.994 | 29.990 | +7,1% |
| Warrior | Titan | talismã | Oil Barrage | Furious Slam | 66.439 | 59.198 | -10,9% | 32.128 | 42.831 | +33,3% |
| Warrior | SmithofKitava | maça 2 mãos | Supercharged Slam | Rolling Slam | 118.491 | 102.288 | -13,7% | 25.908 | 28.452 | +9,8% |

### Guias principais que mudam

| Ascensão | Antes | Agora | Dano | Vida efetiva |
|---|---|---|---|---|
| Master at Arms | Rolling Slam, maça e escudo | Sunder, duas maças grandes | 58.327 → 165.311 | 101.059 → 36.314 |
| Tactician | Sunder, maça de 2 mãos | Rolling Slam, maça de 2 mãos | 132.296 → 145.296 | 31.640 → 34.550 |
| Witchhunter | Sunder, maça de 2 mãos | Sunder, árvore melhor | 118.534 → 131.049 | 34.737 → 35.071 |
| Pathfinder | Rapid Assault, lança | Rolling Slam, duas maças grandes | 126.768 → 129.820 | 36.670 → 33.357 |
| Smith of Kitava | Rolling Slam, maça e escudo | Rolling Slam, duas maças grandes | 90.472 → 102.288 | 32.908 → 28.452 |

**Amazon continua na lança, por escolha do dono.** Rapid Assault com lança (128.853 de dano e 31.817 de vida efetiva) e Rolling Slam com maça (114.027 e 32.573) empatam na nota do app. A maça só alcançava a lança pela rajada, com o chefe atordoado. Ela continua na escolha de arma.

**Atenção ao Pathfinder:** a maça também passa a lança por causa da rajada. No dano sustentado ganha só 2,4%, e perde 9% de vida efetiva.

### Endgame

As 26 ascensões foram refeitas, cada uma com candidatas novas. Nenhuma passou a campeã, e a variação é 0% em todas. Preços do poe.ninja na noite de 25/12.

| Classe | Ascensão | Campeã (a mesma de antes) | Dano por segundo | Vida efetiva | Custo hoje |
|---|---|---|---|---|---|
| Druid | Oracle | Flameblast (cajado) | 3.636.539 | 119.328 | 545,2 Div e 5 peças raras |
| Druid | Shaman | Flameblast (varinha) | 3.314.012 | 104.333 | 598,6 Div e 6 peças raras |
| Duelist | Knight | Flameblast (varinha) | 1.711.745 | 123.676 | 548,6 Div e 6 peças raras |
| Duelist | MasteratArms | Flameblast (varinha) | 1.846.626 | 128.628 | 548,6 Div e 6 peças raras |
| Huntress | Amazon | Flameblast (cajado) | 2.544.260 | 118.588 | 523,3 Div e 5 peças raras |
| Huntress | Ritualist | Flameblast (varinha) | 2.789.539 | 143.606 | 548,0 Div e 7 peças raras |
| Huntress | SpiritWalker | Flameblast (varinha) | 2.352.592 | 106.395 | 624,3 Div e 6 peças raras |
| Mercenary | GemlingLegionnaire | Flameblast (cajado) | 11.632.242 | 107.436 | 594,7 Div e 5 peças raras |
| Mercenary | Tactician | Flameblast (cajado) | 2.039.979 | 55.959 | 469,4 Div e 5 peças raras |
| Mercenary | Witchhunter | Flameblast (varinha) | 2.081.675 | 89.986 | 548,0 Div e 5 peças raras |
| Monk | AcolyteofChayula | Bonestorm (varinha) | 1.973.043 | 128.763 | 508,4 Div e 5 peças raras |
| Monk | Invoker | Flameblast (varinha) | 3.563.166 | 97.449 | 545,1 Div e 6 peças raras |
| Monk | MartialArtist | Flameblast (cajado) | 2.743.153 | 94.869 | 545,1 Div e 5 peças raras |
| Ranger | Deadeye | Flameblast (varinha) | 1.678.115 | 90.574 | 545,2 Div e 5 peças raras |
| Ranger | Pathfinder | Flameblast (varinha) | 2.498.841 | 128.914 | 544,8 Div e 5 peças raras |
| Shadow | Assassin | Flameblast (varinha) | 3.027.978 | 106.875 | 545,1 Div e 6 peças raras |
| Shadow | Infiltrator | Flameblast (varinha) | 2.253.266 | 130.841 | 544,7 Div e 6 peças raras |
| Sorceress | Chronomancer | Flameblast (varinha) | 3.706.041 | 137.896 | 595,1 Div e 6 peças raras |
| Sorceress | DiscipleofVarashta | Flameblast (cajado) | 2.801.830 | 105.845 | 545,1 Div e 6 peças raras |
| Sorceress | Stormweaver | Flameblast (cajado) | 2.973.069 | 126.038 | 595,1 Div e 5 peças raras |
| Warrior | SmithofKitava | Flameblast (varinha) | 2.580.635 | 101.232 | 545,1 Div e 6 peças raras |
| Warrior | Titan | Flameblast (varinha) | 3.672.349 | 101.527 | 545,1 Div e 6 peças raras |
| Warrior | Warbringer | Flameblast (varinha) | 2.141.209 | 100.439 | 545,1 Div e 6 peças raras |
| Witch | BloodMage | Flameblast (cajado) | 4.775.024 | 95.784 | 490,5 Div e 5 peças raras |
| Witch | Infernalist | Flameblast (varinha) | 3.674.370 | 104.876 | 443,4 Div e 6 peças raras |
| Witch | Lich | Flameblast (varinha) | 4.074.404 | 109.619 | 440,6 Div e 6 peças raras |

**Flameblast vence em 25 das 26.** Não tratei como erro nem escondi: é um aviso para investigar no jogo. **O dano da Gemling, 11,6 milhões, é mais que o dobro de qualquer outra** e é o número que mais precisa de prova.

## 6. Cobertura das mecânicas

| Mecânica | Categoria |
|---|---|
| Glory, Combo e cargas: juntar e gastar | comprovado na conta |
| Giant's Blood e outras regras que mudam o equipamento | comprovado na conta |
| Atributos por conjunto de armas | comprovado |
| Vida 1 (Chaos Inoculation) | comprovado na conta |
| Gatilhos (Cast on...) | comprovado |
| Runas forjadas (Legacy) e limite de uma | comprovado na conta; encaixe ocupado depende do jogo |
| Imunidade permanente x com condição | comprovado |
| Impale | estimativa do app; o Path of Building não calcula |
| Infusão, explosão e outras partes da habilidade | estimativa, com aviso na tela |
| Parried e Greentusk | depende do jogo |
| Sandblast sempre ligada | depende do jogo |
| Whirlwind Lance com Twister | depende do jogo |
| Repetição de magia | depende do jogo; fora do motor |
| Squire | não é calculado, o app avisa |

A lista de como testar cada uma no jogo está em `docs/interacoes-a-testar.md`.

## 7. Evidências da interface

Em `docs/evidencias-mercado/`:

| Tela | O que prova |
|---|---|
| `tela-gatilho-gemas-desligadas.jpg` | Lich com gatilho e marcas sem atributo |
| `tela-repeticao-fora-da-conta.jpg` | Infernalist com os dois avisos de estimativa |
| `tela-pedido-opcoes.jpg` | Pedido do personagem de teste |
| `tela-pedido-infiltrator.jpg` | Pedido em outra classe, com as perdas |
| `tela-personagem-atualizado.jpg` | "Já fiz esta troca" |
| `tela-sandblast-reforco.jpg` | Assassin com o papel certo da Sandblast |

"Melhorar" foi até o fim pela tela na Lich, no Infiltrator, na Infernalist e no personagem de teste. As builds novas foram conferidas na tela em Knight, Chronomancer, Assassin, Amazon e Smith of Kitava.

## 8. Tempo de processamento

| Parte | Tempo |
|---|---|
| 24 buscas que cortaram a melhor build | 56 min |
| 124 armas com regra especial | 3 h 43 min |
| Campanhas (242) | 42 min |
| Endgame das 26 ascensões | 2 h 31 min |
| Refazer duas ascensões com a build antiga | 8 min |
| **Total** | **8 h, até 22 buscas ao mesmo tempo** |

## 9. Arquivos modificados

Em relação à 0.3.4: 548 arquivos.

- **Resultados e dados do motor:** 465 arquivos em `otimizador/`.
- **Testes:** 24 arquivos.
- **Guias e documentos:** `guias/gerados.js`, 1 em `dados/`, 5 documentos e 13 telas em `docs/`.
- **Código (36):** `app/app.js`, `app/estilo.css`, `motor/caminho.js`, `motor/combinar.js`, `motor/explicar.js`, `motor/janelas.js`, `motor/objetivos.js`, `motor/ofertas.js`, `otimizador/acertar-ordem.js`, `otimizador/alcance.js`, `otimizador/aplicar-recalculo.js`, `otimizador/comparar-endgame.js`, `otimizador/comparar-recalculo.js`, `otimizador/lista.js`, `otimizador/madrugada.js`, `otimizador/migrar.js`, `otimizador/montar-guias.js`, `otimizador/ordem.js`, `otimizador/recalcular-lista.js`, `otimizador/validade.js`, `pob/grilo-alcance.lua`, `pob/grilo-arvore.lua`, `pob/grilo-ciclo.lua`, `pob/grilo-migrar.lua`, `pob/grilo-mudar.lua`, `pob/grilo-ofertas.lua`, `pob/grilo-otimizar.lua`, `pob/grilo-pedidos.lua`, `pob/grilo-rotacao.lua`, `pob/grilo-unicos.lua`, `scripts/mercado.mjs`, `scripts/ninja.mjs`, `scripts/ofertas.mjs`, `scripts/partes.mjs`, `scripts/pedidos.mjs`, `scripts/servidor.mjs`.

## 10. Commit

Branch `mercado-e-migracao`. Commit do resultado conferido: `ff24695`. A branch principal não foi tocada.

## 11. Recomendações

1. **Não publicar ainda.** Primeiro, uma busca sua no mercado real, para confirmar as correções da busca anterior.
2. Testar no jogo, nesta ordem: Spell Echo (muda builds de magia de todas as classes), Sandblast (17 builds) e Parried com Greentusk.
3. Se cada repetição acertar com dano inteiro, pôr isso no motor e recalcular as builds de magia, inclusive o endgame.
4. Conferir no jogo a Gemling de 11,6 milhões antes de alguém gastar cerca de 595 Divines nela.

## Fontes

- https://poe2db.tw/us/Parried
- https://poe2db.tw/us/Parry
- https://poe2db.tw/us/Legacy_of_Shiversting
- https://poe2db.tw/us/Runes
- Preços: poe.ninja, noite de 25/12/2026
