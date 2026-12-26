# PQP: relatório da madrugada (25 para 26/12/2026)

**PARCIAL. O recálculo geral ainda está rodando.** Nada foi publicado nem enviado ao GitHub. Nenhuma consulta foi feita ao mercado real. O app publicado continua na 0.3.4.

## 1. O que foi feito

| Etapa | Situação | Prova |
|---|---|---|
| 1. Motor de descoberta | Implementado e comprovado | Skewer deixou de ser cortada. Whirlwind Lance: 5º de 21 na lança da Amazon. Cyclone é mais fraca na conta, não cortada por erro. Interações incertas em `docs/interacoes-a-testar.md` |
| 2. Três especialistas | Parcial | Depois de "Já fiz esta troca", árvore, gemas, joias e peças são reavaliadas juntas. Não são três módulos separados |
| 3. Do zero ao endgame | Implementado e comprovado | Etapa intermediária e investimento máximo na tabela |
| 4. Migrações | Implementado e comprovado; ouro bloqueado | 21 rotas; Astramentis testada |
| 5. Mercado | Implementado e simulado | Só mercado simulado |
| 6. Quero exatamente isto | Implementado e comprovado | Personagem de referência e mais quatro classes |
| 7. Recálculo geral | Em andamento | 24 buscas prontas |
| 8. Auditoria | Em andamento | |

## 3. Defeitos encontrados e corrigidos

| Defeito | Efeito | Correção |
|---|---|---|
| Build de gatilho (Lich) perdia o gatilho ao melhorar | Toda sugestão zerava ou caía 55% | O grupo é remontado como a pessoa usa. Agora +28% a +39% |
| O "hoje" não contava a infusão da Comet, o "depois" contava | Infernalist ganhava 97,6% sem trocar nada | A mesma régua nos dois. Remontar sem trocar dá 0% em 5 classes |
| Gema sem atributo somava dano | Lich aparecia 12,8% mais forte do que é | Sai da conta, com aviso |
| Único sem preço sumia calado | Pedido dizia "sem fonte" | Aparece com o motivo |
| Opção vazia no pedido | "Opção 1" sem nada para fazer | Não aparece |
| "Imune a atordoamento" | A linha do jogo vale só para o atordoamento leve | Nome corrigido |
| "Tudo junto" igual aparecia como "mas menos" | Texto errado | "Mesmo resultado" |
| Spell Echo e Zarokh's Refrain | O Path of Building não soma as repetições, e o app sugeria tirar o suporte com ganho inflado | Estimativa à parte e aviso antes da troca. O motor de busca ainda não soma: nenhuma das 397 builds usa esses suportes |
