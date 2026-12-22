# Grilo Build Lab: análise de melhorias

Data: 21 de dezembro de 2026. Versão analisada: 0.3 (patch 1.0 do jogo, Path of Building PoE2 0.26.0).

## 1. O que a ferramenta já faz bem

- **Cálculo de verdade, não opinião.** Toda sugestão passa pelo Path of Building rodando sem janela. Cada ponto da árvore, cada suporte e cada peça entram porque mediram ganho.
- **Mecânica antes de número.** As camadas de etiquetas (o que cada peça precisa, dá e aumenta), as ligações entre pontos distantes, os pacotes de keystone que mudam regra (Giant's Blood, Chaos Inoculation e os outros seis) e a volta completa de quem gasta recurso fazem a conta respeitar o jogo.
- **Para leigo.** Passo a passo por fase da campanha, texto em português, PDF para o celular, busca no mercado pronta com os valores certos.
- **Campanha e endgame separados.** A build fácil leva até o fim da campanha; a aba Endgame mostra a mais forte da ascensão com itens de topo, o que trocar na árvore pagando ouro e a escada de peças do econômico ao máximo.

## 2. Onde a ferramenta ainda perde do jogador experiente

Medido no Duelist Master at Arms: o personagem DaCyclussy do poe.ninja faz 247 mil de dano por segundo; a build do app com itens comuns fazia 26 mil. Com a aba Endgame (itens de topo e Giant's Blood) o app chega a 244 mil na mesma habilidade. A diferença que sobrou vem destes pontos:

1. **Itens únicos e joias únicas no endgame.** A escada só usa raros. Mageblood, Astramentis, Prism of Belief, suportes de linhagem: o app lista alguns em "Itens e joias", mas eles não entram na disputa do endgame. É a maior fonte de dano que falta.
2. **O que o Path of Building não vê.** Impale sai zerado, projéteis que acertam o mesmo alvo contam como um, granadas que gastam carga de frasco não têm espera medida, suportes com condição (Combo, Rage) mostram o golpe e não a volta. Quando a mecânica da build depende disso, a nota engana.
3. **Busca gulosa.** A árvore é montada um ponto por vez. Os pares e os pacotes corrigem os casos conhecidos, mas um conjunto de três ou mais pontos que só rende junto ainda pode ficar de fora.
4. **Só duas finalistas por arma.** A triagem leva ao fim as duas melhores habilidades da arma. Uma habilidade que só brilha com a árvore certa pode ser descartada na triagem, que usa a árvore da ascensão nua.
5. **Nota única.** A nota soma dano e vida efetiva com pesos fixos. Para mapa, chefe ou conteúdo de alto nível os pesos deveriam ser outros; hoje a aba de conjuntos tem um foco, o resto não.

## 3. Problemas de produto

- **Tempo.** Uma combinação nova leva de 5 a 10 minutos; recalcular tudo leva horas. Quem baixa o app tem as 351 combinações prontas, mas qualquer mudança no motor obriga a recalcular tudo.
- **Texto de item em inglês.** As linhas das peças aparecem como o jogo as escreve em inglês. Para quem joga em português, a busca no mercado funciona, mas ler a sugestão exige traduzir.
- **Pacote de 83 MB e sem atualização automática.** Cada versão nova é baixar o zip de novo. Não há aviso dentro do app de que existe versão nova.
- **Sem medida de uso.** Não há como saber o que as pessoas clicam, onde travam ou que combinação pedem e não existe. Isso é por desenho (privacidade), mas tira a base para decidir prioridades.
- **Dependência de três fontes externas** (PoE2DB, Path of Building, poe.ninja e o site de troca). Cada patch do jogo pode quebrar o cálculo até alguém atualizar os dados e o Path of Building.

## 4. O que fazer, em ordem

### Curto prazo (uma a duas semanas de trabalho)

1. **Únicos na escada do endgame.** Para cada peça, testar também os únicos que a base aceita (o Path of Building já tem a lista), e deixar o único entrar quando a nota sobe. Mostrar o preço do poe.ninja ao lado, sem deixar o preço decidir.
2. **Conferência contra o poe.ninja.** Um teste que pega os 20 personagens mais fortes de cada ascensão, mede todos no Path of Building do app e compara com a build do endgame do app. Toda versão nova roda isso e mostra em quantas ascensões o app ganha, empata ou perde, e por quê. É a única forma honesta de saber se a ferramenta melhora.
3. **Tradução das linhas de item.** O dicionário PoE2DB já existe no sentido português → inglês (para colar itens). Virar ao contrário e mostrar as duas línguas na sugestão.
4. **Aviso de versão nova** no rodapé, lendo um arquivo pequeno do GitHub.

### Médio prazo (um a dois meses)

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
- **Site de troca.** A busca abre o site oficial no navegador da pessoa, sem login e sem automatizar compra. Se o app passar a consultar a API diretamente em volume, pode ser bloqueado.
- **Versão do Path of Building.** O cálculo depende de uma cópia fixa do Path of Building PoE2 (MIT). Cada versão nova pode mudar números; o teste de conferência do item 2 mostra isso antes de a pessoa ver.
- **Expectativa.** Um número de dano por segundo passa confiança. O guia precisa continuar dizendo onde o cálculo é estimativa e o que ele não mede.
