---
name: poe2-personagens
description: Conhece classes, ascensões, habilidades e suportes de Path of Exile 2 pelo que cada um PRECISA (cargas, Glory, Combo, Rage, Stealth, inimigo congelado...) e DÁ, e cruza com a árvore e os itens para montar ou explicar uma build. Use sempre que alguém disser classe, ascensão, arma ou habilidade ("Duelist Master at Arms de espada com Eviscerate"), pedir build do zero, perguntar por que uma habilidade não funciona, que suporte usar, ou o que uma ascensão muda, mesmo que só cite o nome de uma gema. Trabalha junto com poe2-arvore e poe2-itens.
---

# Personagens do PoE 2: classe, ascensão, habilidades e suportes

Muitas habilidades só funcionam com uma condição: o Eviscerate gasta cargas de frenesi, o Eclipse precisa de Darkness, as habilidades "Conditional" pedem Glory ou Combo. O Path of Building calcula como se a condição estivesse sempre cumprida. Por isso, antes de qualquer número, veja o que a habilidade precisa e quem dá isso.

## Montar ou conferir uma build

Com classe, ascensão, arma e habilidade em mãos, na raiz do projeto:

```
node scripts/consultar-etiquetas.mjs --habilidade "<habilidade>" --ascensao "<ascensão>" --parte tudo
```

A resposta tem três blocos. Use nesta ordem:

1. **PRECISA DE:** cada condição da habilidade e quem dá, separado por árvore, ascensão, suporte, item único e atributo de item. Toda condição precisa de uma fonte escolhida. Prefira a fonte que também aproveita outra coisa da build. Sem fonte possível: diga que a habilidade não se sustenta.
2. **DÁ:** o que a habilidade faz acontecer e quem aproveita. Daqui saem os pontos da árvore, suportes e itens que multiplicam a corrente.
3. **LAÇOS:** combinações que se alimentam sozinhas. Exemplo encontrado pelo catálogo, sem caso escrito à mão: Eviscerate desmembra → Frenzied Slicing dá carga de frenesi ao desmembrar → Eviscerate gasta frenesi. Comece por eles.

Depois:

4. **Suportes:** confira no texto se o suporte aceita a habilidade (tipo, arma, "Cannot Support..."). O catálogo liga pelo que precisa e dá; a compatibilidade é regra do jogo.
5. **Ascensão:** leia todos os pontos da ascensão com `--peca`. Ascensão muda regra (Sanguimancy paga com vida, Giant's Blood triplica requisito de arma); a corrente tem que passar por ela.
6. **Medir:** o dano e a defesa vêm do Path of Building (`pob/grilo-otimizar.lua`). Para habilidade com condição, o dano que vale é o por ciclo (juntar a carga, gastar, repetir), não o "sem parar" que a tela mostra.

Para uma etiqueta só: `node scripts/consultar-etiquetas.mjs --etiqueta carga:frenesi`.

## Cuidados

- O papel de cada peça (quem mata, quem prepara, quem sustenta) segue a skill `entender-build-poe2`. Esta skill dá as ligações; aquela dá o porquê.
- Confira o texto antes de afirmar. Etiqueta que não bate com o texto é erro do gerador: avise e corrija `scripts/gerar-etiquetas.mjs`.
- O que o catálogo não entendeu está em `naoEntendidas`. Não preencha com suposição.
- Patch novo: `node scripts/gerar-etiquetas.mjs` e `node testes/testar-etiquetas.js`.
