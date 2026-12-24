## O que mudou na 0.3.3

**Tudo foi recalculado:** as 26 ascensões, com 15 opções de arma cada, e o endgame de todas.

### A aba Endgame voltou
- Mostra a build mais forte de cada ascensão com os melhores itens, incluindo únicos, e a ordem de troca das peças.
- Só aparece se foi calculada com o mesmo motor, o mesmo patch e as mesmas builds que estão no app. Se algo não bater, ela fica fechada e diz o motivo.

### Contas corrigidas
- **Atributos:** a 0.3.2 dizia que não faltava nada em 285 builds que pediam mais Força, Destreza ou Inteligência do que tinham. Agora a conta inclui equipamento, gemas, buffs e conjuntos de armas, e nenhuma build pede o que não tem.
- **Varinha e cajado:** estavam subestimados. O dano subiu 48% e 43% na mediana.
- **Efeitos sem fonte:** bônus que dependem de veneno, congelamento e parecidos só contam quando a build consegue criar o efeito.
- **Itens de referência:** saíram combinações de atributos que não existem no jogo.
- No geral, o dano mediano ficou igual e a defesa caiu 4%.

### Guia corrigido
- Pontos grátis de ascensão, como o Sanguimancy da Blood Mage, não são mais cobrados em nenhum caminho.
- Na Ritualist, o passo a passo mostrava um ponto diferente do calculado.
- O app não oferece mais um "outro caminho" que pede atributo que falta.

### Testes
São 18 conjuntos, todos passando. Só a conferência das builds e dos guias faz 67.776 verificações. O relatório completo está em [relatorio-auditoria-0.3.2.md](https://github.com/OhGrilo/grilo-build-lab/blob/main/docs/relatorio-auditoria-0.3.2.md).

### O que ainda não está pronto
- **Flameblast vence o endgame em 25 das 26 ascensões.** Conferimos com os números do jogo: ela é mesmo a mais forte na conta. Se quiser outra, escolha a arma e a habilidade.
- Os números do endgame são o teto: chefe parado e peças quase impossíveis de achar.
- Summon Squire e Impale não são calculados. Joias únicas ainda não disputam o endgame.
- A busca de itens únicos no mercado ainda vai ser melhorada.

O **PQP (Poe que Pariu)** é o novo nome do Grilo Build Lab.

Planejador de builds de Path of Exile 2, em português. Gratuito, roda no seu computador e não pede senha nem a sua conta do jogo.

## Como instalar

1. Baixe o **PQP-….zip**, logo abaixo em **Assets**. Os arquivos "Source code" não servem para usar o app.
2. Clique com o botão direito no arquivo, **Extrair tudo**, e escolha uma pasta fácil, por exemplo `C:\PQP`.
3. Dê dois cliques em **Abrir PQP** e deixe a janela preta aberta.

O **Guia do PQP.pdf**, também abaixo, tem o passo a passo, a parte de segurança e a solução dos problemas comuns.

## Leia antes de usar

- **Baixe só desta página.** Se alguém mandar o app por outro link, não abra.
- O Windows pode mostrar "O Windows protegeu o computador", porque o app não tem assinatura digital paga. Clique em **Mais informações** e **Executar assim mesmo**.
- **Os números são estimativas** e as builds prontas não foram testadas dentro do jogo. Use para comparar opções.
- **A mesma habilidade pode repetir em várias ascensões.** Isso acontece quando ela é mais forte no próprio jogo.
- O botão **Achar a melhor para mim** consulta o mercado oficial de um jeito que a Grinding Gear Games não autoriza para programas de fora. O app avisa antes, e o uso é opcional. Dá para fazer a mesma conta colando a página.

Projeto de fãs, sem ligação com a Grinding Gear Games.
