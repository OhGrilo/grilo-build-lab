# Grilo Build Lab: análise de melhorias

Data: 22 de dezembro de 2026. Versão analisada: 0.3 (patch 1.0 do jogo, Path of Building PoE2 0.26.0).

## 1. O que a ferramenta já faz bem

- **Cálculo de verdade, não opinião.** Toda sugestão passa pelo Path of Building rodando sem janela. Cada ponto da árvore, cada suporte e cada peça entram porque mediram ganho.
- **Mecânica antes de número.** As camadas de etiquetas (o que cada peça precisa, dá e aumenta), as ligações entre pontos distantes, os pacotes de keystone que mudam regra (Giant's Blood, Chaos Inoculation e os outros seis) e a volta completa de quem gasta recurso fazem a conta respeitar o jogo.
- **Para leigo.** Passo a passo por fase da campanha, texto em português, PDF para o celular, busca no mercado pronta com os valores certos.
- **Campanha e endgame separados.** A build fácil leva até o fim da campanha; a aba Endgame mostra a mais forte da ascensão com itens de topo, o que trocar na árvore pagando ouro e a escada de peças do econômico ao máximo.

## 2. Onde a ferramenta ainda perde do jogador experiente

Base: recálculo completo de 22 de dezembro, com 338 combinações de ascensão e arma e a build de endgame das 26 ascensões.

**O achado mais importante: o app quase não diferencia as ascensões.** Em cada arma, a mesma habilidade ganha em quase todas elas:

| Arma | Habilidade que ganha | Em quantas das 26 ascensões |
|---|---|---|
| Arco | Rain of Arrows | 26 |
| Maça de uma mão | Sunder | 26 |
| Cetro | Firestorm | 26 |
| Cajado | Firestorm | 26 |
| Varinha | Firestorm | 26 |
| Talismã | Oil Barrage | 26 |
| Adagas | Dagger Stab | 25 |
| Besta | Plasma Blast | 24 |

Na lista de campanha, arco com Rain of Arrows é a primeira opção até para Knight e Blood Mage. No endgame, Firestorm ganha em 10 das 26 ascensões. Isso não é retrato do jogo. Para Rain of Arrows já se sabe a causa: o cálculo supõe o máximo de acertos no mesmo alvo. Firestorm, também de área com vários impactos, é o próximo suspeito, ainda não conferido. Enquanto isso não for corrigido, a comparação dentro da mesma habilidade é confiável, e a comparação entre habilidades diferentes é só um indício.

**Comparação com um personagem real.** No Duelist Master at Arms, a DaCyclussy do poe.ninja aparece com 247 mil de dano por segundo. A Eviscerate do app, com Giant's Blood e itens de topo, dá 244 mil batendo sem parar, que é como o poe.ninja mostra. Contando o tempo de juntar as cargas que ela gasta, dá 72 mil. O app usa o segundo número para escolher.

**O salto do endgame.** Na mediana das 26 ascensões, a build de endgame tem 4,2 vezes o dano e 3 vezes a vida efetiva da build de campanha. Em 23 delas o app sugere trocar de arma ou habilidade. São itens raros com os melhores atributos no máximo, peças quase impossíveis de achar: é o teto, não o que a pessoa terá na primeira semana.

Os outros pontos:

1. **Itens únicos e joias únicas no endgame.** A escada só usa raros. Mageblood, Astramentis, Prism of Belief, suportes de linhagem: o app lista alguns em "Itens e joias", mas eles não entram na disputa do endgame. É a maior fonte de dano que falta.
2. **O que o Path of Building não vê.** Impale sai zerado, projéteis que acertam o mesmo alvo contam como um, granadas que gastam carga de frasco não têm espera medida, suportes com condição (Combo, Rage) mostram o golpe e não a volta. Quando a mecânica da build depende disso, a nota engana.
3. **Busca gulosa.** A árvore é montada um ponto por vez. Os pares e os pacotes corrigem os casos conhecidos, mas um conjunto de três ou mais pontos que só rende junto ainda pode ficar de fora.
4. **Só duas finalistas por arma.** A triagem leva ao fim as duas melhores habilidades da arma. Uma habilidade que só brilha com a árvore certa pode ser descartada na triagem, que usa a árvore da ascensão nua.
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
1. **Únicos na escada do endgame.** Para cada peça, testar também os únicos que a base aceita (o Path of Building já tem a lista), e deixar o único entrar quando a nota sobe. Mostrar o preço do poe.ninja ao lado, sem deixar o preço decidir.
2. **Conferência contra o poe.ninja.** Um teste que pega os 20 personagens mais fortes de cada ascensão, mede todos no Path of Building do app e compara com a build do endgame do app. Toda versão nova roda isso e mostra em quantas ascensões o app ganha, empata ou perde, e por quê. É a única forma honesta de saber se a ferramenta melhora.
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
- **Versão do Path of Building.** O cálculo depende de uma cópia fixa do Path of Building PoE2 (MIT). Cada versão nova pode mudar números; o teste de conferência do item 2 mostra isso antes de a pessoa ver.
- **Expectativa.** Um número de dano por segundo passa confiança. O guia precisa continuar dizendo onde o cálculo é estimativa e o que ele não mede.
