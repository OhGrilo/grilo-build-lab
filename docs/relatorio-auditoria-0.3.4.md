# Auditoria da versão 0.3.4

25/12/2026. Dados do jogo 1.0.0C. Publicação autorizada pelo dono do projeto. Este relatório diz o que mudou, o que foi conferido, o que não foi e os defeitos que continuam.

## 1. Veredito

- A 0.3.4 conserta um defeito grave da 0.3.3: a análise de "Melhorar a build atual" e "Mudar minha build" parava com erro.
- As builds prontas e os endgames são **os mesmos da 0.3.3**. O motor da busca não mudou nesta versão.
- **Há dois defeitos conhecidos nas builds prontas** (seção 4). As correções existem numa branch separada e ficaram de fora porque exigem recalcular o endgame.
- Nenhum número deste relatório foi medido dentro do jogo.

## 2. O defeito da 0.3.3

| | |
|---|---|
| O que acontecia | O cálculo parava no meio e nenhum resultado aparecia |
| Causa | A função que distribui atributos passou a aceitar só um número, uma tabela ou nada. Cinco chamadas antigas ainda mandavam `true` |
| Quando entrou | Na própria 0.3.3 (`f3333b3`) |
| Por que passou | As suítes conferiam as builds prontas, não a análise de um personagem real |
| Prova | Cinco personagens reais no modo completo: nenhum terminou na 0.3.3 |
| Correção | As cinco chamadas em `pob/grilo-mudar.lua` e `pob/grilo-apice.lua` |
| Teste | `testes/testar-melhorar.js`: 5 falhas na 0.3.3, nenhuma na 0.3.4 |

O teste novo lê o código. Ele pega este erro, mas não roda a análise inteira.

Medições com o código corrigido, sem lista de preços, contra chefe:

| Personagem | Modo | Dano antes | Dano depois | Vida efetiva |
|---|---|---|---|---|
| Duelist, Master at Arms | completo | 183.509 | 324.935 | 102.818 → 107.606 |
| Duelist, Master at Arms | só itens | 183.509 | 399.774 | 102.818 → 97.385 |
| Shadow, Infiltrator | completo | 182.494 | 176.310 | 14.961 → 20.095 |
| Shadow, Infiltrator | só itens | 182.494 | 419.808 | 14.961 → 14.888 |
| Witch, Infernalist | completo | 270.631 | 821.155 | 14.719 → 14.684 |
| Witch, Infernalist | só itens | 270.631 | 843.931 | 14.719 → 14.867 |
| Warrior, Titan | completo | 91.907 | 91.314 | 24.227 → 26.705 |
| Warrior, Titan | só itens | 91.907 | 98.976 | 24.227 → 23.131 |
| **Witch, Lich** | completo | 853.965 | **835.227** | 138.460 → **131.857** |
| **Witch, Lich** | só itens | 853.965 | **829.442** | 138.460 → **123.952** |

**A Lich piorou nos dois números.** O app trocou a peça da segunda mão por outra com resistência a fogo e raio. Pode ser para cobrir resistência que faltava, mas isso não foi confirmado. A Lich foi medida no código da branch, que tem o mesmo conserto.

## 3. O que entrou de novo

| Novidade | Conferido | Não conferido |
|---|---|---|
| Filtro de drops com preços | 31 verificações, em pasta de teste | Se o jogo aceita o arquivo |
| Janelinha do Ctrl+C | No jogo, com item do inventário | Item no chão |
| Atualizar agora | 22 verificações: arquivo trocado, falha no meio, caminho proibido | Uma troca de versão feita por um usuário |
| Únicos em Melhorar | Medido em Duelist, Shadow e Witch; tela completa no Duelist | Tela completa nas outras classes |

### Segurança, pela leitura do código

- **Atualizar agora:** só roda com clique. Baixa do repositório oficial, confere o SHA-256 de cada arquivo antes de trocar e volta atrás se falhar. Não toca nos personagens salvos nem nos programas do pacote. Limite: a impressão digital vem do mesmo lugar que os arquivos. Ela protege de download corrompido, não de uma conta do GitHub invadida.
- **Janelinha:** lê a área de transferência só quando o jogo está na frente. Não aperta tecla, não lê a tela nem a memória do jogo. Vem desligada.
- **Mercado:** nos raros, a janelinha usa a mesma parte do site que a Grinding Gear Games não libera para programas de fora. Faltava avisar isso na tela dela. **O aviso foi posto nesta auditoria.** O app obedece aos limites do site e para se aparecer verificação "sou humano".
- **Filtro:** grava só o `PQP.filter` e se recusa a trocar um arquivo com esse nome que não seja dele.
- **Dados pessoais:** nenhum e-mail, nome de usuário do computador ou senha nas mudanças. Personagens salvos ficam fora do pacote.

