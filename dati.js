// Stato dell'app e salvataggio sul telefono.

const CHIAVE = 'sottobanco-tornei';
const CHIAVE_VECCHIA = 'sottobanco'; // prima versione: una sola partita, senza tornei

export const MAX_GIOCATORI = 20;
const COLORI = [
  '#ff8f66', '#5cc8ff', '#ffd23f', '#7ddc7a', '#ff94ca', '#b9a0ff',
  '#45d9c2', '#ff8080', '#c6e04a', '#9fb4ff', '#e8b27a', '#cfd3de',
  '#f0a8a0', '#a5e3f5', '#e6d9a0', '#a9d6b0', '#e3b5e8', '#d2c6f7', '#b5c9a0', '#f5c6a5',
];

export const nuovoId = () => Math.random().toString(36).slice(2, 10);
export const coloreSquadra = (i) => COLORI[[1, 0, 3, 2, 5, 4][i]];
export const coloreLibero = (giocatori) =>
  COLORI.find((c) => !giocatori.some((g) => g.colore === c)) ?? COLORI[0];

export const nuovoGioco = (g = {}) => ({
  id: nuovoId(), nome: '', squadre: 0, schema: 'equilibrata', punti: [], segreti: 0, bonus: [], ...g,
});
export const nuovoTorneo = (nome, altro = {}) => ({
  id: nuovoId(), nome, giocatori: [], giochi: [], partite: [], ...altro,
});

const granTorneo = (giocatori) => {
  const classica = { schema: 'mano', punti: [4, 3, 2, 2, 1, 1] };
  return nuovoTorneo('Gran Torneo 2026', {
    giocatori,
    giochi: [
      nuovoGioco({ nome: 'Rush & Bash', ...classica, segreti: 1 }),
      nuovoGioco({ nome: 'Wings of War', squadre: 2, schema: 'mano', punti: [2, 0], bonus: [{ nome: 'Kill', valore: 1 }] }),
      nuovoGioco({ nome: 'Challengers', ...classica, punti: [...classica.punti] }),
      nuovoGioco({ nome: 'Il Grande Dalmuti', ...classica, punti: [...classica.punti] }),
    ],
  });
};

function leggi(chiave) {
  try { return JSON.parse(localStorage.getItem(chiave)); } catch { return null; }
}

function carica() {
  const s = leggi(CHIAVE);
  if (Array.isArray(s?.tornei)) return s;
  // Chi ha usato la prima versione ritrova i nomi già inseriti.
  const vecchi = leggi(CHIAVE_VECCHIA)?.giocatori;
  const giocatori = Array.isArray(vecchi) ? vecchi.map(({ nome, colore }) => ({ id: nuovoId(), nome, colore })) : [];
  return { tornei: [granTorneo(giocatori)] };
}

export const stato = carica();

export function salva() {
  try { localStorage.setItem(CHIAVE, JSON.stringify(stato)); } catch { /* navigazione privata */ }
}

salva();
