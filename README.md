# PQP: Poe que Pariu

Planejador de builds de **Path of Exile 2**, em português, para quem acha o Path of Building complicado. Funciona com qualquer classe que já tenha ascensão no jogo.

Você escolhe ou cola a sua build. O app lê a árvore, os itens e as habilidades, faz as contas e diz o que procurar.

## Instalar

O passo a passo completo, com os avisos, está no **[Guia do PQP.pdf](Guia%20do%20PQP.pdf)**.

1. Em **[Releases](https://github.com/OhGrilo/grilo-build-lab/releases/latest)**, baixe `PQP-<versão>.zip`. Ele já traz tudo o que o app precisa: não há nada para instalar.
2. Clique com o botão direito no arquivo, **Extrair tudo**, e escolha uma pasta fácil, por exemplo `C:\PQP` (evite o OneDrive).
3. Dê dois cliques em **Abrir PQP**. O app abre no navegador, em http://127.0.0.1:5173. Deixe a janela preta aberta enquanto usa; para fechar o app, feche essa janela.

Se o Windows avisar "O Windows protegeu o computador", clique em **Mais informações** e **Executar assim mesmo**. Se a página não carregar de primeira, espere alguns segundos e aperte F5. Baixe o app só desta página: ele nunca pede senha.

Saiu versão nova? O rodapé do app avisa: clique em **Atualizar agora**. Quem está na 0.3.3 ou antes ainda não tem o botão: baixe o .zip novo e extraia por cima da mesma pasta: seus personagens e contas continuam.

### Pelo Git (para quem vai mexer no código)

```powershell
winget install Git.Git
```
```powershell
winget install OpenJS.NodeJS.LTS
```
```powershell
winget install DEVCOM.LuaJIT
```

Feche o Terminal, abra de novo e baixe o projeto:

```powershell
git clone https://github.com/OhGrilo/grilo-build-lab C:\PQP
```

Para atualizar, rode `git pull` na pasta `C:\PQP`.

## Como usar

A tela inicial tem quatro caminhos:

| Quero… | Escolha |
|---|---|
| Criar um personagem novo | **Começar do zero** |
| Trocar de ascensão, arma ou habilidade | **Mudar minha build** |
| Continuar com a minha build e deixar ela mais forte | **Melhorar a build atual** |
| Saber o valor de um item que caiu no mapa | **Quanto vale meu item** |

### Começar do zero

1. Escolha classe, ascensão, arma e habilidade principal.
2. Diga em que nível você está, ou clique em **Vou começar agora**.
3. Siga a aba **Agora**: ela mostra o próximo ponto, as gemas e os itens daquele momento.

As outras abas mostram o passo a passo completo, a árvore desenhada, os itens e os conflitos. A aba **Endgame** mostra a build mais forte da ascensão para depois da campanha (a árvore se redistribui pagando ouro), o que mudar para chegar nela e a ordem de troca das peças, do econômico ao máximo, sem olhar o preço. Se a combinação ainda não foi calculada, clique em **Montar esta build** e espere de 10 a 20 minutos. Depois ela fica guardada.

### Mudar minha build

1. Abra o [poe.ninja](https://poe.ninja), menu **Builds**, procure o seu personagem e copie o endereço da página.
2. Cole no app e clique em **Ler minha build**.
3. Escolha a nova ascensão, arma ou habilidade.
4. Clique em **Ver se vale a pena** e espere de 2 a 5 minutos.

O app compara como você está hoje, como ficaria mudando e quanto renderia só melhorar a build atual.

### Melhorar a build atual

1. Cole o link do poe.ninja ou o código do Path of Building (nele, fica em **Import/Export Build**) e clique em **Ler minha build**.
2. Confira **Como esta build funciona**: o app diz qual habilidade mata, qual congela e o que liga tudo. Se a principal estiver errada, troque em **Habilidade principal**.
3. Clique em **Analisar minha build e achar os melhores itens** e espere uns 2 minutos (até 7 se o computador estiver com pouca memória livre).
4. Na aba **Itens e joias**, compare três colunas: como está hoje, custo-benefício e alto investimento.
5. Logo abaixo, **Máximo poder** mostra o teto da build trocando o conjunto todo: o que sai, de onde voltam os atributos que saíram junto e a ordem de troca em que nada desliga.

### Quanto vale meu item

1. No jogo, em inglês ou português, passe o mouse no item e aperte **Ctrl+C**. Cole no app. Em português, o app traduz o item para o inglês antes de medir.
2. Moedas, runas, essências, gemas e únicos: o valor aparece na hora (preço do poe.ninja).
3. Raros e mágicos: deixe marcados os atributos que importam e clique em **Ver itens parecidos**. O mercado oficial abre com os anúncios parecidos e o preço pedido em cada um.

### Enquanto você joga

Na tela **Quanto vale meu item**:

- **Filtro:** grava o `PQP.filter` na pasta do jogo, com os preços do dia. Escolha PQP em Opções, Filtro de Itens. O seu filtro antigo não é alterado.
- **Janelinha:** depois de ligada, **Ctrl+C** no item mostra LEVA, CONFERE ou LARGA e o preço por cima do jogo. Nos raros ela consulta o mercado oficial, com o mesmo aviso de risco abaixo. Vem desligada.

### Levar para o celular ou tablet

Em Começar do zero, Mudar minha build e Melhorar a build atual, o botão **Gerar PDF**, ao lado das abas, junta todas as abas num documento, com a árvore desenhada. Em uns 5 segundos o arquivo pronto vai para a pasta Downloads, sem pedir impressora. Depois é só mandar para o celular ou tablet.

### Comprar um item

1. No item sugerido, escolha quanto quer pagar e a moeda, e clique em **Buscar**. O mercado oficial abre com a busca preenchida. Entre na sua conta e passe pela verificação "sou humano", se aparecer.
2. Se não vier nada, clique em **Veio vazio?**, que faz uma busca mais aberta.
3. Em **Melhorar a build atual**, para saber qual comprar: escolha o valor e clique em **Achar a melhor para mim**, logo abaixo do Buscar. Na primeira vez, o app explica o risco: a Grinding Gear Games diz que programas de fora não devem usar essa parte do site, e o app só busca se você aceitar. Quem preferir não arriscar usa **Ou cole a página do mercado**, que faz a mesma conta. Em 10 a 30 segundos, o app traz os anúncios do mercado, mede cada um na sua build e diz a peça, o vendedor e o preço. O botão **Copiar mensagem para o vendedor** prepara o recado para colar no chat do jogo. O mercado deixa umas 5 buscas a cada 5 minutos; passou disso, o app pede para esperar.
4. Achou um item por conta própria? Copie e cole em **Achou uma peça? Veja antes de comprar**, depois clique em **Medir na minha build**. O app mostra quanto você ganha ou perde.

O app não compra nada nem entra na sua conta: quem decide é você.

## Como o app decide

1. Lê **a árvore inteira** e soma o que ela fortalece. Se a árvore acumula evasão, ele não pede armadura.
2. Descobre o papel de cada habilidade e protege as peças que fazem a build funcionar.
3. Testa itens, joias, passivas e suportes um a um e também em conjunto.
4. Dá prioridade ao dano em **Melhorar a build atual**, sem esquecer resistências e vida efetiva. Nos outros caminhos, equilibra dano e defesa.

## O que ele ainda não faz

- **Os números são estimativas** contra chefe. Use para comparar opções, não como o dano exato do jogo.
- **As builds prontas não foram testadas dentro do jogo.**
- **Impale é uma estimativa própria**, porque o Path of Building não calcula. Outros efeitos que ele não entende aparecem na lista "coisas que o cálculo não mede".
- **Alguns números são estimativas nossas**, porque o Path of Building não calcula: Impale, lacaios e a frequência de efeitos que dependem de condição.
- **O dano de lacaios** conta um lacaio só.
- **Os dados são do patch 1.0.0C**, de dezembro de 2026. Depois de um patch, precisam ser atualizados.

## Mexer no projeto

Abra a pasta `C:\PQP` no Claude Code e peça em português o que quer mudar. As instruções do projeto já vão junto.

- **Antes de mexer:** "traga a versão mais nova"
- **Quando terminar:** "envie minhas mudanças"

Cada um usa a própria cópia: a mudança só aparece para o outro depois de enviada e trazida. Os personagens que você lê ficam só no seu computador.

Detalhes técnicos: [LEIA-ME.md](LEIA-ME.md). Guia para a IA: [GUIA-PARA-IA.md](GUIA-PARA-IA.md).

## Fontes e licenças

Dados do jogo: [PoE2DB](https://poe2db.tw/us/) (CC BY-NC-SA 3.0, sem uso comercial). Cálculo: Path of Building PoE2 ([licença MIT](pob/LICENSE.md)). Personagens e preços: [poe.ninja](https://poe.ninja). Tradução do português: mercado oficial e [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2) (MIT). Path of Exile 2 é da Grinding Gear Games; este projeto é de fãs, gratuito, e não tem ligação com ela. Lista completa: [CREDITOS.md](CREDITOS.md). Código: [licença MIT](LICENSE).