## 4. Defeitos conhecidos que continuam na 0.3.4

### 4.1. Ponto trancado na árvore

O Path of the Renegade só abre com Mutewind Agility, Brinerot Ferocity e Redblade Discipline. A busca tirava um deles e deixava o Renegade.

- **5 builds prontas não podem ser montadas como estão:** Knight com maça de duas mãos (Supercharged Slam), Knight com bastão (Tempest Bell), Tactician com maça de duas mãos (Sunder), Titan com espada de duas mãos (Worldcutter) e Titan com talismã (Furious Slam).
- Em outras builds a árvore final está certa, mas a ordem manda pegar o Renegade cedo demais. São 30 arquivos afetados, contando os dois casos e as finalistas.
- **Contorno:** pegue os três pontos antes.
- Correção na branch: 233 podas testadas, nenhuma falha, e 29 dos 30 arquivos consertados. Falta o endgame da Gemling.

### 4.2. Boa build descartada na busca automática

A busca descartava quem gasta carga e faz menos de metade do dano da volta, sem conferir se a habilidade que junta a carga se sustentava sozinha.

- Nos registros das 390 buscas, 20 tinham uma build descartada com nota maior que a campeã.
- Refazendo do zero dois casos: no Master at Arms de espada de duas mãos, a Eviscerate passa a vencer (dano de 51.404 para 92.930, vida efetiva de 48.527 para 33.914). No Assassin, vence a Sandblast (76.188 para 90.902).
- Parte do ritmo das cargas é estimada. A Eviscerate só perde da Worldcutter se as cargas vierem a cerca de 40% do previsto.
- **Contorno:** escolha a habilidade na lista em vez de "a melhor para esta ascensão".

### 4.3. Outras lacunas

- **A busca não chega em algumas boas builds** quando parte do zero: Skewer, Whirlwind Lance e Cyclone só aparecem porque vieram de cálculos antigos.
- **Da campanha ao endgame:** em 21 de 27 ascensões, o endgame usa outra build, e o app não calcula a passagem. Não desfaça a build atual antes de ter o conjunto novo inteiro.
- **Greentusk e troca entre três conjuntos de armas** não são calculados.
- Continuam valendo as incertezas da [auditoria da 0.3.2](relatorio-auditoria-0.3.2.md): chefe parado, veneno, Impale, Summon Squire, joias únicas.

## 5. Testes

Feitos numa cópia limpa do repositório, no mesmo estado que foi publicado.

| Suíte | Resultado |
|---|---|
| 20 suítes rápidas | todas passaram |
| Builds e guias (`testar-escolhas.js`) | 67.776 verificações, 0 falhas |
| Atributos | 7.079, 0 falhas |
| Árvore ligada | 6.123, 0 falhas |
| Fontes dos efeitos | 2.764, 0 falhas |
| Endgames abertos | 27 de 27 |
| Buscas inteiras refeitas (`testar-busca.js`) | 93, 0 falhas |
| Melhorar pela tela, com um personagem real de nível 94 | terminou em menos de 2 minutos, sem erro no navegador |
| Filtro pela cópia limpa | arquivo criado com os preços do dia, em pasta de teste |
| Pedido vindo de outro site para o app | recusado |

A suíte dos pontos trancados não faz parte desta versão. Rodada aqui, ela acusaria os defeitos da seção 4.1.

### Depois de publicar

O arquivo foi baixado do GitHub e conferido:

- os 2.933 arquivos do pacote têm a mesma impressão digital da lista publicada;
- o app abre com os programas do próprio pacote, e os 27 endgames ficam abertos;
- **Atualizar agora**, com a internet de verdade: numa cópia com 4 arquivos velhos ou apagados, ele baixou os 4 em 0,6 segundo, terminou igual à versão publicada e não tocou nos dados da pessoa. O clique no botão e a reabertura do app só poderão ser vistos quando sair a próxima versão.

## 6. Próximos passos sugeridos

1. Juntar as correções da branch e recalcular os endgames.
2. Investigar a troca ruim da Lich.
3. Pôr nas suítes uma análise completa de um personagem de teste, para um erro como o da 0.3.3 não passar de novo.
4. Confirmar no jogo o filtro e o Ctrl+C no chão.
