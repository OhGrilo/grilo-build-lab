# PQP: análise de melhorias

Data: 22 de dezembro de 2026. Versão analisada: 0.3 (patch 1.0 do jogo, Path of Building PoE2 0.26.0).

## 1. O que a ferramenta já faz bem

- **Cálculo de verdade, não opinião.** Toda sugestão passa pelo Path of Building rodando sem janela. Cada ponto da árvore, cada suporte e cada peça entram porque mediram ganho.
- **Mecânica antes de número.** As camadas de etiquetas (o que cada peça precisa, dá e aumenta), as ligações entre pontos distantes, os pacotes de keystone que mudam regra (Giant's Blood, Chaos Inoculation e os outros seis) e a volta completa de quem gasta recurso fazem a conta respeitar o jogo.
- **Para leigo.** Passo a passo por fase da campanha, texto em português, PDF para o celular, busca no mercado pronta com os valores certos.
- **Campanha e endgame separados.** A build fácil leva até o fim da campanha; a aba Endgame mostra a mais forte da ascensão com itens de topo, o que trocar na árvore pagando ouro e a escada de peças do econômico ao máximo.

## 2. Onde a ferramenta ainda perde do jogador experiente

Base: recálculo completo de 23 de dezembro (versão 0.3.2), com 390 combinações de ascensão e arma.

**A mesma habilidade ainda repete em algumas armas.** Na versão 0.3.1 a repetição vinha quase toda de conta errada. Hoje está assim:

| Arma | Habilidade que mais ganha | Em quantas das 26 ascensões | Habilidades diferentes que ganham |
|---|---|---|---|
| Arco | Snipe | 26 | 1 |
| Besta | Plasma Blast | 18 | 4 |
| Lança | Explosive Spear | 14 | 5 |
| Bastão de combate | Tempest Bell | 11 | 4 |
| Adagas | Viper Strike | 17 | 4 |
| Duas espadas | Skewer | 22 | 2 |
| Duas maças | Rolling Slam | 15 | 3 |
| Espada de uma mão | Sword Slash | 18 | 2 |
| Espada de duas mãos | Worldcutter | 14 | 4 |
| Maça de uma mão | Rolling Slam | 20 | 3 |
| Maça de duas mãos | Supercharged Slam | 18 | 3 |
| Talismã | Oil Barrage | 24 | 3 |
| Cajado | Flameblast | 25 | 2 |
| Varinha | Flameblast | 24 | 2 |
| Cetro | Skeletal Brute | 13 | 4 |

A Flameblast foi investigada: o patch 1.0.0 tirou a recarga dela, e a conta feita à mão confere. Repetição é aviso para investigar, não erro. Entre todas as armas, a melhor build de cada ascensão já varia bastante.

**O endgame ainda não foi recalculado com as contas novas.** Por isso a aba saiu da 0.3.2. Os números abaixo são da conta antiga.

**O salto do endgame.** Na mediana das 26 ascensões, a build de endgame tem 4,2 vezes o dano e 3 vezes a vida efetiva da build de campanha. Em 23 delas o app sugere trocar de arma ou habilidade. São itens raros com os melhores atributos no máximo, peças quase impossíveis de achar: é o teto, não o que a pessoa terá na primeira semana.

Os outros pontos:

1. **Joias únicas no endgame.** Os itens únicos já disputam cada peça com o melhor raro. As joias únicas ainda aparecem só em "Itens e joias", medidas uma a uma.
2. **O que o Path of Building não vê.** Impale sai zerado, projéteis que acertam o mesmo alvo contam como um, granadas que gastam carga de frasco não têm espera medida, suportes com condição (Combo, Rage) mostram o golpe e não a volta. Quando a mecânica da build depende disso, a nota engana.
3. **Busca gulosa.** A árvore é montada um ponto por vez. Os pares e os pacotes corrigem os casos conhecidos, mas um conjunto de três ou mais pontos que só rende junto ainda pode ficar de fora.
4. **Finalistas por arma.** Doze habilidades são testadas com a ascensão inteira e metade da árvore. As duas ou três melhores fazem a conta completa. Uma que só renda com a árvore inteira ainda pode ficar de fora.
5. **Nota única.** A nota soma dano e vida efetiva com pesos fixos. Para mapa, chefe ou conteúdo de alto nível os pesos deveriam ser outros; hoje a aba de conjuntos tem um foco, o resto não.

## 3. Problemas de produto

- **Tempo.** Uma combinação nova leva de 10 a 20 minutos, porque os pacotes de keystone também são testados. Recalcular tudo levou cerca de 13 horas e meia neste computador. Quem baixa o app tem as 351 combinações prontas, mas qualquer mudança no motor obriga a recalcular tudo.
- **Texto de item em inglês.** As linhas das peças aparecem como o jogo as escreve em inglês. Para quem joga em português, a busca no mercado funciona, mas ler a sugestão exige traduzir.
- **Pacote de 83 MB e sem atualização automática.** Cada versão nova é baixar o zip de novo. O app só avisa no rodapé que saiu uma nova.
- **Sem medida de uso.** Não há como saber o que as pessoas clicam, onde travam ou que combinação pedem e não existe. Isso é por desenho (privacidade), mas tira a base para decidir prioridades.
- **Dependência de quatro fontes externas** (PoE2DB, Path of Building, poe.ninja e o site de troca). Cada patch do jogo pode quebrar o cálculo até alguém atualizar os dados e o Path of Building.

## 4. O que fazer, em ordem

### Curto prazo

0. **Corrigir a contagem de acertos das habilidades de área.** Medir quantos projéteis ou impactos acertam de fato um chefe parado, habilidade por habilidade, começando por Rain of Arrows, Firestorm, Plasma Blast, Sunder e Oil Barrage. Depois, refazer a triagem. É o que mais muda a qualidade das sugestões, e vem antes de qualquer função nova.
1. **Joias únicas no endgame.** Pôr as joias únicas na mesma disputa das outras peças, contando os pontos para chegar ao encaixe.
3. **Tradução das linhas de item.** O dicionário PoE2DB já existe no sentido português → inglês (para colar itens). Virar ao contrário e mostrar as duas línguas na sugestão.
4. **Cálculo novo mais rápido.** Mostrar primeiro um resultado parcial, sem os pacotes de keystone, e completar depois.

### Médio prazo

5. **Fases do endgame.** Hoje a fase final é "nível 80 a 90". Dividir em mapas iniciais, mapas altos e chefes finais, com a nota pesada de outro jeito em cada uma, e a escada de itens distribuída pelas fases.
6. **Triagem com árvore.** Levar ao fim quatro habilidades por arma em vez de duas, ou fazer a triagem com uma árvore rápida de 30 pontos, para a habilidade que depende da árvore não cair cedo.
7. **Pares de três.** Depois da busca gulosa, testar trocas de blocos: tirar os três pontos que menos renderam e pôr qualquer trio de notáveis vizinhos. Isso pega conjuntos que só valem juntos.
8. **Mecânicas que o Path of Building não mede.** Para Impale, cargas de frasco e projéteis, uma camada própria de estimativa, sempre marcada como estimativa no guia, com a suposição escrita.

### Longo prazo

9. **Serviço de cálculo compartilhado.** Um servidor que calcula as combinações uma vez e serve para todo mundo, para o app no PC ficar leve e a atualização ser imediata. Precisa de dinheiro para a máquina e muda o modelo de distribuição.
10. **Atualização automática dos dados por patch** (PoE2DB, árvore, gemas e Path of Building) com os testes rodando antes de publicar.
11. **Importar o personagem do jogo direto** pela conta, em vez de colar o link do poe.ninja, quando a GGG oferecer isso para PoE2.

## 5. Riscos a vigiar

- **Licença.** Os dados do PoE2DB são CC BY-NC-SA: o app não pode ser vendido nem ter anúncio. Qualquer plano de ganhar dinheiro exige trocar a fonte de dados.
- **Site de troca.** A busca comum só abre o site oficial no navegador da pessoa. Nada compra sozinho. O botão que acha a melhor peça consulta o site direto, só no clique e dentro do limite. A Grinding Gear Games não autoriza esse uso, então ele pode ser bloqueado; por isso o app avisa antes.
- **Versão do Path of Building.** O cálculo depende de uma cópia fixa do Path of Building PoE2 (MIT). Cada versão nova pode mudar números; os testes do projeto mostram isso antes de a pessoa ver.
- **Expectativa.** Um número de dano por segundo passa confiança. O guia precisa continuar dizendo onde o cálculo é estimativa e o que ele não mede.
