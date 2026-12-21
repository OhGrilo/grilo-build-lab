---
name: poe2-arvore
description: Conhece a árvore passiva inteira de Path of Exile 2 (pontos, notáveis, keystones e pontos de ascensão) pelo que cada ponto PRECISA, DÁ e AUMENTA, e como liga com habilidades, suportes e itens. Use sempre que for escolher, sugerir, conferir ou explicar pontos da árvore, montar uma build do zero, trocar ascensão ou keystone, ou quando alguém perguntar "que pontos pegar", "o que esse ponto faz", "por que esse ponto está aí", mesmo que a pessoa só cite uma classe, uma habilidade ou um ponto pelo nome. Trabalha junto com poe2-personagens e poe2-itens.
---

# Árvore passiva do PoE 2

Um ponto sozinho quase nunca explica a build. "15% de dano se gastou carga de frenesi" não vale nada sem alguém que gaste frenesi, e esse alguém não vale nada sem quem gere a carga. Por isso cada ponto do catálogo tem três listas, tiradas do próprio jogo:

- **precisa:** a condição para a linha valer (inimigo congelado, carga de frenesi, em Stealth, tipo de habilidade...).
- **dá:** o que a linha faz acontecer (congela, dá carga, dá Stealth, keystone...).
- **aumenta:** a regra do Path of Building que ela mexe (dano físico, crítico, requisito de atributo...).

Ligar o "precisa" de uma peça com o "dá" de outra é o que mostra a interação. Não escreva casos à mão: consulte.

## Como consultar

Na raiz do projeto Grilo Build Lab:

```
node scripts/consultar-etiquetas.mjs --habilidade "<gema principal>" --ascensao "<ascensão>" --parte arvore
node scripts/consultar-etiquetas.mjs --etiqueta <etiqueta> --parte arvore
node scripts/consultar-etiquetas.mjs --peca "<nome do ponto>"
```

`--parte tudo` cruza com gemas, suportes e itens (é o que se usa para montar build). `--json` dá a saída completa.

## O que fazer com a resposta

1. **Leia o "precisa" da habilidade principal.** Cada item precisa de pelo menos uma fonte na build. Se a consulta marcar "ninguém nesta parte dá isso", procure com `--parte tudo`; se ainda assim não houver, a habilidade não funciona como planejado e isso vai para a resposta.
2. **Leia o "dá" e quem aproveita.** São os pontos que multiplicam a corrente. Priorize os que aproveitam o que a build já faz, não os que exigem algo novo.
3. **Leia os laços.** Um laço (A dá X, B precisa de X e dá Y, A precisa de Y) é uma build que se sustenta sozinha. Ele vale mais que qualquer ponto isolado.
4. **Confira keystones e ascensão pelo texto.** Elas mudam regras (Giant's Blood triplica o requisito de atributo das armas; Resonance troca o tipo de carga). Leia a linha inteira com `--peca` antes de sugerir.
5. **O número vem do Path of Building.** O catálogo diz o que combina; quanto rende se mede no cálculo. Não estime dano pelo catálogo.

## Cuidados

- Etiqueta errada existe: confira o `texto` da linha antes de afirmar uma interação. Se a etiqueta não bate com o texto, a etiqueta está errada; avise e corrija o gerador.
- `naoEntendidas` e `semFonte` no catálogo listam o que ninguém conseguiu classificar e o que alguém precisa mas ninguém dá. Não invente nada para essas linhas: diga que não foram entendidas.
- Etiquetas sem nome em português (por exemplo `eu:Moving`, `eu:LowLife`) vêm direto do Path of Building: valem, só não foram traduzidas.

## Patch novo

Depois de atualizar o Path of Building em `pob/`, refaça o catálogo e rode os testes:

```
node scripts/gerar-etiquetas.mjs
node testes/testar-etiquetas.js
```

Teste falhando = o catálogo perdeu uma interação real. Corrija o gerador (`scripts/gerar-etiquetas.mjs`), nunca o teste.
