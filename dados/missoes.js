// Recompensas permanentes das missões da campanha, conferidas no PoE2DB em 18/12/2026 (patch 1.0.0C).
// Fonte: https://poe2db.tw/us/Quest (tabela "Zone / Action / Reward").
// Os pontos de passiva das missões são também os pontos de conjunto de armas (Weapon Set Passive Skill Points):
// podem ficar na árvore principal ou ser distribuídos em cada conjunto.
window.MISSOES = {
  fonte: 'https://poe2db.tw/us/Quest',
  conferidoEm: '2026-12-18',
  patch: '1.0.0C',
  // ato 7 = Expedição (endgame).
  lista: [
    { ato: 1, zona: 'Hunting Grounds', acao: 'Matar The Crowbell', passivas: 2 },
    { ato: 1, zona: 'Freythorn', acao: 'Matar The King in the Mists', espirito: 30 },
    { ato: 1, zona: 'Ogham Farmlands', acao: 'Achar o alaúde e entregar para a Una', passivas: 2 },
    { ato: 1, zona: 'Clearfell', acao: 'Matar Beira of the Rotten Pack', outro: '+10% resistência a frio' },
    { ato: 1, zona: 'Ogham Manor', acao: 'Matar Candlemass, the Living Rite', outro: '+20 vida máxima' },
    { ato: 2, zona: 'Keth', acao: 'Matar Kabala, Constrictor Queen (Kabala Clan Relic)', passivas: 2 },
    { ato: 2, zona: 'Deshar', acao: 'Achar a Final Letter e entregar para Shambrin', passivas: 2 },
    { ato: 2, zona: 'Valley of the Titans', acao: 'Entregar as relíquias no altar', outro: 'escolha: +1 espaço de amuleto (Charm) e cargas ou duração' },
    { ato: 2, zona: 'The Spires of Deshar', acao: 'Santuário das Sisters of Garukhan', outro: '+10% resistência a raio' },
    { ato: 3, zona: 'Jungle Ruins', acao: 'Matar Mighty Silverfist', passivas: 2 },
    { ato: 3, zona: 'The Azak Bog', acao: 'Matar Ignagduk, the Bog Witch', espirito: 30 },
    { ato: 3, zona: 'Aggorat', acao: 'Sacrificar o Sacrificial Heart no altar', passivas: 2 },
    { ato: 3, zona: "Jiquani's Machinarium", acao: 'Matar Blackjaw, the Remnant', outro: '+10% resistência a fogo' },
    { ato: 4, zona: "Journey's End", acao: 'Matar Omniphobia, Fear Manifest', passivas: 2 },
    { ato: 4, zona: 'Trial of the Ancestors', acao: 'Completar a Provação e falar com Hinekora', passivas: 2 },
    { ato: 4, zona: 'Halls of the Dead', acao: 'Provações dos ancestrais', outro: 'escolha: +5% resistência ou +5 atributo (três vezes)' },
    { ato: 5, zona: 'The Grand Arena', acao: 'Matar Thrax, Cyclops of Trarthus', passivas: 2 },
    { ato: 5, zona: 'Blighted Crypt', acao: 'Matar Blighted Revulsion', espirito: 40 },
    { ato: 5, zona: 'Den of Pleasure', acao: 'Matar Armando, the Showman', passivas: 2 },
    { ato: 5, zona: 'The Cisterns', acao: 'Derrotar Waterwheel', outro: '5% vida máxima' },
    { ato: 6, zona: "Oriana's Dream", acao: 'Matar Oriana, the Fractured', passivas: 2 },
    { ato: 6, zona: 'Nexus of Nightmare', acao: 'Matar The Beast', passivas: 2 },
    { ato: 7, zona: 'Grand Expedition', acao: "Olroth's Boon", passivas: 1 },
    { ato: 7, zona: 'Grand Expedition', acao: "Uhtred's Boon", espirito: 10 }
  ],
  // Estimativa do último ato concluído pelo nível (só quando você não informa). Ajuste em "Mais opções".
  atoPorNivel: [[16, 1], [28, 2], [40, 3], [50, 4], [58, 5], [65, 6]],
  nomesAto: ['Nenhum', 'Ato 1', 'Ato 2', 'Ato 3', 'Ato 4', 'Ato 5', 'Ato 6', 'Ato 6 e Expedição']
};
