---
name: poe2-itens
description: Conhece os itens únicos e os atributos de item de Path of Exile 2 (raros, joias, runas, frascos, amuletos) pelo que cada linha PRECISA, DÁ e AUMENTA, e cruza com a habilidade, a árvore e a ascensão. Use sempre que for sugerir, procurar ou avaliar um item, montar o equipamento de uma build, responder "que item comprar", "esse único serve", "o que falta para a build funcionar", ou quando uma condição da build não tem fonte na árvore. Trabalha junto com poe2-arvore e poe2-personagens.
---

# Itens do PoE 2

Um item bom é o que fecha a corrente da build, não o que tem o maior número sozinho. "20% de chance de ganhar carga de frenesi ao matar" vale ouro numa build de Eviscerate e nada numa de magia. Por isso o catálogo guarda, para cada linha de item, o que ela precisa, dá e aumenta, no mesmo vocabulário da árvore e das gemas.

## Como consultar

Na raiz do projeto Grilo Build Lab:

```
node scripts/consultar-etiquetas.mjs --habilidade "<habilidade>" --ascensao "<ascensão>" --parte itens
node scripts/consultar-etiquetas.mjs --etiqueta <etiqueta> --parte itens
node scripts/consultar-etiquetas.mjs --peca "<nome do único>"
```

Atributos de item aparecem com o texto no valor máximo (o catálogo guarda o texto, não a rolagem).

## O que fazer com a resposta

1. **Primeiro o que falta:** condições da habilidade que nem a árvore nem a ascensão dão. Item é a fonte mais cara, então use para o que não tem outra saída.
2. **Depois o que multiplica:** linhas que aproveitam o que a build já faz (gastar frenesi, congelar, Stealth...).
3. **Únicos que mudam regra:** leia o item inteiro com `--peca`. Um único pode desligar outra peça (atributo, Espírito, resistência); confira a troca inteira antes de sugerir.
4. **Preço e disponibilidade:** vêm do poe.ninja e do mercado oficial, pelo app. O catálogo não sabe preço.
5. **O número vem do Path of Building:** meça a troca no cálculo, com o item inteiro, não só a linha que interessa.

## Cuidados

- Confira o texto antes de afirmar. Etiqueta que não bate com o texto é erro do gerador.
- Linhas não entendidas estão em `naoEntendidas`; não invente o efeito delas.
- Patch novo: `node scripts/gerar-etiquetas.mjs` e `node testes/testar-etiquetas.js`.
